"""Views for booking management."""
from datetime import datetime, timedelta, date
from decimal import Decimal
from rest_framework import status, generics, viewsets
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.db.models import Count, Sum, Q
from django.db.models.functions import TruncDate

from .models import Service, Booking, BlockedTimeSlot, SessionPreference, Therapist, TherapistUnavailability
from .serializers import (
    ServiceSerializer,
    TherapistSerializer,
    AdminTherapistSerializer,
    BookingSerializer,
    BookingCreateSerializer,
    BlockedTimeSlotSerializer,
    SessionPreferenceSerializer,
    AdminBookingCreateSerializer
)
from .therapist_availability import (
    get_staff_schedule_therapists,
    is_therapist_bookable_for_slot,
    slot_blocked_by_unavailability,
)
from .services import (
    get_available_slots,
    get_next_available_date,
    is_slot_available,
    get_business_hours,
    get_active_therapists,
    get_default_therapist,
    get_effective_therapist,
    find_available_therapist,
    resolve_therapist,
)
from .email_service import send_booking_confirmation, send_crm_email, send_confirmation_email, send_cancellation_email
from apps.users.permissions import (
    is_admin as user_is_admin,
    is_therapist as user_is_therapist,
    can_view_schedule,
    can_manage_bookings,
    can_access_crm,
    can_view_financials,
    mask_phone,
)


def _therapist_scope_q(therapist_id):
    """Q filter for bookings of one therapist (legacy NULL = default therapist)."""
    try:
        target = Therapist.objects.get(id=therapist_id)
    except (Therapist.DoesNotExist, ValueError, TypeError):
        return Q(pk=-1)
    default = get_default_therapist()
    if default and target.id == default.id:
        return Q(therapist_id=target.id) | Q(therapist__isnull=True)
    return Q(therapist_id=target.id)


def _schedule_therapists_for(user):
    """Staff schedule filters include inactive therapists; therapists see only themselves."""
    if user_is_therapist(user) and not user_is_admin(user):
        if user.therapist_id:
            return list(Therapist.objects.filter(id=user.therapist_id))
        return []
    return get_staff_schedule_therapists()


def _mask_booking_contact(booking_data):
    """Privacy mask for therapist role.

    Client contact info is confidential: therapists see only the last 3
    digits of phone numbers and never see email addresses. Admin and
    marketer roles receive the unmasked data.
    """
    for field in ('customer_phone', 'guest_phone'):
        if booking_data.get(field):
            booking_data[field] = mask_phone(booking_data[field])
    for field in ('customer_email', 'guest_email'):
        if field in booking_data:
            booking_data[field] = ''
    return booking_data


class ServiceViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for services."""
    queryset = Service.objects.filter(is_active=True)
    serializer_class = ServiceSerializer
    permission_classes = [AllowAny]


class TherapistViewSet(viewsets.ReadOnlyModelViewSet):
    """Public list of active therapists (for the booking flow)."""
    queryset = Therapist.objects.filter(is_active=True)
    serializer_class = TherapistSerializer
    permission_classes = [AllowAny]


class AdminTherapistViewSet(viewsets.ModelViewSet):
    """ViewSet for managing therapists (admin)."""
    serializer_class = AdminTherapistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if not (self.request.user.is_admin or self.request.user.is_superuser):
            return Therapist.objects.none()
        return Therapist.objects.all()

    def destroy(self, request, *args, **kwargs):
        """Deactivate instead of delete when the therapist has bookings."""
        therapist = self.get_object()
        if therapist.bookings.exists():
            therapist.is_active = False
            therapist.save()
            return Response(
                {'detail': 'Therapist has bookings; deactivated instead of deleted.',
                 'deactivated': True},
                status=status.HTTP_200_OK
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Permanently or temporarily remove therapist from new public bookings."""
        if not user_is_admin(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

        therapist = self.get_object()
        kind = request.data.get('kind', 'permanent')

        if kind == 'permanent':
            therapist.is_active = False
            therapist.save()
            return Response({'therapist': AdminTherapistSerializer(therapist).data})

        start_date = request.data.get('start_date')
        end_date = request.data.get('end_date') or start_date
        start_time = request.data.get('start_time')
        end_time = request.data.get('end_time')
        reason = request.data.get('reason', '')

        if kind == 'date_range':
            if not start_date:
                return Response({'error': 'start_date is required'}, status=status.HTTP_400_BAD_REQUEST)
            TherapistUnavailability.objects.create(
                therapist=therapist,
                kind='date_range',
                start_date=start_date,
                end_date=end_date,
                reason=reason,
                created_by=request.user,
            )
        elif kind == 'daily_time':
            if not start_date or not start_time or not end_time:
                return Response(
                    {'error': 'start_date, start_time and end_time are required'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            TherapistUnavailability.objects.create(
                therapist=therapist,
                kind='daily_time',
                start_date=start_date,
                end_date=end_date,
                start_time=start_time,
                end_time=end_time,
                reason=reason,
                created_by=request.user,
            )
        else:
            return Response({'error': 'kind must be permanent, date_range, or daily_time'},
                            status=status.HTTP_400_BAD_REQUEST)

        therapist.refresh_from_db()
        return Response({'therapist': AdminTherapistSerializer(therapist).data})

    @action(detail=True, methods=['post'])
    def reactivate(self, request, pk=None):
        """Re-enable therapist for public booking flow."""
        if not user_is_admin(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        therapist = self.get_object()
        therapist.is_active = True
        therapist.save()
        return Response({'therapist': AdminTherapistSerializer(therapist).data})

    @action(detail=True, methods=['delete'], url_path=r'unavailability/(?P<rule_id>[^/.]+)')
    def remove_unavailability(self, request, pk=None, rule_id=None):
        if not user_is_admin(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        therapist = self.get_object()
        try:
            rule = therapist.unavailabilities.get(id=rule_id)
        except TherapistUnavailability.DoesNotExist:
            return Response({'error': 'Unavailability rule not found'}, status=status.HTTP_404_NOT_FOUND)
        rule.is_active = False
        rule.save()
        therapist.refresh_from_db()
        return Response({'therapist': AdminTherapistSerializer(therapist).data})


@api_view(['GET'])
@permission_classes([AllowAny])
def check_availability(request):
    """Check available time slots for a date."""
    date_str = request.query_params.get('date')
    service_id = request.query_params.get('service_id')
    
    if not date_str or not service_id:
        return Response(
            {'error': 'date and service_id are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        date = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return Response(
            {'error': 'Invalid date format. Use YYYY-MM-DD'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Get current date in PST (not UTC)
    now_pst = timezone.localtime(timezone.now())
    today_pst = now_pst.date()
    
    # Don't allow booking in the past (using PST date)
    if date < today_pst:
        return Response({
            'date': date_str,
            'available': False,
            'slots': [],
            'message': 'Cannot book in the past'
        })
    
    hours = get_business_hours(date)
    if not hours:
        return Response({
            'date': date_str,
            'available': False,
            'slots': [],
            'message': 'Closed on this day'
        })

    # Optional therapist filter; omitted/'any' keeps the legacy behavior
    therapist_id = request.query_params.get('therapist_id')
    slots = get_available_slots(date, service_id, therapist_id=therapist_id)

    # Per-therapist slot groups so the booking flow can offer
    # "Tina 10:00 / Yumi 11:00" style selection. Empty list in
    # legacy mode (no therapists configured); old clients ignore it.
    therapists_payload = []
    for t in get_active_therapists():
        therapists_payload.append({
            'id': t.id,
            'name': t.name,
            'title': t.title,
            'color': t.color,
            'photo_url': t.photo_url,
            'slots': get_available_slots(date, service_id, therapist_id=t.id),
        })

    return Response({
        'date': date_str,
        'available': len(slots) > 0,
        'slots': slots,
        'therapists': therapists_payload,
        'business_hours': {
            'open': hours['open'].strftime('%I:%M %p'),
            'close': hours['close'].strftime('%I:%M %p')
        }
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def next_available(request):
    """Find the next available date."""
    service_id = request.query_params.get('service_id')
    
    if not service_id:
        return Response(
            {'error': 'service_id is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    result = get_next_available_date(
        service_id,
        therapist_id=request.query_params.get('therapist_id')
    )
    
    if result:
        return Response(result)
    
    return Response({
        'message': 'No availability found in the next 30 days'
    }, status=status.HTTP_404_NOT_FOUND)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def create_booking(request):
    """Create a new booking."""
    serializer = BookingCreateSerializer(data=request.data)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate availability
    data = serializer.validated_data
    date = data['date']
    start_time = data['start_time']
    end_time = data['end_time']
    therapist = data.get('therapist')

    if therapist:
        # Client chose a specific therapist
        if not is_slot_available(date, start_time, end_time, therapist=therapist):
            return Response(
                {'error': 'This time slot is no longer available'},
                status=status.HTTP_409_CONFLICT
            )
    else:
        # No preference (or legacy client): auto-assign the first free therapist.
        # In legacy mode (no therapists configured) this preserves the
        # original global availability check.
        if not is_slot_available(date, start_time, end_time):
            return Response(
                {'error': 'This time slot is no longer available'},
                status=status.HTTP_409_CONFLICT
            )
        assigned = find_available_therapist(date, start_time, end_time)
        if assigned:
            serializer.validated_data['therapist'] = assigned

    # Create booking
    booking = serializer.save()

    # Send confirmation email (non-blocking)
    try:
        send_booking_confirmation(booking)
    except Exception as e:
        # Log error but don't fail the booking
        print(f"Email send failed: {e}")

    # SMS mirror of the email workflow (non-blocking): inquiry text to the
    # guest + a copy of the new booking to the assigned therapist's phone
    from apps.sms.services import send_booking_inquiry_sms, send_therapist_copy_sms
    send_booking_inquiry_sms(booking)
    send_therapist_copy_sms(booking)

    return Response(
        BookingSerializer(booking).data,
        status=status.HTTP_201_CREATED
    )


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def update_preferences(request, booking_reference):
    """Update session preferences for a booking."""
    try:
        booking = Booking.objects.get(reference=booking_reference)
    except Booking.DoesNotExist:
        return Response(
            {'error': 'Booking not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    preferences, created = SessionPreference.objects.get_or_create(booking=booking)
    serializer = SessionPreferenceSerializer(preferences, data=request.data, partial=True)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    serializer.save()
    return Response(serializer.data)


# Admin views

class BookingViewSet(viewsets.ModelViewSet):
    """ViewSet for managing bookings (admin)."""
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        if not can_manage_bookings(self.request.user):
            return Booking.objects.none()
        
        queryset = Booking.objects.all().select_related('service', 'user', 'therapist')

        # Filter by date range
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        status_filter = self.request.query_params.get('status')
        therapist_filter = self.request.query_params.get('therapist_id')

        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        if therapist_filter:
            default = get_default_therapist()
            if default and str(default.id) == str(therapist_filter):
                # Legacy bookings (no therapist) belong to the default therapist
                queryset = queryset.filter(
                    Q(therapist_id=therapist_filter) | Q(therapist__isnull=True)
                )
            else:
                queryset = queryset.filter(therapist_id=therapist_filter)
        
        return queryset.order_by('-created_at')  # Order by booking time, most recent first
    
    @action(detail=True, methods=['post'])
    def confirm(self, request, pk=None):
        """Confirm a booking."""
        if not can_manage_bookings(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        booking = self.get_object()
        booking.status = 'confirmed'
        booking.save()
        # Send confirmation email
        try:
            send_confirmation_email(booking)
        except Exception as e:
            print(f"Email send failed: {e}")
        # SMS mirror (non-blocking)
        from apps.sms.services import send_booking_confirmation_sms
        send_booking_confirmation_sms(booking)
        return Response(BookingSerializer(booking).data)
    
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        """Cancel a booking."""
        if not can_manage_bookings(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        booking = self.get_object()
        booking.status = 'cancelled'
        booking.save()
        # Send cancellation email
        try:
            send_cancellation_email(booking)
        except Exception as e:
            print(f"Email send failed: {e}")
        # SMS mirror (non-blocking)
        from apps.sms.services import send_booking_cancellation_sms
        send_booking_cancellation_sms(booking)
        return Response(BookingSerializer(booking).data)

    def destroy(self, request, *args, **kwargs):
        """Permanently delete a booking record."""
        if not can_manage_bookings(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)
    
    @action(detail=True, methods=['post'])
    def complete(self, request, pk=None):
        """Mark booking as completed with payment amount."""
        if not can_manage_bookings(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        booking = self.get_object()
        payment_amount = request.data.get('payment_amount')
        if payment_amount is not None:
            try:
                booking.payment_amount = float(payment_amount)
            except (ValueError, TypeError):
                return Response({'error': 'Invalid payment amount'}, status=status.HTTP_400_BAD_REQUEST)
        payment_method = request.data.get('payment_method', '')
        valid_methods = {'cash', 'card', 'venmo', 'zelle', ''}
        if payment_method not in valid_methods:
            return Response({'error': 'Invalid payment method'}, status=status.HTTP_400_BAD_REQUEST)
        booking.payment_method = payment_method
        booking.status = 'completed'
        booking.save()

        from apps.accounting.services import record_booking_income
        record_booking_income(booking, user=request.user)

        return Response(BookingSerializer(booking).data)
    
    def partial_update(self, request, pk=None):
        """Update a booking's details (date, time, customer info, service)."""
        if not can_manage_bookings(request.user):
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        booking = self.get_object()
        
        # Extract updatable fields
        data = request.data
        
        # Update date and time if provided
        if 'date' in data:
            try:
                new_date = datetime.strptime(data['date'], '%Y-%m-%d').date()
                booking.date = new_date
            except ValueError:
                return Response({'error': 'Invalid date format'}, status=status.HTTP_400_BAD_REQUEST)
        
        if 'start_time' in data:
            try:
                new_start_time = datetime.strptime(data['start_time'], '%H:%M').time()
                booking.start_time = new_start_time
                # Calculate new end time based on service duration
                service = booking.service
                if 'service_id' in data:
                    try:
                        service = Service.objects.get(id=data['service_id'])
                    except Service.DoesNotExist:
                        return Response({'error': 'Service not found'}, status=status.HTTP_404_NOT_FOUND)
                
                start_dt = datetime.combine(booking.date, new_start_time)
                end_dt = start_dt + timedelta(minutes=service.duration)
                booking.end_time = end_dt.time()
            except ValueError:
                return Response({'error': 'Invalid time format'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Update service if provided
        if 'service_id' in data:
            try:
                new_service = Service.objects.get(id=data['service_id'])
                booking.service = new_service
                # Recalculate end time with new service duration
                start_dt = datetime.combine(booking.date, booking.start_time)
                end_dt = start_dt + timedelta(minutes=new_service.duration)
                booking.end_time = end_dt.time()
            except Service.DoesNotExist:
                return Response({'error': 'Service not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Update customer info
        if 'customer_name' in data:
            name_parts = data['customer_name'].strip().split(' ', 1)
            if booking.user:
                booking.user.first_name = name_parts[0]
                booking.user.last_name = name_parts[1] if len(name_parts) > 1 else ''
                booking.user.save()
            else:
                booking.guest_first_name = name_parts[0]
                booking.guest_last_name = name_parts[1] if len(name_parts) > 1 else ''
        
        if 'customer_phone' in data:
            if booking.user:
                booking.user.phone = data['customer_phone'].strip()
                booking.user.save()
            else:
                booking.guest_phone = data['customer_phone'].strip()

        # Update therapist if provided
        if 'therapist_id' in data:
            if data['therapist_id'] in (None, '', 'null'):
                booking.therapist = None
            else:
                try:
                    booking.therapist = Therapist.objects.get(id=data['therapist_id'])
                except Therapist.DoesNotExist:
                    return Response({'error': 'Therapist not found'}, status=status.HTTP_404_NOT_FOUND)

        # Validate slot availability (excluding current booking)
        if not is_slot_available(booking.date, booking.start_time, booking.end_time,
                                 exclude_booking_id=booking.id,
                                 therapist=get_effective_therapist(booking),
                                 ignore_unavailability=True):
            return Response(
                {'error': 'The selected time slot is not available or conflicts with another booking.'},
                status=status.HTTP_409_CONFLICT
            )
        
        booking.save()
        return Response(BookingSerializer(booking).data)


@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def admin_create_booking(request):
    """Staff creates a booking for a call-in customer (admin or frontdesk)."""
    if not can_manage_bookings(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)
    
    serializer = AdminBookingCreateSerializer(data=request.data)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    booking = serializer.save()

    # Send confirmation email if email provided
    if booking.guest_email:
        try:
            send_booking_confirmation(booking)
        except Exception as e:
            print(f"Email send failed: {e}")

    # SMS mirror for call-in bookings created by staff (non-blocking)
    from apps.sms.services import send_booking_inquiry_sms, send_therapist_copy_sms
    send_booking_inquiry_sms(booking)
    send_therapist_copy_sms(booking)

    return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BlockedTimeSlotViewSet(viewsets.ModelViewSet):
    """ViewSet for managing blocked time slots (admin)."""
    serializer_class = BlockedTimeSlotSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        if not (self.request.user.is_admin or self.request.user.is_superuser):
            return BlockedTimeSlot.objects.none()
        return BlockedTimeSlot.objects.all()
    
    def list(self, request, *args, **kwargs):
        """List blocked slots - admin only."""
        if not (request.user.is_admin or request.user.is_superuser):
            return Response(
                {'error': 'Admin access required'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().list(request, *args, **kwargs)
    
    def create(self, request, *args, **kwargs):
        """Create blocked slot - admin only."""
        if not (request.user.is_admin or request.user.is_superuser):
            return Response(
                {'error': 'Admin access required'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().create(request, *args, **kwargs)
    
    def update(self, request, *args, **kwargs):
        """Update blocked slot - admin only."""
        if not (request.user.is_admin or request.user.is_superuser):
            return Response(
                {'error': 'Admin access required'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)
    
    def destroy(self, request, *args, **kwargs):
        """Delete blocked slot - admin only."""
        if not (request.user.is_admin or request.user.is_superuser):
            return Response(
                {'error': 'Admin access required'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)
    
    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_dashboard_stats(request):
    """Get dashboard statistics for admin."""
    if not (request.user.is_admin or request.user.is_superuser):
        return Response(
            {'error': 'Admin access required'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Use PST date
    now_pst = timezone.localtime(timezone.now())
    today = now_pst.date()
    week_start = today - timedelta(days=today.weekday())
    
    stats = {
        'today_bookings': Booking.objects.filter(date=today).count(),
        'pending_bookings': Booking.objects.filter(status='pending').count(),
        'this_week_bookings': Booking.objects.filter(
            date__gte=week_start,
            date__lte=week_start + timedelta(days=6)
        ).count(),
        'upcoming_bookings': Booking.objects.filter(
            date__gte=today,
            status__in=['pending', 'confirmed']
        ).count(),
    }
    
    return Response(stats)


# Schedule View endpoints
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def schedule_day_view(request):
    """Get schedule for a specific day with merged bookings and blocked slots.

    Access: admin (full), marketer (view all), therapist (own schedule only,
    phone numbers masked).
    """
    if not can_view_schedule(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    date_str = request.query_params.get('date')
    if not date_str:
        # Use PST date as default
        now_pst = timezone.localtime(timezone.now())
        date_str = now_pst.date().isoformat()
    
    try:
        view_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return Response({'error': 'Invalid date format'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Get bookings for the day (include completed to show payment info)
    bookings = Booking.objects.filter(
        date=view_date,
        status__in=['pending', 'confirmed', 'completed']
    ).select_related('service', 'therapist').order_by('start_time')

    # Get blocked slots for the day
    blocked = BlockedTimeSlot.objects.filter(date=view_date).select_related('therapist').order_by('start_time')

    # Optional therapist filter. Therapist role is always forced to their own schedule.
    therapist_id = request.query_params.get('therapist_id')
    requester_is_therapist = user_is_therapist(request.user) and not user_is_admin(request.user)
    if requester_is_therapist:
        if not request.user.therapist_id:
            return Response({'error': 'No therapist profile linked to this account'},
                            status=status.HTTP_403_FORBIDDEN)
        therapist_id = str(request.user.therapist_id)
    if therapist_id and therapist_id != 'any':
        bookings = bookings.filter(_therapist_scope_q(therapist_id))
        # Blocks with no therapist apply to everyone
        blocked = blocked.filter(Q(therapist_id=therapist_id) | Q(therapist__isnull=True))
    
    from .services import get_business_hours
    hours = get_business_hours(view_date)
    
    # Build schedule items (merged blocks instead of 30-min slots)
    schedule_items = []
    
    if hours:
        # Add bookings as schedule items
        for booking in bookings:
            booking_data = BookingSerializer(booking).data
            if requester_is_therapist:
                # Privacy: therapists see only the last 3 digits of phone numbers
                booking_data = _mask_booking_contact(booking_data)
                # Therapists don't handle payments
                booking_data.pop('payment_amount', None)
            schedule_items.append({
                'type': 'booking',
                'start_time': booking.start_time.strftime('%H:%M'),
                'end_time': booking.end_time.strftime('%H:%M'),
                'start_display': booking.start_time.strftime('%I:%M %p'),
                'end_display': booking.end_time.strftime('%I:%M %p'),
                'booking': booking_data,
                'duration': booking.service.duration,
            })
        
        # Add blocked slots as schedule items
        for bs in blocked:
            if bs.is_full_day:
                schedule_items.append({
                    'type': 'blocked',
                    'start_time': hours['open'].strftime('%H:%M'),
                    'end_time': hours['close'].strftime('%H:%M'),
                    'start_display': hours['open'].strftime('%I:%M %p'),
                    'end_display': hours['close'].strftime('%I:%M %p'),
                    'reason': bs.reason or 'Blocked',
                    'is_full_day': True,
                    'therapist': TherapistSerializer(bs.therapist).data if bs.therapist else None,
                })
            else:
                schedule_items.append({
                    'type': 'blocked',
                    'start_time': bs.start_time.strftime('%H:%M'),
                    'end_time': bs.end_time.strftime('%H:%M'),
                    'start_display': bs.start_time.strftime('%I:%M %p'),
                    'end_display': bs.end_time.strftime('%I:%M %p'),
                    'reason': bs.reason or 'Blocked',
                    'is_full_day': False,
                    'therapist': TherapistSerializer(bs.therapist).data if bs.therapist else None,
                })
        
        # Sort by start time
        schedule_items.sort(key=lambda x: x['start_time'])
        
        # Find available slots (gaps between bookings/blocks)
        available_slots = []
        current_time = hours['open']
        close_time = hours['close']
        
        for item in schedule_items:
            item_start = datetime.strptime(item['start_time'], '%H:%M').time()
            if current_time < item_start:
                available_slots.append({
                    'type': 'available',
                    'start_time': current_time.strftime('%H:%M'),
                    'end_time': item_start.strftime('%H:%M'),
                    'start_display': current_time.strftime('%I:%M %p'),
                    'end_display': item_start.strftime('%I:%M %p'),
                })
            item_end = datetime.strptime(item['end_time'], '%H:%M').time()
            if item_end > current_time:
                current_time = item_end
        
        # Add final available slot if any
        if current_time < close_time:
            available_slots.append({
                'type': 'available',
                'start_time': current_time.strftime('%H:%M'),
                'end_time': close_time.strftime('%H:%M'),
                'start_display': current_time.strftime('%I:%M %p'),
                'end_display': close_time.strftime('%I:%M %p'),
            })
        
        # Merge all items and sort
        all_items = schedule_items + available_slots
        all_items.sort(key=lambda x: x['start_time'])
    else:
        all_items = []
    
    return Response({
        'date': date_str,
        'day_name': view_date.strftime('%A'),
        'is_open': hours is not None,
        'schedule': all_items,
        'total_bookings': bookings.count(),
        'blocked_slots_count': blocked.count(),
        'therapists': TherapistSerializer(_schedule_therapists_for(request.user), many=True).data,
        'therapist_id': therapist_id if therapist_id and therapist_id != 'any' else None,
        'business_hours': {
            'open': hours['open'].strftime('%I:%M %p') if hours else None,
            'close': hours['close'].strftime('%I:%M %p') if hours else None,
        }
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def schedule_month_view(request):
    """Get schedule overview for a month."""
    if not can_view_schedule(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    # Use PST for default year/month
    now_pst = timezone.localtime(timezone.now())
    year = int(request.query_params.get('year', now_pst.year))
    month = int(request.query_params.get('month', now_pst.month))
    
    # Get first and last day of month
    from calendar import monthrange
    _, last_day = monthrange(year, month)
    start_date = date(year, month, 1)
    end_date = date(year, month, last_day)
    
    # Get booking counts per day - EXCLUDE cancelled bookings
    month_bookings = Booking.objects.filter(
        date__gte=start_date,
        date__lte=end_date,
        status__in=['pending', 'confirmed', 'completed']  # Exclude cancelled
    )
    # Therapist role only sees their own booking counts
    if user_is_therapist(request.user) and not user_is_admin(request.user):
        if not request.user.therapist_id:
            return Response({'error': 'No therapist profile linked to this account'},
                            status=status.HTTP_403_FORBIDDEN)
        month_bookings = month_bookings.filter(_therapist_scope_q(request.user.therapist_id))
    elif request.query_params.get('therapist_id'):
        month_bookings = month_bookings.filter(_therapist_scope_q(request.query_params['therapist_id']))
    bookings_by_day = month_bookings.values('date').annotate(count=Count('id'))
    
    # Get blocked days
    blocked_days = BlockedTimeSlot.objects.filter(
        date__gte=start_date,
        date__lte=end_date,
        is_full_day=True
    ).values_list('date', flat=True)
    
    # Build calendar data
    days = []
    current_date = start_date
    while current_date <= end_date:
        booking_count = next(
            (b['count'] for b in bookings_by_day if b['date'] == current_date),
            0
        )
        days.append({
            'date': current_date.isoformat(),
            'day': current_date.day,
            'day_name': current_date.strftime('%a'),
            'booking_count': booking_count,
            'is_blocked': current_date in blocked_days,
            'is_open': current_date.strftime('%A') in ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        })
        current_date += timedelta(days=1)
    
    return Response({
        'year': year,
        'month': month,
        'month_name': date(year, month, 1).strftime('%B'),
        'days': days,
        'total_bookings': sum(d['booking_count'] for d in days),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def schedule_year_view(request):
    """Get schedule overview for a year."""
    if not can_view_schedule(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    # Use PST for default year
    now_pst = timezone.localtime(timezone.now())
    year = int(request.query_params.get('year', now_pst.year))
    
    start_date = date(year, 1, 1)
    end_date = date(year, 12, 31)
    
    # Get booking counts per month - EXCLUDE cancelled bookings
    from django.db.models.functions import ExtractMonth
    year_bookings = Booking.objects.filter(
        date__gte=start_date,
        date__lte=end_date,
        status__in=['pending', 'confirmed', 'completed']  # Exclude cancelled
    )
    # Therapist role only sees their own booking counts
    if user_is_therapist(request.user) and not user_is_admin(request.user):
        if not request.user.therapist_id:
            return Response({'error': 'No therapist profile linked to this account'},
                            status=status.HTTP_403_FORBIDDEN)
        year_bookings = year_bookings.filter(_therapist_scope_q(request.user.therapist_id))
    elif request.query_params.get('therapist_id'):
        year_bookings = year_bookings.filter(_therapist_scope_q(request.query_params['therapist_id']))
    bookings_by_month = year_bookings.annotate(
        month=ExtractMonth('date')
    ).values('month').annotate(count=Count('id')).order_by('month')
    
    months = []
    for m in range(1, 13):
        count = next((b['count'] for b in bookings_by_month if b['month'] == m), 0)
        months.append({
            'month': m,
            'name': date(year, m, 1).strftime('%B'),
            'short_name': date(year, m, 1).strftime('%b'),
            'booking_count': count,
        })
    
    return Response({
        'year': year,
        'months': months,
        'total_bookings': sum(m['booking_count'] for m in months),
    })


# CRM Email endpoint
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_crm_campaign(request):
    """Send email campaign to users (admin or marketer)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    
    recipients = request.data.get('recipients', [])
    subject = request.data.get('subject', '')
    message = request.data.get('message', '')
    
    if not recipients or not subject or not message:
        return Response(
            {'error': 'recipients, subject, and message are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    result = send_crm_email(recipients, subject, message)
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def bookkeeping_summary(request):
    """Get bookkeeping summary: per-user totals, monthly/yearly revenue.

    Admin only. Supports:
    - ?year=&month=&day= drill-down (day requires month)
    - ?therapist_id= to see one therapist's income only
    Payment history and per-therapist analysis included.
    """
    if not can_view_financials(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    now_pst = timezone.localtime(timezone.now())
    year = int(request.query_params.get('year', now_pst.year))
    month = request.query_params.get('month')
    day = request.query_params.get('day')
    therapist_id = request.query_params.get('therapist_id')

    from apps.users.models import User
    from django.db.models.functions import ExtractMonth, ExtractYear

    # Base queryset: completed bookings with payment
    completed_bookings = Booking.objects.filter(
        status='completed',
        payment_amount__isnull=False
    ).select_related('service', 'therapist', 'user')

    if therapist_id and therapist_id != 'any':
        completed_bookings = completed_bookings.filter(_therapist_scope_q(therapist_id))

    # ---- Overall stats ----
    all_time_stats = completed_bookings.aggregate(
        total_revenue=Sum('payment_amount'),
        total_completed=Count('id')
    )
    
    # ---- Year stats ----
    year_bookings = completed_bookings.filter(date__year=year)
    year_stats = year_bookings.aggregate(
        total_revenue=Sum('payment_amount'),
        total_completed=Count('id')
    )
    
    # Monthly breakdown for the year
    monthly_data = year_bookings.annotate(
        month=ExtractMonth('date')
    ).values('month').annotate(
        revenue=Sum('payment_amount'),
        count=Count('id')
    ).order_by('month')
    
    months = []
    for m in range(1, 13):
        entry = next((md for md in monthly_data if md['month'] == m), None)
        months.append({
            'month': m,
            'name': date(year, m, 1).strftime('%B'),
            'short_name': date(year, m, 1).strftime('%b'),
            'revenue': float(entry['revenue']) if entry and entry['revenue'] else 0,
            'count': entry['count'] if entry else 0,
        })
    
    # ---- Month detail (if requested) ----
    month_detail = None
    if month:
        month = int(month)
        month_bookings = completed_bookings.filter(date__year=year, date__month=month)
        month_stats = month_bookings.aggregate(
            total_revenue=Sum('payment_amount'),
            total_completed=Count('id')
        )
        # Per-day breakdown
        daily_data = month_bookings.values('date').annotate(
            revenue=Sum('payment_amount'),
            count=Count('id')
        ).order_by('date')
        month_detail = {
            'year': year,
            'month': month,
            'month_name': date(year, month, 1).strftime('%B'),
            'total_revenue': float(month_stats['total_revenue']) if month_stats['total_revenue'] else 0,
            'total_completed': month_stats['total_completed'] or 0,
            'daily': [{
                'date': d['date'].isoformat(),
                'revenue': float(d['revenue']) if d['revenue'] else 0,
                'count': d['count']
            } for d in daily_data],
        }

    # ---- Per-therapist breakdown (year, or selected month) ----
    therapist_breakdown = []
    breakdown_base = Booking.objects.filter(
        status='completed', payment_amount__isnull=False, date__year=year
    )
    if month:
        breakdown_base = breakdown_base.filter(date__month=month)
    default_therapist = get_default_therapist()
    for t in Therapist.objects.all():
        t_q = _therapist_scope_q(t.id)
        stats = breakdown_base.filter(t_q).aggregate(
            revenue=Sum('payment_amount'), count=Count('id')
        )
        therapist_breakdown.append({
            'id': t.id,
            'name': t.name,
            'color': t.color,
            'is_active': t.is_active,
            'revenue': float(stats['revenue']) if stats['revenue'] else 0,
            'count': stats['count'] or 0,
        })
    # Unassigned legacy revenue is attributed to the default therapist by
    # _therapist_scope_q; if no therapists exist yet, show it as one line.
    if not therapist_breakdown:
        stats = breakdown_base.aggregate(revenue=Sum('payment_amount'), count=Count('id'))
        if stats['count']:
            therapist_breakdown.append({
                'id': None,
                'name': 'Unassigned',
                'color': '#94a3b8',
                'is_active': True,
                'revenue': float(stats['revenue']) if stats['revenue'] else 0,
                'count': stats['count'] or 0,
            })

    # ---- Payment history ----
    history_qs = completed_bookings.filter(date__year=year)
    if month:
        history_qs = history_qs.filter(date__month=month)
    if day and month:
        history_qs = history_qs.filter(date__day=int(day))
    payments = [{
        'id': b.id,
        'reference': b.reference,
        'date': b.date.isoformat(),
        'time': b.start_time.strftime('%I:%M %p'),
        'customer_name': b.get_customer_name(),
        'service': b.service.name,
        'therapist': b.therapist.name if b.therapist else (
            default_therapist.name if default_therapist else None
        ),
        'therapist_id': b.therapist_id or (default_therapist.id if default_therapist else None),
        'amount': float(b.payment_amount),
        'payment_method': b.payment_method or '',
        'completed_at': b.updated_at.isoformat() if b.updated_at else None,
    } for b in history_qs.order_by('-date', '-start_time')[:200]]

    # ---- Per-customer totals ----
    # Registered users
    user_totals = completed_bookings.filter(
        user__isnull=False
    ).values(
        'user__id', 'user__first_name', 'user__last_name', 'user__email', 'user__phone'
    ).annotate(
        total_paid=Sum('payment_amount'),
        completed_count=Count('id')
    ).order_by('-total_paid')
    
    customer_payments = []
    for ut in user_totals:
        customer_payments.append({
            'id': f"user_{ut['user__id']}",
            'name': f"{ut['user__first_name'] or ''} {ut['user__last_name'] or ''}".strip() or ut['user__email'],
            'email': ut['user__email'] or '',
            'phone': str(ut['user__phone']) if ut['user__phone'] else '',
            'total_paid': float(ut['total_paid']) if ut['total_paid'] else 0,
            'completed_count': ut['completed_count'],
        })
    
    # Guest totals (grouped by guest_phone or guest_email)
    guest_by_phone = completed_bookings.filter(
        user__isnull=True
    ).exclude(guest_phone='').values(
        'guest_phone'
    ).annotate(
        total_paid=Sum('payment_amount'),
        completed_count=Count('id')
    ).order_by('-total_paid')
    
    seen_phones = set()
    for gt in guest_by_phone:
        phone = gt['guest_phone']
        if phone in seen_phones:
            continue
        seen_phones.add(phone)
        # Get the latest booking for this guest to get name info
        latest = completed_bookings.filter(
            user__isnull=True, guest_phone=phone
        ).order_by('-date').first()
        name = f"{latest.guest_first_name or ''} {latest.guest_last_name or ''}".strip() if latest else ''
        customer_payments.append({
            'id': f"guest_p_{phone}",
            'name': name or phone,
            'email': latest.guest_email if latest else '',
            'phone': phone,
            'total_paid': float(gt['total_paid']) if gt['total_paid'] else 0,
            'completed_count': gt['completed_count'],
        })
    
    # Sort by total paid descending
    customer_payments.sort(key=lambda x: x['total_paid'], reverse=True)
    
    return Response({
        'all_time': {
            'total_revenue': float(all_time_stats['total_revenue']) if all_time_stats['total_revenue'] else 0,
            'total_completed': all_time_stats['total_completed'] or 0,
        },
        'year': year,
        'year_stats': {
            'total_revenue': float(year_stats['total_revenue']) if year_stats['total_revenue'] else 0,
            'total_completed': year_stats['total_completed'] or 0,
        },
        'months': months,
        'month_detail': month_detail,
        'customer_payments': customer_payments,
        'therapist_breakdown': therapist_breakdown,
        'payments': payments,
        'therapists': TherapistSerializer(Therapist.objects.all(), many=True).data,
        'therapist_id': therapist_id if therapist_id and therapist_id != 'any' else None,
    })

