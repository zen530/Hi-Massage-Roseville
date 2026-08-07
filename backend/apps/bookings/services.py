"""Business logic for booking operations."""
from datetime import datetime, timedelta, time
from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from .models import Booking, BlockedTimeSlot, Service, Therapist
from .therapist_availability import (
    get_public_bookable_therapists,
    get_therapist_working_hours,
    resolve_public_therapist,
    slot_blocked_by_unavailability,
)


def get_active_therapists():
    """Therapists available for new public bookings (permanently active only)."""
    return get_public_bookable_therapists()


def get_business_hours(date):
    """Get business hours for a specific date."""
    day_name = date.strftime('%A')
    config = settings.BUSINESS_CONFIG['opening_hours']

    if day_name not in config:
        return None  # Closed

    hours = config[day_name]
    return {
        'open': datetime.strptime(hours['open'], '%H:%M').time(),
        'close': datetime.strptime(hours['close'], '%H:%M').time()
    }


def get_default_therapist():
    """Return the default (first bookable) therapist, or None in legacy mode."""
    therapists = get_active_therapists()
    return therapists[0] if therapists else None


def resolve_therapist(therapist_id):
    """Resolve a therapist_id query param for the public booking flow."""
    return resolve_public_therapist(therapist_id)


def generate_time_slots(date, service_duration, slot_interval=30, hours=None):
    """Generate available time slots for a date."""
    if hours is None:
        hours = get_business_hours(date)
    if not hours:
        return []  # Closed

    slots = []
    current = datetime.combine(date, hours['open'])
    close_time = datetime.combine(date, hours['close'])

    # Account for service duration
    latest_start = close_time - timedelta(minutes=service_duration)

    while current <= latest_start:
        end_time = current + timedelta(minutes=service_duration)
        slots.append({
            'start': current.time(),
            'end': end_time.time()
        })
        current += timedelta(minutes=slot_interval)

    return slots


def get_blocked_slots(date):
    """Get all blocked time slots for a date."""
    return BlockedTimeSlot.objects.filter(date=date)


def get_booked_slots(date):
    """Get all booked time slots for a date."""
    return Booking.objects.filter(
        date=date,
        status__in=['pending', 'confirmed']
    ).values('start_time', 'end_time')


def _booking_therapist_q(therapist, default_therapist):
    """Q filter matching bookings that belong to the given therapist.

    Legacy bookings (therapist NULL) are attributed to the default therapist.
    """
    if default_therapist and therapist.id == default_therapist.id:
        return Q(therapist=therapist) | Q(therapist__isnull=True)
    return Q(therapist=therapist)


def _is_slot_free_for_therapist(date, start_time, end_time, therapist,
                                default_therapist, exclude_booking_id=None,
                                ignore_unavailability=False):
    """Check bookings/blocks for one specific therapist (hours already checked)."""
    if not ignore_unavailability and slot_blocked_by_unavailability(therapist, date, start_time, end_time):
        return False

    # Blocked slots apply if they target all therapists (NULL) or this one
    therapist_block_q = Q(therapist__isnull=True) | Q(therapist=therapist)

    if BlockedTimeSlot.objects.filter(
        therapist_block_q, date=date, is_full_day=True
    ).exists():
        return False

    if BlockedTimeSlot.objects.filter(
        therapist_block_q,
        date=date,
        is_full_day=False,
        start_time__lt=end_time,
        end_time__gt=start_time
    ).exists():
        return False

    booking_query = Booking.objects.filter(
        _booking_therapist_q(therapist, default_therapist),
        date=date,
        status__in=['pending', 'confirmed'],
        start_time__lt=end_time,
        end_time__gt=start_time
    )
    if exclude_booking_id:
        booking_query = booking_query.exclude(id=exclude_booking_id)

    return not booking_query.exists()


def _is_slot_available_legacy(date, start_time, end_time, exclude_booking_id=None):
    """Original single-therapist availability check (no Therapist rows exist)."""
    if BlockedTimeSlot.objects.filter(date=date, is_full_day=True).exists():
        return False

    if BlockedTimeSlot.objects.filter(
        date=date,
        is_full_day=False,
        start_time__lt=end_time,
        end_time__gt=start_time
    ).exists():
        return False

    booking_query = Booking.objects.filter(
        date=date,
        status__in=['pending', 'confirmed'],
        start_time__lt=end_time,
        end_time__gt=start_time
    )
    if exclude_booking_id:
        booking_query = booking_query.exclude(id=exclude_booking_id)

    return not booking_query.exists()


def is_slot_available(date, start_time, end_time, exclude_booking_id=None, therapist=None,
                      ignore_unavailability=False):
    """Check if a specific time slot is available.

    Args:
        date: The date to check
        start_time: Start time of the slot
        end_time: End time of the slot
        exclude_booking_id: Optional booking ID to exclude (useful when modifying a booking)
        therapist: Optional Therapist. None means "any active therapist"
            (or the legacy global check when no therapists are configured).
    """
    hours = get_business_hours(date)
    if not hours:
        return False

    if start_time < hours['open'] or end_time > hours['close']:
        return False

    therapists = get_active_therapists()
    if not therapists:
        # Legacy mode: behave exactly like the original single-therapist system
        return _is_slot_available_legacy(date, start_time, end_time, exclude_booking_id)

    default_therapist = therapists[0]
    if therapist is not None:
        return _is_slot_free_for_therapist(
            date, start_time, end_time, therapist, default_therapist, exclude_booking_id,
            ignore_unavailability=ignore_unavailability,
        )

    # No preference: available if any active therapist is free
    return any(
        _is_slot_free_for_therapist(
            date, start_time, end_time, t, default_therapist, exclude_booking_id,
            ignore_unavailability=ignore_unavailability,
        )
        for t in therapists
    )


def find_available_therapist(date, start_time, end_time, exclude_booking_id=None):
    """Return the first active therapist free for the slot, or None.

    In legacy mode (no therapists configured) always returns None.
    """
    therapists = get_active_therapists()
    if not therapists:
        return None

    default_therapist = therapists[0]
    for t in therapists:
        if _is_slot_free_for_therapist(
            date, start_time, end_time, t, default_therapist, exclude_booking_id
        ):
            return t
    return None


def get_effective_therapist(booking):
    """Therapist a booking belongs to, mapping legacy NULL to the default."""
    return booking.therapist or get_default_therapist()


def get_available_slots(date, service_id, therapist_id=None):
    """Get all available time slots for a date and service.

    therapist_id: optional. None/'any' means slots where any active
    therapist is free (identical to the old behavior while only one
    therapist exists).
    """
    try:
        service = Service.objects.get(id=service_id, is_active=True)
    except Service.DoesNotExist:
        return []

    try:
        therapist = resolve_therapist(therapist_id)
    except Therapist.DoesNotExist:
        return []

    slot_hours = None
    if therapist is not None:
        slot_hours = get_therapist_working_hours(therapist, date)
        if not slot_hours:
            return []

    all_slots = generate_time_slots(date, service.duration, hours=slot_hours)
    available = []

    # Get current time in PST for comparison
    # timezone.now() returns UTC, but we need PST time
    from django.utils import timezone as tz

    # Get current time and convert to local timezone (PST)
    now_utc = timezone.now()
    # Use Django's localtime to convert to configured timezone (America/Los_Angeles)
    now_local = tz.localtime(now_utc)
    today = now_local.date()
    current_time = now_local.time()

    # Only filter past times if booking for today
    if date == today:
        # 30 minute mark - but allow slots that are at least 15 minutes away
        # This allows booking the next available slot (e.g., 12:30 PM at 12:07 PM = 23 min away)
        buffer_minutes = 15  # Minimum time before slot starts (15 min gives flexibility)
        current_datetime = datetime.combine(today, current_time)

        # Calculate time difference to each slot
        for slot in all_slots:
            slot_datetime = datetime.combine(today, slot['start'])
            time_diff = (slot_datetime - current_datetime).total_seconds() / 60  # minutes

            # Skip if slot is in the past or less than buffer_minutes away
            if time_diff < buffer_minutes:
                continue

            if is_slot_available(date, slot['start'], slot['end'], therapist=therapist):
                available.append({
                    'start': slot['start'].strftime('%H:%M'),
                    'end': slot['end'].strftime('%H:%M'),
                    'display': slot['start'].strftime('%I:%M %p')
                })
    else:
        # For future dates, show all available slots
        for slot in all_slots:
            if is_slot_available(date, slot['start'], slot['end'], therapist=therapist):
                available.append({
                    'start': slot['start'].strftime('%H:%M'),
                    'end': slot['end'].strftime('%H:%M'),
                    'display': slot['start'].strftime('%I:%M %p')
                })

    return available


def get_next_available_date(service_id, start_date=None, max_days=30, therapist_id=None):
    """Find the next available date with open slots."""
    if start_date is None:
        # Use PST date
        from django.utils import timezone as tz
        now_pst = tz.localtime(timezone.now())
        start_date = now_pst.date()

    for i in range(max_days):
        check_date = start_date + timedelta(days=i)
        slots = get_available_slots(check_date, service_id, therapist_id=therapist_id)
        if slots:
            return {
                'date': check_date.isoformat(),
                'slots': slots
            }

    return None
