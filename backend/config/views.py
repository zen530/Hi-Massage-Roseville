"""Views for user management."""
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.contrib.auth import authenticate
from django.views.decorators.csrf import csrf_exempt
from .models import User
from .serializers import (
    UserSerializer, 
    UserRegistrationSerializer, 
    AdminLoginSerializer
)
from .authentication import generate_token


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    """Admin login endpoint."""
    import logging
    import sys
    logger = logging.getLogger(__name__)
    
    # Print to stdout (captured by Gunicorn)
    print(f"[LOGIN] Request method: {request.method}", file=sys.stdout, flush=True)
    print(f"[LOGIN] Content-Type: {request.content_type}", file=sys.stdout, flush=True)
    print(f"[LOGIN] Request data (raw): {request.data}", file=sys.stdout, flush=True)
    
    logger.info(f"Login attempt - Data received: {request.data}")
    
    serializer = AdminLoginSerializer(data=request.data)
    if not serializer.is_valid():
        print(f"[LOGIN] Validation failed: {serializer.errors}", file=sys.stdout, flush=True)
        logger.warning(f"Login validation failed: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    email = serializer.validated_data['email']
    password = serializer.validated_data['password']
    
    print(f"[LOGIN] Email: {email}, Password length: {len(password)}, Password value: '{password}'", file=sys.stdout, flush=True)
    logger.info(f"Attempting authentication for email: {email}, password length: {len(password)}")
    
    user = authenticate(request, username=email, password=password)
    
    if user is None:
        print(f"[LOGIN] Authentication FAILED for email: {email}", file=sys.stdout, flush=True)
        logger.warning(f"Authentication failed for email: {email}")
        # Check if user exists
        try:
            db_user = User.objects.get(email=email)
            print(f"[LOGIN] User exists: {db_user.email}, active: {db_user.is_active}, admin: {db_user.is_admin}", file=sys.stdout, flush=True)
            logger.warning(f"User exists in DB: {db_user.email}, is_active: {db_user.is_active}, is_admin: {db_user.is_admin}")
            # Test password directly
            password_check = db_user.check_password(password)
            print(f"[LOGIN] Direct password check: {password_check}", file=sys.stdout, flush=True)
            logger.warning(f"Direct password check result: {password_check}")
        except User.DoesNotExist:
            print(f"[LOGIN] User does not exist in database", file=sys.stdout, flush=True)
            logger.warning(f"User with email {email} does not exist in database")
        
        return Response(
            {'error': 'Invalid credentials'}, 
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    print(f"[LOGIN] Authentication SUCCESS for: {user.email}", file=sys.stdout, flush=True)
    
    if not user.is_admin and not user.is_superuser:
        print(f"[LOGIN] User is not admin - returning 403", file=sys.stdout, flush=True)
        return Response(
            {'error': 'Admin access required'}, 
            status=status.HTTP_403_FORBIDDEN
        )
    
    print(f"[LOGIN] User is admin - generating token", file=sys.stdout, flush=True)
    token = generate_token(user)
    response_data = {
        'token': token,
        'user': UserSerializer(user).data
    }
    print(f"[LOGIN] Returning success response with token", file=sys.stdout, flush=True)
    return Response(response_data)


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
    """Get all customers with booking history for CRM."""
    if not (request.user.is_admin or request.user.is_superuser):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    
    from apps.bookings.models import Booking
    from django.db.models import Count, Max
    
    # Get registered users with bookings
    registered_users = User.objects.filter(
        is_admin=False, is_superuser=False
    ).annotate(
        booking_count=Count('bookings'),
        last_booking=Max('bookings__date')
    ).values(
        'id', 'email', 'first_name', 'last_name', 'phone', 
        'created_at', 'booking_count', 'last_booking'
    )
    
    # Get guest bookings (unique by email)
    guest_bookings = Booking.objects.exclude(
        guest_email=''
    ).filter(
        user__isnull=True
    ).values('guest_email', 'guest_first_name', 'guest_last_name', 'guest_phone').annotate(
        booking_count=Count('id'),
        last_booking=Max('date')
    )
    
    customers = []
    
    # Add registered users
    for user in registered_users:
        customers.append({
            'id': f"user_{user['id']}",
            'type': 'registered',
            'email': user['email'],
            'first_name': user['first_name'] or '',
            'last_name': user['last_name'] or '',
            'phone': str(user['phone']) if user['phone'] else '',
            'booking_count': user['booking_count'],
            'last_booking': user['last_booking'].isoformat() if user['last_booking'] else None,
            'created_at': user['created_at'].isoformat() if user['created_at'] else None,
        })
    
    # Add guest customers
    for guest in guest_bookings:
        customers.append({
            'id': f"guest_{guest['guest_email']}",
            'type': 'guest',
            'email': guest['guest_email'],
            'first_name': guest['guest_first_name'] or '',
            'last_name': guest['guest_last_name'] or '',
            'phone': guest['guest_phone'] or '',
            'booking_count': guest['booking_count'],
            'last_booking': guest['last_booking'].isoformat() if guest['last_booking'] else None,
            'created_at': None,
        })
    
    # Sort by booking count
    customers.sort(key=lambda x: x['booking_count'], reverse=True)
    
    return Response({
        'customers': customers,
        'total': len(customers),
    })

