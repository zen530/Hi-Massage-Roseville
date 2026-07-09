"""High-level SMS services: normalization, logging, booking notifications
and background campaign runner.

Booking notifications mirror the email workflow 1:1 (emails unchanged):
- guest books  -> inquiry SMS to guest + copy to assigned therapist
- admin confirms -> confirmation SMS to guest
- admin cancels  -> cancellation SMS to guest

Every send is wrapped so a gateway failure can never break a booking.
"""
import logging
import threading
import time

from django.conf import settings as dj_settings
from django.utils import timezone

from .models import SmsSettings, SmsLog, SmsOptOut, SmsCampaign
from .textbee import TextBeeClient, TextBeeError

logger = logging.getLogger(__name__)

# Hard ceiling per single message (about 4 SMS segments)
MAX_MESSAGE_LEN = 640


def phone_digits(phone):
    return ''.join(c for c in str(phone or '') if c.isdigit())


def to_e164(phone, default_country_code='+1'):
    """Normalize a phone to E.164. Returns None when not usable."""
    raw = str(phone or '').strip()
    if not raw:
        return None
    if raw.startswith('+'):
        digits = phone_digits(raw)
        return f"+{digits}" if len(digits) >= 8 else None
    digits = phone_digits(raw)
    cc_digits = phone_digits(default_country_code) or '1'
    if len(digits) == 10:
        return f"+{cc_digits}{digits}"
    if len(digits) == 11 and digits.startswith(cc_digits):
        return f"+{digits}"
    if len(digits) >= 8:  # already includes some country code
        return f"+{digits}"
    return None


def _log(recipient, message, category, success, error='', campaign=None,
         booking_reference='', created_by=None):
    try:
        SmsLog.objects.create(
            recipient=recipient, message=message, category=category,
            success=success, error=str(error)[:500], campaign=campaign,
            booking_reference=booking_reference, created_by=created_by,
        )
    except Exception:
        logger.exception('Failed to write SmsLog')


def send_sms(recipients, message, category, booking_reference='', created_by=None,
             campaign=None, config=None, client=None):
    """Send `message` to recipients (raw phones). Returns (sent, failed) lists.

    `config`/`client` are injectable for tests; by default the active
    DB settings row and a TextBee client built from it are used.
    """
    config = config or SmsSettings.get_active()
    if not config or not config.is_configured:
        logger.info('SMS not configured; skipping %s send', category)
        return [], [(r, 'SMS gateway not configured') for r in recipients]

    message = message[:MAX_MESSAGE_LEN]
    try:
        client = client or TextBeeClient.from_settings(config)
    except TextBeeError as e:
        return [], [(r, str(e)) for r in recipients]

    sent, failed = [], []
    for raw in recipients:
        number = to_e164(raw, config.default_country_code)
        if not number:
            failed.append((raw, 'Invalid phone number'))
            _log(str(raw)[:25], message, category, False, 'Invalid phone number',
                 campaign, booking_reference, created_by)
            continue
        try:
            client.send_sms([number], message)
            sent.append(number)
            _log(number, message, category, True, '', campaign, booking_reference, created_by)
        except TextBeeError as e:
            failed.append((number, str(e)))
            _log(number, message, category, False, e, campaign, booking_reference, created_by)
    return sent, failed


# ---------------------------------------------------------------------------
# Booking workflow notifications (mirror the email workflow)
# ---------------------------------------------------------------------------

def _biz():
    return dj_settings.BUSINESS_CONFIG


def _booking_bits(booking):
    date_str = booking.date.strftime('%A, %b %d')
    time_str = booking.start_time.strftime('%I:%M %p').lstrip('0')
    therapist = f" with {booking.therapist.name}" if booking.therapist else ''
    return date_str, time_str, therapist


def send_booking_inquiry_sms(booking):
    """Guest just booked online — same content as the inquiry email."""
    try:
        config = SmsSettings.get_active()
        if not config or not config.send_booking_sms:
            return
        phone = booking.get_customer_phone()
        if not phone:
            return
        biz = _biz()
        date_str, time_str, therapist = _booking_bits(booking)
        message = (
            f"{biz['name']}: Hi {booking.get_customer_name().split(' ')[0] or 'there'}, "
            f"we received your booking request ({booking.reference}): "
            f"{booking.service.name} on {date_str} at {time_str}{therapist}. "
            f"We'll text you as soon as it's confirmed. "
            f"Questions? Call {biz['phone']}"
        )
        send_sms([phone], message, 'booking_inquiry', booking_reference=booking.reference,
                 config=config)
    except Exception:
        logger.exception('booking inquiry SMS failed (non-blocking)')


def send_booking_confirmation_sms(booking):
    """Admin confirmed the appointment — same content as the confirmation email."""
    try:
        config = SmsSettings.get_active()
        if not config or not config.send_booking_sms:
            return
        phone = booking.get_customer_phone()
        if not phone:
            return
        biz = _biz()
        date_str, time_str, therapist = _booking_bits(booking)
        message = (
            f"{biz['name']}: Great news! Your appointment is CONFIRMED. "
            f"{booking.service.name} on {date_str} at {time_str}{therapist}. "
            f"Location: {biz['address']}. Please arrive 5-10 minutes early. "
            f"Ref {booking.reference}. Need to reschedule? Call {biz['phone']}"
        )
        send_sms([phone], message, 'booking_confirmation', booking_reference=booking.reference,
                 config=config)
    except Exception:
        logger.exception('booking confirmation SMS failed (non-blocking)')


def send_booking_cancellation_sms(booking):
    """Appointment cancelled — same content as the cancellation email."""
    try:
        config = SmsSettings.get_active()
        if not config or not config.send_booking_sms:
            return
        phone = booking.get_customer_phone()
        if not phone:
            return
        biz = _biz()
        date_str, time_str, _ = _booking_bits(booking)
        message = (
            f"{biz['name']}: Your appointment ({booking.reference}) on {date_str} "
            f"at {time_str} has been cancelled. "
            f"To rebook visit {biz['booking_url'].replace('https://', '')} or call {biz['phone']}"
        )
        send_sms([phone], message, 'booking_cancellation', booking_reference=booking.reference,
                 config=config)
    except Exception:
        logger.exception('booking cancellation SMS failed (non-blocking)')


def send_therapist_copy_sms(booking):
    """Copy of a new guest booking to the assigned therapist's phone."""
    try:
        config = SmsSettings.get_active()
        if not config or not config.notify_therapist:
            return
        therapist = booking.therapist
        if not therapist or not therapist.phone:
            return
        biz = _biz()
        date_str, time_str, _ = _booking_bits(booking)
        message = (
            f"{biz['name']}: New booking for {therapist.name} — "
            f"{booking.get_customer_name() or 'Guest'}: {booking.service.name}, "
            f"{date_str} at {time_str}. Ref {booking.reference}"
        )
        send_sms([therapist.phone], message, 'therapist_copy',
                 booking_reference=booking.reference, config=config)
    except Exception:
        logger.exception('therapist copy SMS failed (non-blocking)')


# ---------------------------------------------------------------------------
# Campaigns (group marketing sends) — batched + rate-limited + opt-out aware
# ---------------------------------------------------------------------------

def campaign_messages_sent_today():
    today = timezone.localtime(timezone.now()).date()
    return SmsLog.objects.filter(
        category='campaign', success=True, created_at__date=today
    ).count()


def start_campaign(recipients, message, created_by=None):
    """Validate, create an SmsCampaign, and run it in a background thread.

    Anti-spam protections (keeps the number off carrier ban lists):
    - de-duplicated recipients, invalid numbers skipped
    - opted-out numbers are never contacted
    - small batches with a pause between them (configurable)
    - hard daily campaign cap (configurable)
    """
    config = SmsSettings.get_active()
    if not config or not config.is_configured:
        raise TextBeeError('SMS gateway is not configured. Open SMS Settings first.')

    message = (message or '').strip()
    if not message:
        raise ValueError('Message is required')
    if len(message) > MAX_MESSAGE_LEN:
        raise ValueError(f'Message too long (max {MAX_MESSAGE_LEN} characters)')

    # Normalize + dedupe, preserving order
    seen, normalized, skipped = set(), [], 0
    opted_out = set(SmsOptOut.objects.values_list('phone_digits', flat=True))
    for raw in recipients or []:
        number = to_e164(raw, config.default_country_code)
        if not number or number in seen:
            skipped += 1 if number is None else 0
            continue
        if phone_digits(number) in opted_out:
            skipped += 1
            continue
        seen.add(number)
        normalized.append(number)

    if not normalized:
        raise ValueError('No valid recipients (all invalid or opted out)')

    already_today = campaign_messages_sent_today()
    if already_today + len(normalized) > config.daily_campaign_limit:
        raise ValueError(
            f'Daily campaign limit would be exceeded '
            f'({already_today} sent today, limit {config.daily_campaign_limit}). '
            f'Reduce recipients or raise the limit in SMS Settings.'
        )

    campaign = SmsCampaign.objects.create(
        message=message, total=len(normalized), skipped=skipped,
        status='pending', created_by=created_by,
    )

    thread = threading.Thread(
        target=_run_campaign,
        args=(str(campaign.id), normalized, message, config.id,
              created_by.id if created_by else None),
        daemon=True,
    )
    thread.start()
    return campaign


def _run_campaign(campaign_id, numbers, message, config_id, user_id):
    from django.contrib.auth import get_user_model
    try:
        campaign = SmsCampaign.objects.get(id=campaign_id)
        config = SmsSettings.objects.get(id=config_id)
        user = get_user_model().objects.filter(id=user_id).first() if user_id else None
        campaign.status = 'running'
        campaign.save(update_fields=['status'])

        client = TextBeeClient.from_settings(config)
        batch_size = max(1, config.batch_size)
        delay = config.batch_delay_seconds

        for i in range(0, len(numbers), batch_size):
            batch = numbers[i:i + batch_size]
            for number in batch:
                try:
                    client.send_sms([number], message)
                    campaign.sent += 1
                    _log(number, message, 'campaign', True, '', campaign, '', user)
                except TextBeeError as e:
                    campaign.failed += 1
                    _log(number, message, 'campaign', False, e, campaign, '', user)
                time.sleep(1)  # gentle pacing inside a batch
            campaign.save(update_fields=['sent', 'failed'])
            if i + batch_size < len(numbers) and delay:
                time.sleep(delay)

        campaign.status = 'completed'
        campaign.finished_at = timezone.now()
        campaign.save(update_fields=['status', 'finished_at'])
    except Exception as e:
        logger.exception('Campaign %s crashed', campaign_id)
        SmsCampaign.objects.filter(id=campaign_id).update(
            status='failed', error=str(e)[:1000], finished_at=timezone.now()
        )
