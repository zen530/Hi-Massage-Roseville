"""Views for user management."""
import logging
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response
from .auth_utils import find_user_by_login, normalize_phone_e164
from .models import User
from .serializers import (
    UserSerializer, 
    UserRegistrationSerializer, 
    AdminLoginSerializer
)
from .authentication import generate_token
from .permissions import is_admin as user_is_admin, can_access_crm

logger = logging.getLogger(__name__)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def manage_staff(request):
    """List or create employee accounts (admin only)."""
    if not user_is_admin(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        staff = User.objects.filter(role__in=['therapist', 'marketer']).order_by('role', 'email')
        return Response({'staff': UserSerializer(staff, many=True).data})

    # POST: create a therapist or marketer login
    email = request.data.get('email', '').strip().lower()
    password = request.data.get('password', '')
    role = request.data.get('role', '')
    therapist_id = request.data.get('therapist_id')

    if role not in ('therapist', 'marketer'):
        return Response({'error': 'role must be therapist or marketer'}, status=status.HTTP_400_BAD_REQUEST)
    if not email or not password:
        return Response({'error': 'email and password are required'}, status=status.HTTP_400_BAD_REQUEST)
    if len(password) < 8:
        return Response({'error': 'Password must be at least 8 characters'}, status=status.HTTP_400_BAD_REQUEST)

    therapist = None
    if role == 'therapist':
        from apps.bookings.models import Therapist
        try:
            therapist = Therapist.objects.get(id=therapist_id)
        except (Therapist.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'A valid therapist_id is required for therapist accounts'},
                            status=status.HTTP_400_BAD_REQUEST)
        if hasattr(therapist, 'user_account') and therapist.user_account:
            return Response({'error': 'This therapist already has a login account'},
                            status=status.HTTP_400_BAD_REQUEST)

    existing = User.objects.filter(email=email).first()
    if existing:
        if existing.is_employee:
            return Response({'error': 'A staff account with this email already exists'},
                            status=status.HTTP_400_BAD_REQUEST)
        # Upgrade an existing customer/CRM record to an employee login
        user = existing
        user.set_password(password)
    else:
        user = User(email=email)
        user.set_password(password)

    user.role = role
    user.therapist = therapist
    user.first_name = request.data.get('first_name', user.first_name or (therapist.name if therapist else ''))
    user.last_name = request.data.get('last_name', user.last_name or '')
    phone_raw = request.data.get('phone', '').strip()
    if phone_raw:
        phone_e164 = normalize_phone_e164(phone_raw)
        if not phone_e164:
            return Response({'error': 'Invalid phone number'}, status=status.HTTP_400_BAD_REQUEST)
        user.phone = phone_e164
    user.is_active = True
    user.save()

    return Response({'staff': UserSerializer(user).data}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def manage_staff_detail(request, user_id):
    """Update or deactivate an employee account (admin only)."""
    if not user_is_admin(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    try:
        user = User.objects.get(id=user_id, role__in=['therapist', 'marketer'])
    except User.DoesNotExist:
        return Response({'error': 'Staff account not found'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        # Remove staff access but keep the account/history
        user.role = ''
        user.therapist = None
        user.is_active = True
        user.set_unusable_password()
        user.save()
        return Response({'success': True, 'message': 'Staff access removed'})

    if 'password' in request.data and request.data['password']:
        if len(request.data['password']) < 8:
            return Response({'error': 'Password must be at least 8 characters'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(request.data['password'])
    if 'first_name' in request.data:
        user.first_name = request.data['first_name']
    if 'last_name' in request.data:
        user.last_name = request.data['last_name']
    if 'phone' in request.data:
        phone_raw = request.data.get('phone', '').strip()
        if phone_raw:
            phone_e164 = normalize_phone_e164(phone_raw)
            if not phone_e164:
                return Response({'error': 'Invalid phone number'}, status=status.HTTP_400_BAD_REQUEST)
            user.phone = phone_e164
        else:
            user.phone = None
    if 'is_active' in request.data:
        user.is_active = bool(request.data['is_active'])
    if 'therapist_id' in request.data and user.role == 'therapist':
        from apps.bookings.models import Therapist
        try:
            user.therapist = Therapist.objects.get(id=request.data['therapist_id'])
        except (Therapist.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Therapist not found'}, status=status.HTTP_404_NOT_FOUND)
    user.save()
    return Response({'staff': UserSerializer(user).data})


@api_view(['GET'])
@permission_classes([AllowAny])
def login_test(request):
    """Test endpoint to verify login URL is reachable."""
    return Response({
        'status': 'ok',
        'message': 'Login endpoint is reachable',
        'method': request.method
    })


@api_view(['POST', 'OPTIONS', 'GET'])
@authentication_classes([])  # Disable all authentication for login
@permission_classes([AllowAny])
def admin_login(request):
    """Admin login endpoint - completely open, no authentication required."""
    # Handle GET requests for testing
    if request.method == 'GET':
        return Response({
            'status': 'ok',
            'message': 'Login endpoint is accessible',
            'method': 'GET'
        })
    
    # Handle CORS preflight
    if request.method == 'OPTIONS':
        response = Response(status=status.HTTP_200_OK)
        origin = request.headers.get('Origin', '*')
        response['Access-Control-Allow-Origin'] = origin
        response['Access-Control-Allow-Methods'] = 'POST, OPTIONS, GET'
        response['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
        response['Access-Control-Allow-Credentials'] = 'true'
        return response
    
    try:
        identifier = (
            request.data.get('identifier', '').strip()
            or request.data.get('email', '').strip()
            or request.data.get('phone', '').strip()
        )
        password = request.data.get('password', '')

        logger.info(f"Login attempt for identifier: {identifier or 'N/A'}")

        if not identifier or not password:
            return Response(
                {'error': 'Email or phone and password are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = find_user_by_login(identifier)
        if not user:
            logger.warning(f"User not found: {identifier}")
            return Response(
                {'error': 'Invalid credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        logger.info(
            f"User found: {user.email}, is_active={user.is_active}, "
            f"is_admin={user.is_admin}, is_superuser={user.is_superuser}"
        )

        # Check if user is active
        if not user.is_active:
            logger.warning(f"Inactive user attempted login: {user.email}")
            return Response(
                {'error': 'Account is disabled'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # Verify password - try manual check first (more reliable)
        if not user.check_password(password):
            logger.warning(f"Invalid password for user: {user.email}")
            return Response(
                {'error': 'Invalid credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        logger.info(f"Password verified for: {user.email}")

        # Only employee accounts (admin, therapist, marketer) may use staff login.
        # NOTE: this replaces an old auto-promotion block that made any
        # password-holding user an admin.
        if not user.is_employee:
            logger.warning(f"Non-employee attempted staff login: {user.email}")
            return Response(
                {'error': 'This account does not have staff access'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Generate token
        token = generate_token(user)
        logger.info(f"Login successful for: {user.email}")
        
        response_data = {
            'token': token,
            'user': UserSerializer(user).data
        }
        
        response = Response(response_data)
        # Add CORS headers
        origin = request.headers.get('Origin')
        if origin:
            response['Access-Control-Allow-Origin'] = origin
            response['Access-Control-Allow-Credentials'] = 'true'
        
        return response
        
    except Exception as e:
        logger.error(f"Login error: {str(e)}", exc_info=True)
        return Response(
            {'error': 'An error occurred during login'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    """Get current authenticated user."""
    return Response(UserSerializer(request.user).data)


@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    """Register a new user (optional for customers)."""
    serializer = UserRegistrationSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    user = serializer.save()
    token = generate_token(user)
    return Response({
        'token': token,
        'user': UserSerializer(user).data
    }, status=status.HTTP_201_CREATED)


class UserListView(generics.ListAPIView):
    """List all users (admin only)."""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        if not (self.request.user.is_admin or self.request.user.is_superuser):
            return User.objects.none()
        return User.objects.all().order_by('-created_at')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_customers(request):
    """Get all customers with booking history for CRM.
    
    Combines:
    1. Registered users (manually added or who registered)
    2. ALL guest bookings (people who booked - even without email)
    
    Uses name+phone as unique identifier when no email is present.
    """
    if not can_access_crm(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)

    from apps.bookings.models import Booking
    from django.db.models import Count, Max, Q

    # Get all registered user emails and phones for deduplication
    # (exclude employee logins: therapists/marketers are not customers)
    registered_users_data = User.objects.filter(is_admin=False, is_superuser=False, role='').values(
        'id', 'email', 'first_name', 'last_name', 'phone', 'notes', 'is_potential_client', 'created_at'
    )
    registered_emails = set(u['email'] for u in registered_users_data if u['email'])
    registered_phones = set(str(u['phone']) for u in registered_users_data if u['phone'])
    
    customers = []
    seen_identifiers = set()  # Track seen customers to avoid duplicates
    
    # Add registered users
    for user_data in registered_users_data:
        # Count linked bookings
        linked_count = Booking.objects.filter(user_id=user_data['id']).count()
        # Count guest bookings with matching email (not linked to any user)
        guest_email_count = 0
        if user_data['email']:
            guest_email_count = Booking.objects.filter(
                guest_email=user_data['email'],
                user__isnull=True
            ).exclude(guest_email='').count()
        
        # Count guest bookings with matching phone (not linked to any user)
        guest_phone_count = 0
        if user_data['phone']:
            guest_phone_count = Booking.objects.filter(
                guest_phone=str(user_data['phone']),
                user__isnull=True
            ).exclude(guest_phone='').count()
        
        total_count = linked_count + guest_email_count + guest_phone_count
        
        # Get last booking date
        last_booking_dates = []
        last_linked = Booking.objects.filter(user_id=user_data['id']).aggregate(last=Max('date'))['last']
        if last_linked:
            last_booking_dates.append(last_linked)
        if user_data['email']:
            last_guest = Booking.objects.filter(
                guest_email=user_data['email'],
                user__isnull=True
            ).exclude(guest_email='').aggregate(last=Max('date'))['last']
            if last_guest:
                last_booking_dates.append(last_guest)
        
        last_booking = max(last_booking_dates) if last_booking_dates else None
        
        # Track this user's email and phone as seen
        if user_data['email']:
            seen_identifiers.add(f"email_{user_data['email']}")
        if user_data['phone']:
            seen_identifiers.add(f"phone_{user_data['phone']}")
        
        # Determine client status: if has bookings, they're a booking client (not potential)
        # But allow manual override via is_potential_client field
        is_potential = user_data.get('is_potential_client', True)
        if total_count > 0:
            # If they have bookings, default to booking client unless explicitly marked as potential
            is_potential = user_data.get('is_potential_client', False)
        
        customers.append({
            'id': f"user_{user_data['id']}",
            'type': 'registered',
            'email': user_data['email'] or '',
            'first_name': user_data['first_name'] or '',
            'last_name': user_data['last_name'] or '',
            'phone': str(user_data['phone']) if user_data['phone'] else '',
            'notes': user_data.get('notes', '') or '',
            'is_potential_client': is_potential,
            'booking_count': total_count,
            'last_booking': last_booking.isoformat() if last_booking else None,
            'created_at': user_data['created_at'].isoformat() if user_data['created_at'] else None,
        })
    
    # Get ALL guest bookings (including those without email)
    # Group by: email (if available), phone (if available), otherwise name
    all_guest_bookings = Booking.objects.filter(
        user__isnull=True
    ).exclude(
        guest_email__startswith='deleted_'
    ).exclude(
        guest_first_name='[Deleted]'
    )
    
    # Process guest bookings to group by unique identifier
    # Priority: email > phone > name
    guest_groups = {}
    phone_to_email = {}  # Map phones to emails for merging
    
    for booking in all_guest_bookings:
        email = booking.guest_email or ''
        phone = booking.guest_phone or ''
        first_name = booking.guest_first_name or ''
        last_name = booking.guest_last_name or ''
        
        # Skip if this email or phone matches a registered user
        if email and f"email_{email}" in seen_identifiers:
            continue
        if phone and f"phone_{phone}" in seen_identifiers:
            continue
        
        # Create unique identifier: prefer email, then phone, then name
        # This ensures same phone = same person, even if names differ slightly
        if email:
            identifier = f"email_{email}"
            # Remember this phone maps to this email
            if phone:
                phone_to_email[phone] = identifier
        elif phone:
            # Check if we've already seen this phone with an email
            if phone in phone_to_email:
                identifier = phone_to_email[phone]
            else:
                identifier = f"phone_{phone}"
        elif first_name:
            # Use name only if no email or phone
            identifier = f"name_{first_name}_{last_name}"
        else:
            # Skip bookings with no identifying info
            continue
        
        if identifier not in guest_groups:
            guest_groups[identifier] = {
                'email': email,
                'first_name': first_name,
                'last_name': last_name,
                'phone': phone,
                'booking_count': 0,
                'last_booking': None,
                'identifier': identifier,
            }
        
        # Update counts and dates
        guest_groups[identifier]['booking_count'] += 1
        if booking.date:
            if not guest_groups[identifier]['last_booking'] or booking.date > guest_groups[identifier]['last_booking']:
                guest_groups[identifier]['last_booking'] = booking.date
        
        # Update contact info if better data is available
        if not guest_groups[identifier]['email'] and email:
            guest_groups[identifier]['email'] = email
        if not guest_groups[identifier]['phone'] and phone:
            guest_groups[identifier]['phone'] = phone
        if not guest_groups[identifier]['first_name'] and first_name:
            guest_groups[identifier]['first_name'] = first_name
        if not guest_groups[identifier]['last_name'] and last_name:
            guest_groups[identifier]['last_name'] = last_name
    
    # Add guest customers
    for identifier, guest in guest_groups.items():
        # Create ID that can be used to find the customer later
        # Format: guest_e_{email} or guest_p_{phone} or guest_n_{name}_{phone}
        if guest['email']:
            guest_id = f"guest_e_{guest['email']}"
        elif guest['phone']:
            guest_id = f"guest_p_{guest['phone']}"
        else:
            # Use name-based ID
            guest_id = f"guest_n_{guest['first_name']}_{guest['last_name']}"
        
        # For guests: if they have bookings, they're booking clients (not potential)
        is_potential_guest = guest['booking_count'] == 0
        
        customers.append({
            'id': guest_id,
            'type': 'guest',
            'email': guest['email'],
            'first_name': guest['first_name'],
            'last_name': guest['last_name'],
            'phone': guest['phone'],
            'notes': '',  # Guest bookings don't have notes
            'is_potential_client': is_potential_guest,
            'booking_count': guest['booking_count'],
            'last_booking': guest['last_booking'].isoformat() if guest['last_booking'] else None,
            'created_at': None,
        })
    
    # Sort alphabetically by name (A to Z)
    customers.sort(key=lambda x: (f"{x['first_name']} {x['last_name']}".strip().lower() if (x['first_name'] or x['last_name']) else x.get('email', '').lower()))
    
    return Response({
        'customers': customers,
        'total': len(customers),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_customer(request):
    """Create a new customer (for CRM manual input). All fields are optional."""
    if not can_access_crm(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    
    first_name = request.data.get('first_name', '').strip()
    last_name = request.data.get('last_name', '').strip()
    email = request.data.get('email', '').strip()
    phone = request.data.get('phone', '').strip()
    notes = request.data.get('notes', '').strip()
    
    # All fields are optional, but we need at least one identifier
    # If no email or phone provided, generate a unique placeholder email
    if not email and not phone:
        import uuid
        email = f"crm_{uuid.uuid4().hex[:8]}@placeholder.local"
    
    # Check if user with email already exists (only if email is provided and not a placeholder)
    if email and not email.endswith('@placeholder.local') and User.objects.filter(email=email).exists():
        return Response({'error': 'A user with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Create user with no password (can't login, just for CRM)
    try:
        user = User.objects.create(
            email=email if email else f"guest_{phone}@placeholder.local",
            first_name=first_name if first_name else '',
            last_name=last_name if last_name else '',
            phone=phone if phone else None,
            notes=notes if notes else '',
            is_active=True,
            is_admin=False,
            is_superuser=False,
        )
        # Set unusable password since this is a CRM-only user
        user.set_unusable_password()
        user.save()
        
        return Response({
            'success': True,
            'customer': {
                'id': f"user_{user.id}",
                'type': 'registered',
                'email': user.email if not user.email.endswith('@placeholder.local') else '',
                'first_name': user.first_name,
                'last_name': user.last_name,
                'phone': str(user.phone) if user.phone else '',
                'notes': user.notes or '',
                'is_potential_client': user.is_potential_client,
                'booking_count': 0,
                'last_booking': None,
                'created_at': user.created_at.isoformat() if user.created_at else None,
            }
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        logger.error(f"Error creating customer: {str(e)}", exc_info=True)
        return Response({'error': f'Failed to create customer: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['PATCH', 'PUT'])
@permission_classes([IsAuthenticated])
def update_customer(request, customer_id):
    """Update an existing customer (supports both registered users and guests)."""
    if not can_access_crm(request.user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    
    from django.db.models import Count, Max
    from apps.bookings.models import Booking
    
    # Parse customer_id which is formatted as "user_123" or "guest_email@example.com"
    if customer_id.startswith('user_'):
        try:
            user_id = int(customer_id.replace('user_', ''))
            user = User.objects.get(id=user_id)
        except (ValueError, User.DoesNotExist):
            return Response({'error': 'Customer not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Update fields
        if 'first_name' in request.data:
            user.first_name = request.data['first_name'].strip()
        if 'last_name' in request.data:
            user.last_name = request.data['last_name'].strip()
        if 'phone' in request.data:
            user.phone = request.data['phone'].strip()
        if 'notes' in request.data:
            user.notes = request.data['notes'].strip()
        if 'is_potential_client' in request.data:
            user.is_potential_client = request.data['is_potential_client']
        # Email update is more sensitive - only if provided and different
        if 'email' in request.data and request.data['email'].strip() != user.email:
            new_email = request.data['email'].strip()
            if User.objects.filter(email=new_email).exclude(id=user.id).exists():
                return Response({'error': 'A user with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
            user.email = new_email
        
        user.save()
        
        booking_stats = Booking.objects.filter(user=user).aggregate(
            booking_count=Count('id'),
            last_booking=Max('date')
        )
        
        return Response({
            'success': True,
            'customer': {
                'id': f"user_{user.id}",
                'type': 'registered',
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'phone': str(user.phone) if user.phone else '',
                'notes': user.notes or '',
                'is_potential_client': user.is_potential_client,
                'booking_count': booking_stats['booking_count'] or 0,
                'last_booking': booking_stats['last_booking'].isoformat() if booking_stats['last_booking'] else None,
                'created_at': user.created_at.isoformat() if user.created_at else None,
            }
        })
    elif customer_id.startswith('guest_'):
        # Guest customer - find by email, phone, or name
        # Formats: guest_e_{email}, guest_p_{phone}, guest_n_{name}_{lastname}
        guest_part = customer_id[6:]  # Remove "guest_" prefix
        
        if guest_part.startswith('e_'):
            guest_email = guest_part[2:]
            guest_bookings = Booking.objects.filter(
                guest_email=guest_email,
                user__isnull=True
            )
        elif guest_part.startswith('p_'):
            guest_phone = guest_part[2:]
            guest_bookings = Booking.objects.filter(
                guest_phone=guest_phone,
                user__isnull=True
            )
        elif guest_part.startswith('n_'):
            name_parts = guest_part[2:].split('_', 1)
            old_first_name = name_parts[0] if name_parts else ''
            old_last_name = name_parts[1] if len(name_parts) > 1 else ''
            guest_bookings = Booking.objects.filter(
                guest_first_name=old_first_name,
                guest_last_name=old_last_name,
                user__isnull=True
            )
        else:
            # Legacy format: assume it's an email
            guest_email = guest_part
            guest_bookings = Booking.objects.filter(
                guest_email=guest_email,
                user__isnull=True
            )
        
        if not guest_bookings.exists():
            return Response({'error': 'Guest customer not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Get new data from request
        first_name = request.data.get('first_name', '').strip()
        last_name = request.data.get('last_name', '').strip()
        new_email = request.data.get('email', '').strip()
        phone = request.data.get('phone', '').strip()
        
        if not first_name:
            return Response({'error': 'First name is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # If email provided, check if it already exists as a user
        if new_email and User.objects.filter(email=new_email).exists():
            return Response({'error': 'A user with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Update all guest bookings with new info (don't convert to user unless email provided)
        update_fields = {
            'guest_first_name': first_name,
            'guest_last_name': last_name,
        }
        if new_email:
            update_fields['guest_email'] = new_email
        if phone:
            update_fields['guest_phone'] = phone
        
        updated_count = guest_bookings.update(**update_fields)
        
        # Create new ID based on updated info
        if new_email:
            new_guest_id = f"guest_e_{new_email}"
        elif phone:
            new_guest_id = f"guest_p_{phone}"
        else:
            new_guest_id = f"guest_n_{first_name}_{last_name}"
        
        return Response({
            'success': True,
            'bookings_updated': updated_count,
            'customer': {
                'id': new_guest_id,
                'type': 'guest',
                'email': new_email,
                'first_name': first_name,
                'last_name': last_name,
                'phone': phone,
                'booking_count': updated_count,
                'last_booking': None,
                'created_at': None,
            }
        })
    else:
        return Response({'error': 'Invalid customer ID format'}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_customer(request, customer_id):
    """Delete a customer (supports both registered users and guests)."""
    if not (request.user.is_admin or request.user.is_superuser):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    
    from apps.bookings.models import Booking
    
    # Parse customer_id
    if customer_id.startswith('user_'):
        try:
            user_id = int(customer_id.replace('user_', ''))
            user = User.objects.get(id=user_id)
        except (ValueError, User.DoesNotExist):
            return Response({'error': 'Customer not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Don't delete admin users
        if user.is_admin or user.is_superuser:
            return Response({'error': 'Cannot delete admin users'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Hard delete - remove the user
        user.delete()
        
        return Response({'success': True, 'message': 'Customer deleted successfully'})
    elif customer_id.startswith('guest_'):
        # Guest customer - find by email, phone, or name
        # Formats: guest_e_{email}, guest_p_{phone}, guest_n_{name}_{lastname}
        guest_part = customer_id[6:]  # Remove "guest_" prefix
        
        if guest_part.startswith('e_'):
            # Email-based lookup
            guest_email = guest_part[2:]
            guest_bookings = Booking.objects.filter(
                guest_email=guest_email,
                user__isnull=True
            )
        elif guest_part.startswith('p_'):
            # Phone-based lookup
            guest_phone = guest_part[2:]
            guest_bookings = Booking.objects.filter(
                guest_phone=guest_phone,
                user__isnull=True
            )
        elif guest_part.startswith('n_'):
            # Name-based lookup
            name_parts = guest_part[2:].split('_', 1)
            first_name = name_parts[0] if name_parts else ''
            last_name = name_parts[1] if len(name_parts) > 1 else ''
            guest_bookings = Booking.objects.filter(
                guest_first_name=first_name,
                guest_last_name=last_name,
                user__isnull=True
            )
        else:
            # Legacy format: assume it's an email
            guest_email = guest_part
            guest_bookings = Booking.objects.filter(
                guest_email=guest_email,
                user__isnull=True
            )
        
        if not guest_bookings.exists():
            return Response({'error': 'Guest customer not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Clear guest info from all bookings (but keep the bookings)
        updated_count = guest_bookings.update(
            guest_first_name='[Deleted]',
            guest_last_name='',
        )
        
        return Response({
            'success': True, 
            'message': f'Guest customer deleted successfully ({updated_count} bookings updated)'
        })
    else:
        return Response({'error': 'Invalid customer ID format'}, status=status.HTTP_400_BAD_REQUEST)
