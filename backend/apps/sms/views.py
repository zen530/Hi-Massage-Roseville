"""SMS API endpoints.

Access:
- Settings (view/update, test send): admin only — it holds the API key.
- Campaigns + logs + opt-outs: admin and frontdesk (CRM roles).
"""
import logging

from django.conf import settings as dj_settings
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.permissions import is_admin as user_is_admin, can_access_crm
from .models import SmsSettings, SmsLog, SmsOptOut, SmsCampaign
from .services import (
    send_sms, start_campaign, campaign_messages_sent_today, to_e164, phone_digits,
)
from .textbee import TextBeeClient, TextBeeError

logger = logging.getLogger(__name__)


def _default_sender_phone():
    return dj_settings.BUSINESS_CONFIG.get('phone', '(916) 879-3032')


def _settings_payload(config):
    if not config:
        return {
            'configured': False, 'label': 'Primary',
            'base_url': 'https://api.textbee.dev/api/v1',
            'api_key_preview': '', 'device_id': '', 'sender_phone': _default_sender_phone(),
            'default_country_code': '+1', 'send_booking_sms': True,
            'notify_therapist': True, 'batch_size': 10,
            'batch_delay_seconds': 8, 'daily_campaign_limit': 200,
        }
    return {
        'configured': config.is_configured,
        'label': config.label,
        'base_url': config.base_url,
        # never echo the full key back to the browser
        'api_key_preview': f"••••{config.api_key[-4:]}" if config.api_key else '',
        'device_id': config.device_id,
        'sender_phone': config.sender_phone or _default_sender_phone(),
        'default_country_code': config.default_country_code,
        'send_booking_sms': config.send_booking_sms,
        'notify_therapist': config.notify_therapist,
        'batch_size': config.batch_size,
        'batch_delay_seconds': config.batch_delay_seconds,
        'daily_campaign_limit': config.daily_campaign_limit,
        'sent_today': campaign_messages_sent_today(),
    }


@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def sms_settings(request):
    """View or update the TextBee gateway settings (admin only)."""
    if not user_is_admin(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    config = SmsSettings.get_active()

    if request.method == 'GET':
        return Response(_settings_payload(config))

    data = request.data
    if config is None:
        config = SmsSettings(sender_phone=_default_sender_phone(), label='Hi Massage')

    for field in ('label', 'base_url', 'device_id', 'sender_phone', 'default_country_code'):
        if field in data:
            setattr(config, field, (data[field] or '').strip())
    # API key: only overwrite when a new value is provided (placeholder-safe)
    new_key = (data.get('api_key') or '').strip()
    if new_key and not new_key.startswith('••••'):
        config.api_key = new_key
    for field in ('send_booking_sms', 'notify_therapist'):
        if field in data:
            setattr(config, field, bool(data[field]))
    for field in ('batch_size', 'batch_delay_seconds', 'daily_campaign_limit'):
        if field in data:
            try:
                setattr(config, field, max(0, int(data[field])))
            except (TypeError, ValueError):
                return Response({'error': f'{field} must be a number'},
                                status=status.HTTP_400_BAD_REQUEST)
    if config.batch_size < 1:
        config.batch_size = 1
    config.is_active = True
    config.save()
    return Response(_settings_payload(config))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sms_status(request):
    """Lightweight config/device status for the CRM page (admin + frontdesk)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
    config = SmsSettings.get_active()
    payload = {
        'configured': bool(config and config.is_configured),
        'sender_phone': config.sender_phone if config else '',
        'sent_today': campaign_messages_sent_today(),
        'daily_campaign_limit': config.daily_campaign_limit if config else 0,
        'device_online': None,
    }
    if config and config.is_configured and request.query_params.get('check_device'):
        try:
            device = TextBeeClient.from_settings(config).get_device()
            data = device.get('data', device)
            payload['device_online'] = bool(data.get('enabled', True))
            payload['device_name'] = data.get('model') or data.get('brand') or ''
        except TextBeeError as e:
            payload['device_online'] = False
            payload['device_error'] = str(e)[:200]
    return Response(payload)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sms_test(request):
    """Send a single test message (admin only)."""
    if not user_is_admin(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    phone = (request.data.get('phone') or '').strip()
    if not phone:
        return Response({'error': 'phone is required'}, status=status.HTTP_400_BAD_REQUEST)
    from django.conf import settings as dj_settings
    message = request.data.get('message') or (
        f"{dj_settings.BUSINESS_CONFIG['name']}: test message from your booking "
        f"system — SMS is working. ✔"
    )
    sent, failed = send_sms([phone], message, 'test', created_by=request.user)
    if failed:
        return Response({'success': False, 'error': failed[0][1]},
                        status=status.HTTP_502_BAD_GATEWAY)
    return Response({'success': True, 'recipient': sent[0]})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sms_campaign(request):
    """Start a group text campaign (admin + frontdesk)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
    recipients = request.data.get('recipients') or []
    message = request.data.get('message') or ''
    if not isinstance(recipients, list) or not recipients:
        return Response({'error': 'recipients (list of phone numbers) is required'},
                        status=status.HTTP_400_BAD_REQUEST)
    try:
        campaign = start_campaign(recipients, message, created_by=request.user)
    except (ValueError, TextBeeError) as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
    return Response({
        'campaign_id': str(campaign.id),
        'total': campaign.total,
        'skipped': campaign.skipped,
        'status': campaign.status,
    }, status=status.HTTP_202_ACCEPTED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sms_campaign_status(request, campaign_id):
    if not can_access_crm(request.user):
        return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
    try:
        c = SmsCampaign.objects.get(id=campaign_id)
    except (SmsCampaign.DoesNotExist, ValueError):
        return Response({'error': 'Campaign not found'}, status=status.HTTP_404_NOT_FOUND)
    return Response({
        'campaign_id': str(c.id), 'status': c.status, 'total': c.total,
        'sent': c.sent, 'failed': c.failed, 'skipped': c.skipped,
        'error': c.error, 'created_at': c.created_at.isoformat(),
        'finished_at': c.finished_at.isoformat() if c.finished_at else None,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sms_logs(request):
    """Recent SMS history (admin + frontdesk)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
    qs = SmsLog.objects.all()
    category = request.query_params.get('category')
    if category:
        qs = qs.filter(category=category)
    logs = [{
        'id': l.id, 'recipient': l.recipient, 'message': l.message,
        'category': l.category, 'success': l.success, 'error': l.error,
        'booking_reference': l.booking_reference,
        'created_at': l.created_at.isoformat(),
    } for l in qs[:100]]
    return Response({'logs': logs})


@api_view(['GET', 'POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def sms_opt_outs(request):
    """List/add/remove opted-out numbers (admin + frontdesk)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        return Response({'opt_outs': [
            {'phone': o.phone_digits, 'reason': o.reason, 'created_at': o.created_at.isoformat()}
            for o in SmsOptOut.objects.order_by('-created_at')[:200]
        ]})

    phone = (request.data.get('phone') or '').strip()
    digits = phone_digits(to_e164(phone) or phone)
    if not digits:
        return Response({'error': 'Valid phone is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        SmsOptOut.objects.get_or_create(
            phone_digits=digits,
            defaults={'reason': request.data.get('reason', 'Requested opt-out')}
        )
        return Response({'success': True, 'phone': digits})

    SmsOptOut.objects.filter(phone_digits=digits).delete()
    return Response({'success': True, 'phone': digits})
