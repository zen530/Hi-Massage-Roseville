"""Therapist booking availability — separate from staff schedule visibility.

Permanent deactivation (Therapist.is_active=False) hides a therapist from the
public booking flow but they remain visible on admin schedule/bookings with
their name on existing appointments.

Weekly schedule (Therapist.weekly_schedule) defines which days/hours each
therapist accepts online bookings.

Scheduled unavailability blocks new bookings for date ranges or daily time
windows without hiding historical appointments.
"""
from datetime import datetime

from django.conf import settings
from django.db.models import Q

from .models import Therapist, TherapistUnavailability, WEEKDAY_KEYS


def get_all_therapists():
    """All therapists for admin/staff views (includes permanently inactive)."""
    return list(Therapist.objects.all().order_by('display_order', 'id'))


def get_public_bookable_therapists():
    """Therapists eligible for the public booking therapist picker."""
    return [t for t in get_all_therapists() if t.is_active]


def get_staff_schedule_therapists():
    """Therapists shown in admin schedule filters (active + inactive with history)."""
    return get_all_therapists()


def _parse_time(value):
    if hasattr(value, 'hour'):
        return value
    return datetime.strptime(str(value), '%H:%M').time()


def _store_hours_for_date(check_date):
    day_name = check_date.strftime('%A')
    config = settings.BUSINESS_CONFIG['opening_hours']
    if day_name not in config:
        return None
    hours = config[day_name]
    return {
        'open': _parse_time(hours['open']),
        'close': _parse_time(hours['close']),
    }


def _effective_weekly_schedule(therapist):
    """Return schedule dict; empty/missing uses store hours all week."""
    schedule = therapist.weekly_schedule or {}
    if not schedule:
        store = settings.BUSINESS_CONFIG['opening_hours']['Monday']
        default_day = {'enabled': True, 'start': store['open'], 'end': store['close']}
        return {day: dict(default_day) for day in WEEKDAY_KEYS}
    return schedule


def get_therapist_working_hours(therapist, check_date):
    """Return {open, close} times for a date, or None if therapist is off."""
    store_hours = _store_hours_for_date(check_date)
    if not store_hours:
        return None

    day_key = WEEKDAY_KEYS[check_date.weekday()]
    day_cfg = _effective_weekly_schedule(therapist).get(day_key, {})
    if not day_cfg.get('enabled', False):
        return None

    start = _parse_time(day_cfg.get('start', store_hours['open']))
    end = _parse_time(day_cfg.get('end', store_hours['close']))
    open_time = max(start, store_hours['open'])
    close_time = min(end, store_hours['close'])
    if open_time >= close_time:
        return None
    return {'open': open_time, 'close': close_time}


def _rule_end_date(rule):
    return rule.end_date or rule.start_date


def _rule_covers_date(rule, check_date):
    return rule.start_date <= check_date <= _rule_end_date(rule)


def _active_rules(therapist):
    return TherapistUnavailability.objects.filter(therapist=therapist, is_active=True)


def slot_blocked_by_unavailability(therapist, check_date, start_time, end_time):
    """Return True if a new booking must be rejected for this slot."""
    if not therapist.is_active:
        return True

    hours = get_therapist_working_hours(therapist, check_date)
    if not hours:
        return True
    if start_time < hours['open'] or end_time > hours['close']:
        return True

    for rule in _active_rules(therapist):
        if not _rule_covers_date(rule, check_date):
            continue
        if rule.kind == 'date_range':
            return True
        if rule.kind == 'daily_time' and rule.start_time and rule.end_time:
            if rule.start_time < end_time and rule.end_time > start_time:
                return True
    return False


def is_therapist_bookable_for_slot(therapist, check_date, start_time, end_time):
    return not slot_blocked_by_unavailability(therapist, check_date, start_time, end_time)


def resolve_public_therapist(therapist_id):
    """Public booking: only permanently active therapists."""
    if therapist_id in (None, '', 'any'):
        return None
    return Therapist.objects.get(id=therapist_id, is_active=True)
