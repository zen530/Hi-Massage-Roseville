"""Serializers for user management."""
from rest_framework import serializers
from .models import User


class UserSerializer(serializers.ModelSerializer):
    """User serializer for API responses."""

    is_therapist = serializers.BooleanField(read_only=True)
    is_marketer = serializers.BooleanField(read_only=True)
    therapist_id = serializers.PrimaryKeyRelatedField(source='therapist', read_only=True)
    therapist_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'phone', 'first_name', 'last_name', 'is_active',
                  'is_admin', 'is_superuser', 'role', 'is_therapist', 'is_marketer',
                  'therapist_id', 'therapist_name', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_therapist_name(self, obj):
        return obj.therapist.name if obj.therapist_id and obj.therapist else None


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""

    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ['email', 'password', 'phone', 'first_name', 'last_name']

    def validate_phone(self, value):
        if not value:
            return value
        from .auth_utils import normalize_phone_e164
        phone_e164 = normalize_phone_e164(value)
        if not phone_e164:
            raise serializers.ValidationError('Invalid phone number')
        return phone_e164

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class AdminLoginSerializer(serializers.Serializer):
    """Serializer for staff login (email or phone + password)."""

    identifier = serializers.CharField(required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)
    phone = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField()


class GuestBookingSerializer(serializers.Serializer):
    """Serializer for guest booking (no account required)."""
    
    email = serializers.EmailField()
    phone = serializers.CharField(required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True)



