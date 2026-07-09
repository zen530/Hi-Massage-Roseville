"""Role helpers shared across apps.

Roles:
- admin (is_admin/is_superuser): full access
- therapist (role='therapist'): own schedule (read-only, masked phones),
  client records (intake/SOAP)
- marketer/frontdesk (role='marketer'): schedule view, bookings management,
  CRM and customer info; no financials, no blocked slots
"""


def is_admin(user):
    return bool(user and user.is_authenticated and (user.is_admin or user.is_superuser))


def is_therapist(user):
    return bool(user and user.is_authenticated and getattr(user, 'role', '') == 'therapist')


def is_marketer(user):
    return bool(user and user.is_authenticated and getattr(user, 'role', '') == 'marketer')


def is_employee(user):
    return is_admin(user) or is_therapist(user) or is_marketer(user)


def can_view_schedule(user):
    return is_employee(user)


def can_manage_bookings(user):
    """Modify/confirm/cancel/complete bookings and create call-in bookings."""
    return is_admin(user) or is_marketer(user)


def can_access_crm(user):
    return is_admin(user) or is_marketer(user)


def can_view_financials(user):
    return is_admin(user)


def can_access_client_records(user):
    """Intake forms and SOAP notes."""
    return is_admin(user) or is_therapist(user)


def can_view_contact_info(user):
    """Full client phone numbers and emails.

    Client contact info is confidential: only admin and marketer see it.
    Therapists get masked phones (last 3 digits) and no email at all.
    """
    return is_admin(user) or is_marketer(user)


def mask_phone(phone):
    """Privacy mask: keep last 3 digits, e.g. '******361'."""
    if not phone:
        return phone
    digits = [c for c in str(phone) if c.isdigit()]
    if len(digits) <= 3:
        return '*' * len(digits)
    return '*' * (len(digits) - 3) + ''.join(digits[-3:])
