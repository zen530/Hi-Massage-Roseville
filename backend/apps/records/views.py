"""Views for client records (intake forms + SOAP notes).

Access rules:
- Intake submission is open (in-store iPad handed to the client).
- Viewing/searching records requires admin or therapist role.
- Therapists see masked phone numbers (privacy).
- Records are never exposed on public endpoints.
"""
import logging

from django.db.models import Q
from django.http import FileResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.users.models import User
from apps.users.permissions import (
    is_admin as user_is_admin,
    is_therapist as user_is_therapist,
    can_access_client_records,
    mask_phone,
)
from apps.bookings.models import Booking, Therapist
from .models import IntakeForm, SoapNote
from .serializers import IntakeFormSerializer, SoapNoteSerializer
from .pdf_service import generate_intake_pdf

logger = logging.getLogger(__name__)


def _digits(value):
    return ''.join(c for c in str(value or '') if c.isdigit())


def _match_or_create_client(first_name, last_name, email, phone):
    """Find the CRM user for this person, or create a CRM-only record.

    Matching priority: email (exact), then phone (digits). Mirrors the
    CRM create_customer behavior for placeholder emails.
    """
    email = (email or '').strip().lower()
    phone = (phone or '').strip()

    if email:
        existing = User.objects.filter(email=email).first()
        if existing:
            return existing, False

    if phone:
        phone_digits = _digits(phone)
        if phone_digits:
            for candidate in User.objects.filter(role='', is_admin=False).exclude(phone__isnull=True).exclude(phone=''):
                if _digits(candidate.phone) == phone_digits:
                    return candidate, False

    if not email:
        import uuid
        email = f"intake_{uuid.uuid4().hex[:8]}@placeholder.local"

    user = User.objects.create(
        email=email,
        first_name=(first_name or '').strip(),
        last_name=(last_name or '').strip(),
        phone=phone or None,
        is_active=True,
        is_admin=False,
        is_superuser=False,
    )
    user.set_unusable_password()
    user.save()
    return user, True


def _client_payload(user, for_therapist=False):
    """Client card data. Contact info is confidential: therapists get a
    masked phone (last 3 digits) and never see the email address."""
    phone = str(user.phone) if user.phone else ''
    email = '' if user.email.endswith('@placeholder.local') else user.email
    return {
        'id': user.id,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'name': user.get_full_name(),
        'email': '' if for_therapist else email,
        'phone': mask_phone(phone) if for_therapist else phone,
        'notes': user.notes or '',
        'intake_count': user.intake_forms.count(),
        'soap_count': user.soap_notes.count(),
    }


def _therapist_client_ids(therapist):
    """IDs of clients that belong to a therapist.

    A client belongs to a therapist when they have a booking assigned to
    that therapist (linked account or guest matched by email/phone), or an
    intake form / SOAP note recorded for that therapist.
    """
    ids = set()
    bookings = Booking.objects.filter(therapist=therapist)

    ids.update(bookings.exclude(user__isnull=True).values_list('user_id', flat=True))

    guest_emails = set(
        e.strip().lower() for e in
        bookings.exclude(guest_email='').values_list('guest_email', flat=True) if e
    )
    guest_phones = set(
        _digits(p) for p in
        bookings.exclude(guest_phone='').values_list('guest_phone', flat=True) if _digits(p)
    )
    if guest_emails:
        ids.update(User.objects.filter(email__in=guest_emails).values_list('id', flat=True))
    if guest_phones:
        candidates = User.objects.filter(role='', is_admin=False, is_superuser=False) \
            .exclude(phone__isnull=True).exclude(phone='')
        for uid, phone in candidates.values_list('id', 'phone'):
            if _digits(phone) in guest_phones:
                ids.add(uid)

    ids.update(IntakeForm.objects.filter(therapist=therapist).values_list('client_id', flat=True))
    ids.update(SoapNote.objects.filter(therapist=therapist).values_list('client_id', flat=True))
    return ids


def _therapist_or_none(user):
    """The Therapist profile for a therapist-role requester, else None."""
    if user_is_therapist(user) and not user_is_admin(user) and user.therapist_id:
        return user.therapist
    return None


@api_view(['POST'])
@permission_classes([AllowAny])
def submit_intake(request):
    """Client submits the in-store intake form (iPad)."""
    first_name = (request.data.get('first_name') or '').strip()
    last_name = (request.data.get('last_name') or '').strip()
    email = (request.data.get('email') or '').strip()
    phone = (request.data.get('phone') or '').strip()

    if not first_name:
        return Response({'error': 'First name is required'}, status=status.HTTP_400_BAD_REQUEST)
    if not phone and not email:
        return Response({'error': 'Phone or email is required'}, status=status.HTTP_400_BAD_REQUEST)
    if not request.data.get('consent_agreed'):
        return Response({'error': 'Consent agreement is required'}, status=status.HTTP_400_BAD_REQUEST)
    if not request.data.get('signature'):
        return Response({'error': 'Signature is required'}, status=status.HTTP_400_BAD_REQUEST)

    signature = request.data.get('signature', '')
    if not signature.startswith('data:image') or len(signature) > 500_000:
        return Response({'error': 'Invalid signature image'}, status=status.HTTP_400_BAD_REQUEST)

    client, created = _match_or_create_client(first_name, last_name, email, phone)

    # Keep client contact info fresh from the intake
    if first_name and not client.first_name:
        client.first_name = first_name
    if last_name and not client.last_name:
        client.last_name = last_name
    if phone and not client.phone:
        client.phone = phone
    client.save()

    therapist = None
    therapist_id = request.data.get('therapist_id')
    if therapist_id:
        therapist = Therapist.objects.filter(id=therapist_id).first()

    booking = None
    booking_reference = request.data.get('booking_reference')
    if booking_reference:
        booking = Booking.objects.filter(reference=booking_reference).first()

    data = request.data.get('data') or {}
    if not isinstance(data, dict):
        return Response({'error': 'data must be an object'}, status=status.HTTP_400_BAD_REQUEST)

    intake = IntakeForm.objects.create(
        client=client,
        booking=booking,
        therapist=therapist,
        data=data,
        consent_agreed=True,
        signature=signature,
        signed_name=request.data.get('signed_name') or f"{first_name} {last_name}".strip(),
        signed_at=timezone.now(),
    )

    pdf_generated = generate_intake_pdf(intake)

    return Response({
        'success': True,
        'intake_id': intake.id,
        'client_id': client.id,
        'client_created': created,
        'pdf_generated': pdf_generated,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def search_clients(request):
    """Search client records by name, email or phone (staff only)."""
    if not can_access_client_records(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    query = (request.query_params.get('q') or '').strip()
    for_therapist = user_is_therapist(request.user) and not user_is_admin(request.user)

    clients = User.objects.filter(role='', is_admin=False, is_superuser=False)

    # Therapists only ever see their own clients (people they have a
    # booking, intake form or SOAP note with).
    therapist = _therapist_or_none(request.user)
    if for_therapist:
        if not therapist:
            return Response({'error': 'No therapist profile linked to this account'},
                            status=status.HTTP_403_FORBIDDEN)
        clients = clients.filter(id__in=_therapist_client_ids(therapist))

    if query:
        q = Q(first_name__icontains=query) | Q(last_name__icontains=query)
        if not for_therapist:
            # Therapists cannot see contact info, so they cannot search by it
            q = q | Q(email__icontains=query)
            digits = _digits(query)
            if digits:
                q = q | Q(phone__icontains=digits)
        clients = clients.filter(q)
    elif not for_therapist:
        # Admin default: clients who already have records
        clients = clients.filter(
            Q(intake_forms__isnull=False) | Q(soap_notes__isnull=False)
        ).distinct()

    clients = clients.order_by('first_name', 'last_name')[:50]
    return Response({
        'clients': [_client_payload(c, for_therapist) for c in clients]
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def client_record(request, client_id):
    """Full client record: profile + all intakes + all SOAP notes together."""
    if not can_access_client_records(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        client = User.objects.get(id=client_id, role='', is_admin=False, is_superuser=False)
    except User.DoesNotExist:
        return Response({'error': 'Client not found'}, status=status.HTTP_404_NOT_FOUND)

    for_therapist = user_is_therapist(request.user) and not user_is_admin(request.user)
    therapist = _therapist_or_none(request.user)

    if for_therapist:
        if not therapist:
            return Response({'error': 'No therapist profile linked to this account'},
                            status=status.HTTP_403_FORBIDDEN)
        if client.id not in _therapist_client_ids(therapist):
            return Response({'error': 'This client is not assigned to you'},
                            status=status.HTTP_403_FORBIDDEN)

    intakes = IntakeForm.objects.filter(client=client).select_related('therapist')
    notes = SoapNote.objects.filter(client=client).select_related('therapist', 'created_by')

    # Recent bookings for context (masked phone handled in client payload)
    bookings = Booking.objects.filter(
        Q(user=client) |
        (Q(guest_email=client.email) & ~Q(guest_email='')) |
        (Q(guest_phone=str(client.phone or '')) & ~Q(guest_phone=''))
    ).select_related('service', 'therapist')
    if for_therapist:
        # Therapists only see the bookings that belong to them
        bookings = bookings.filter(therapist=therapist)
    bookings = bookings.order_by('-date')[:20]

    booking_history = [{
        'id': b.id,
        'reference': b.reference,
        'date': b.date.isoformat(),
        'start_time': b.start_time.strftime('%I:%M %p'),
        'service': b.service.name,
        'therapist': b.therapist.name if b.therapist else None,
        'status': b.status,
    } for b in bookings]

    intakes_data = IntakeFormSerializer(intakes, many=True).data
    if for_therapist:
        # Therapists get the record summary but never the signed PDF
        # (it contains full contact info)
        for intake in intakes_data:
            intake['pdf_url'] = None
            data = intake.get('data') or {}
            data.pop('email', None)
            data.pop('phone', None)
            intake['data'] = data

    return Response({
        'client': _client_payload(client, for_therapist),
        'intakes': intakes_data,
        'soap_notes': SoapNoteSerializer(notes, many=True).data,
        'bookings': booking_history,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_soap_note(request, client_id):
    """Create a SOAP note for a client (staff only)."""
    if not can_access_client_records(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        client = User.objects.get(id=client_id, role='', is_admin=False, is_superuser=False)
    except User.DoesNotExist:
        return Response({'error': 'Client not found'}, status=status.HTTP_404_NOT_FOUND)

    therapist = None
    if user_is_therapist(request.user) and request.user.therapist_id:
        therapist = request.user.therapist
    elif request.data.get('therapist_id'):
        therapist = Therapist.objects.filter(id=request.data['therapist_id']).first()

    booking = None
    if request.data.get('booking_id'):
        booking = Booking.objects.filter(id=request.data['booking_id']).first()

    data = request.data.get('data') or {}
    if not isinstance(data, dict):
        return Response({'error': 'data must be an object'}, status=status.HTTP_400_BAD_REQUEST)

    note = SoapNote.objects.create(
        client=client,
        booking=booking,
        therapist=therapist,
        subjective=request.data.get('subjective', ''),
        objective=request.data.get('objective', ''),
        assessment=request.data.get('assessment', ''),
        plan=request.data.get('plan', ''),
        data=data,
        created_by=request.user,
    )
    return Response(SoapNoteSerializer(note).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def soap_note_detail(request, note_id):
    """Update (author or admin) or delete (admin only) a SOAP note."""
    if not can_access_client_records(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        note = SoapNote.objects.get(id=note_id)
    except SoapNote.DoesNotExist:
        return Response({'error': 'SOAP note not found'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        if not user_is_admin(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        note.delete()
        return Response({'success': True})

    if not user_is_admin(request.user) and note.created_by_id != request.user.id:
        return Response({'error': 'You can only edit your own notes'}, status=status.HTTP_403_FORBIDDEN)

    for field in ('subjective', 'objective', 'assessment', 'plan'):
        if field in request.data:
            setattr(note, field, request.data[field])
    if 'data' in request.data and isinstance(request.data['data'], dict):
        note.data = request.data['data']
    note.save()
    return Response(SoapNoteSerializer(note).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def client_by_booking(request, reference):
    """Resolve a booking reference to its client record id (staff only).

    Lets the schedule page jump straight to the client's record before
    a session.
    """
    if not can_access_client_records(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        booking = Booking.objects.get(reference=reference)
    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found'}, status=status.HTTP_404_NOT_FOUND)

    if booking.user_id:
        return Response({'client_id': booking.user_id})

    client, created = _match_or_create_client(
        booking.guest_first_name, booking.guest_last_name,
        booking.guest_email, booking.guest_phone
    )
    return Response({'client_id': client.id, 'client_created': created})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def intake_pdf(request, intake_id):
    """Stream a signed intake PDF (admin only).

    The PDF includes the client's full contact info and signature, so
    therapists are not allowed to download it — they get the on-screen
    summary instead.
    """
    if not user_is_admin(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        intake = IntakeForm.objects.get(id=intake_id)
    except IntakeForm.DoesNotExist:
        return Response({'error': 'Intake form not found'}, status=status.HTTP_404_NOT_FOUND)

    if not intake.pdf_file:
        return Response({'error': 'No PDF available for this intake'}, status=status.HTTP_404_NOT_FOUND)

    return FileResponse(
        intake.pdf_file.open('rb'),
        content_type='application/pdf',
        as_attachment=False,
        filename=f'intake_{intake.id}.pdf',
    )
