"""Helpers for staff authentication."""
import re

from phonenumbers import NumberParseException, PhoneNumberFormat, format_number, parse

from .models import User


def _digits_only(value):
    return re.sub(r'\D', '', str(value or ''))


def normalize_phone_e164(raw, default_region='US'):
    """Parse a phone string to E.164, or return None."""
    raw = str(raw or '').strip()
    if not raw:
        return None

    digits = _digits_only(raw)
    if not digits:
        return None

    candidates = []
    if raw.startswith('+'):
        candidates.append(raw)
    if len(digits) == 10:
        candidates.append(f'+1{digits}')
    if len(digits) == 11 and digits.startswith('1'):
        candidates.append(f'+{digits}')
    candidates.append(raw)

    seen = set()
    for candidate in candidates:
        if candidate in seen:
            continue
        seen.add(candidate)
        try:
            parsed = parse(candidate, default_region)
            if parsed and parsed.country_code and parsed.national_number:
                return format_number(parsed, PhoneNumberFormat.E164)
        except NumberParseException:
            continue
    return None


def find_user_by_login(identifier):
    """Resolve a user by email or phone number."""
    identifier = str(identifier or '').strip()
    if not identifier:
        return None

    if '@' in identifier:
        return User.objects.filter(email__iexact=identifier).first()

    e164 = normalize_phone_e164(identifier)
    if e164:
        user = User.objects.filter(phone=e164).first()
        if user:
            return user

    digits = _digits_only(identifier)
    if len(digits) >= 10:
        tail = digits[-10:]
        for user in User.objects.exclude(phone__isnull=True).exclude(phone=''):
            if _digits_only(user.phone).endswith(tail):
                return user

    return None
