"""Therapist booking availability — separate from staff schedule visibility.

Permanent deactivation (Therapist.is_active=False) hides a therapist from the
public booking flow but they remain visible on admin schedule/bookings with
their name on existing appointments.

Scheduled unavailability blocks new bookings for date ranges or daily time
windows without hiding historical appointments.
"""
from django.db.models import Q

from .models import Therapist, TherapistUnavailability


def get_all_therapists():
    """All therapists for admin/staff views (includes permanently inactive)."""
    return list(Therapist.objects.all().order_by('display_order', 'id'))


def get_public_bookable_therapists():
    """Therapists eligible for the public booking therapist picker."""
    return [t for t in get_all_therapists() if t.is_active]


def get_staff_schedule_therapists():
    """Therapists shown in admin schedule filters (active + inactive with history)."""
    return get_all_therapists()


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
