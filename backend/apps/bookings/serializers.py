"""Serializers for booking management."""
from rest_framework import serializers
from .models import Service, Booking, BlockedTimeSlot, SessionPreference, Therapist, TherapistUnavailability, WEEKDAY_KEYS
from apps.users.serializers import UserSerializer


class ServiceSerializer(serializers.ModelSerializer):
    """Service serializer."""

    class Meta:
        model = Service
        fields = ['id', 'name', 'category', 'description', 'duration', 'price', 'sort_order', 'is_active']


class TherapistSerializer(serializers.ModelSerializer):
    """Public therapist serializer."""

    class Meta:
        model = Therapist
        fields = ['id', 'name', 'title', 'bio', 'photo_url', 'color', 'is_active', 'display_order']
        read_only_fields = ['id']


class AdminTherapistSerializer(serializers.ModelSerializer):
    """Admin therapist serializer (includes contact info)."""
    unavailabilities = serializers.SerializerMethodField()

    class Meta:
        model = Therapist
        fields = [
            'id', 'name', 'title', 'bio', 'email', 'phone', 'photo_url',
            'color', 'is_active', 'display_order', 'weekly_schedule',
            'created_at', 'updated_at', 'unavailabilities',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'unavailabilities']

    def validate_weekly_schedule(self, value):
        if not value:
            return value
        if not isinstance(value, dict):
            raise serializers.ValidationError('weekly_schedule must be an object')
        for day in WEEKDAY_KEYS:
            if day not in value:
                continue
            day_cfg = value[day]
            if not isinstance(day_cfg, dict):
                raise serializers.ValidationError(f'{day} must be an object')
            if day_cfg.get('enabled'):
                for field in ('start', 'end'):
                    if field not in day_cfg:
                        raise serializers.ValidationError(f'{day}.{field} is required when enabled')
                start = day_cfg['start']
                end = day_cfg['end']
                if start >= end:
                    raise serializers.ValidationError(f'{day}: start must be before end')
        return value

    def get_unavailabilities(self, obj):
        rules = obj.unavailabilities.filter(is_active=True).order_by('-start_date')
        return TherapistUnavailabilitySerializer(rules, many=True).data


class TherapistUnavailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = TherapistUnavailability
        fields = [
            'id', 'kind', 'start_date', 'end_date', 'start_time', 'end_time',
            'reason', 'is_active', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class SessionPreferenceSerializer(serializers.ModelSerializer):
    """Session preference/questionnaire serializer."""
    
    focus_areas = serializers.SerializerMethodField()
    avoid_areas = serializers.SerializerMethodField()
    techniques = serializers.SerializerMethodField()
    
    class Meta:
        model = SessionPreference
        fields = [
            'id', 'pressure',
            'focus_head', 'focus_neck', 'focus_shoulders', 'focus_back',
            'focus_arms_hands', 'focus_legs', 'focus_feet', 'focus_gluteal',
            'avoid_scalp', 'avoid_face', 'avoid_chest', 'avoid_abdomen',
            'avoid_gluteal', 'avoid_feet',
            'technique_swedish', 'technique_deep_tissue', 'technique_relaxing',
            'technique_acupressure', 'technique_reflexology',
            'general_preferences', 'health_conditions', 'session_notes',
            'focus_areas', 'avoid_areas', 'techniques'
        ]
        read_only_fields = ['focus_areas', 'avoid_areas', 'techniques']
    
    def get_focus_areas(self, obj):
        return obj.get_focus_areas()
    
    def get_avoid_areas(self, obj):
        return obj.get_avoid_areas()
    
    def get_techniques(self, obj):
        return obj.get_techniques()


class BookingSerializer(serializers.ModelSerializer):
    """Booking serializer for API responses."""
    
    service = ServiceSerializer(read_only=True)
    service_id = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.all(),
        source='service',
        write_only=True
    )
    therapist = TherapistSerializer(read_only=True)
    therapist_id = serializers.PrimaryKeyRelatedField(
        queryset=Therapist.objects.all(),
        source='therapist',
        write_only=True,
        required=False,
        allow_null=True
    )
    preferences = SessionPreferenceSerializer(read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id', 'reference', 'service', 'service_id',
            'therapist', 'therapist_id',
            'date', 'start_time', 'end_time', 'status',
            'payment_amount', 'payment_method',
            'user', 'guest_email', 'guest_phone', 
            'guest_first_name', 'guest_last_name',
            'notes', 'preferences',
            'customer_name', 'customer_email', 'customer_phone',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'reference', 'created_at', 'updated_at']
    
    def get_customer_name(self, obj):
        return obj.get_customer_name()
    
    def get_customer_email(self, obj):
        return obj.get_customer_email()
    
    def get_customer_phone(self, obj):
        return obj.get_customer_phone()


class BookingCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating bookings."""
    
    service_id = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.filter(is_active=True),
        source='service'
    )
    therapist_id = serializers.PrimaryKeyRelatedField(
        queryset=Therapist.objects.filter(is_active=True),
        source='therapist',
        required=False,
        allow_null=True
    )
    preferences = SessionPreferenceSerializer(required=False)

    guest_phone = serializers.CharField(required=True)

    class Meta:
        model = Booking
        fields = [
            'service_id', 'therapist_id', 'date', 'start_time', 'end_time',
            'guest_email', 'guest_phone', 'guest_first_name', 'guest_last_name',
            'preferences'
        ]
    
    def create(self, validated_data):
        preferences_data = validated_data.pop('preferences', None)
        booking = Booking.objects.create(**validated_data)
        
        if preferences_data:
            SessionPreference.objects.create(booking=booking, **preferences_data)
        else:
            # Create default preferences
            SessionPreference.objects.create(booking=booking)
        
        return booking


class BlockedTimeSlotSerializer(serializers.ModelSerializer):
    """Blocked time slot serializer."""
    end_date = serializers.DateField(required=False, allow_null=True)
    is_date_range = serializers.BooleanField(required=False, default=False)
    start_time = serializers.TimeField(required=False, allow_null=True)
    end_time = serializers.TimeField(required=False, allow_null=True)
    therapist = TherapistSerializer(read_only=True)
    therapist_id = serializers.PrimaryKeyRelatedField(
        queryset=Therapist.objects.all(),
        source='therapist',
        write_only=True,
        required=False,
        allow_null=True
    )

    class Meta:
        model = BlockedTimeSlot
        fields = ['id', 'date', 'end_date', 'start_time', 'end_time', 'reason',
                  'is_full_day', 'is_date_range', 'therapist', 'therapist_id', 'created_at']
        read_only_fields = ['id', 'created_at']
    
    def validate(self, data):
        """Validate that times are provided when not full day."""
        is_full_day = data.get('is_full_day', False)
        if not is_full_day:
            if not data.get('start_time'):
                raise serializers.ValidationError({'start_time': 'Start time is required when not blocking full day.'})
            if not data.get('end_time'):
                raise serializers.ValidationError({'end_time': 'End time is required when not blocking full day.'})
        return data
    
    def create(self, validated_data):
        is_date_range = validated_data.pop('is_date_range', False)
        end_date = validated_data.pop('end_date', None)
        is_full_day = validated_data.get('is_full_day', False)
        
        # If full day, set default times if not provided
        if is_full_day:
            if 'start_time' not in validated_data:
                validated_data['start_time'] = '10:00'
            if 'end_time' not in validated_data:
                validated_data['end_time'] = '21:00'
        
        if is_date_range and end_date:
            # Create blocked slots for each day in the range
            from datetime import timedelta
            slots_created = []
            current_date = validated_data['date']
            while current_date <= end_date:
                slot = BlockedTimeSlot.objects.create(
                    date=current_date,
                    start_time=validated_data.get('start_time', '10:00'),
                    end_time=validated_data.get('end_time', '21:00'),
                    reason=validated_data.get('reason', ''),
                    is_full_day=True,
                    therapist=validated_data.get('therapist'),
                    created_by=validated_data.get('created_by')
                )
                slots_created.append(slot)
                current_date += timedelta(days=1)
            return slots_created[0] if slots_created else None
        else:
            # Ensure start_time and end_time are provided
            if 'start_time' not in validated_data:
                validated_data['start_time'] = '10:00'
            if 'end_time' not in validated_data:
                validated_data['end_time'] = '21:00'
            return BlockedTimeSlot.objects.create(**validated_data)


class AdminBookingCreateSerializer(serializers.ModelSerializer):
    """Serializer for admin to create bookings (for call-in customers)."""
    
    service_id = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.filter(is_active=True),
        source='service'
    )
    therapist_id = serializers.PrimaryKeyRelatedField(
        queryset=Therapist.objects.filter(is_active=True),
        source='therapist',
        required=False,
        allow_null=True
    )

    class Meta:
        model = Booking
        fields = [
            'service_id', 'therapist_id', 'date', 'start_time', 'end_time',
            'guest_email', 'guest_phone', 'guest_first_name', 'guest_last_name',
            'notes', 'status'
        ]

    def create(self, validated_data):
        from .services import get_default_therapist, is_slot_available
        from .therapist_availability import is_therapist_bookable_for_slot

        validated_data['status'] = validated_data.get('status', 'confirmed')
        if not validated_data.get('therapist'):
            validated_data['therapist'] = get_default_therapist()
        therapist = validated_data.get('therapist')
        if therapist and not is_therapist_bookable_for_slot(
            therapist, validated_data['date'], validated_data['start_time'], validated_data['end_time']
        ):
            raise serializers.ValidationError({'therapist_id': 'Therapist is not available for this time.'})
        if not is_slot_available(
            validated_data['date'], validated_data['start_time'], validated_data['end_time'],
            therapist=therapist,
        ):
            raise serializers.ValidationError({'start_time': 'The selected time slot is not available.'})
        booking = Booking.objects.create(**validated_data)
        SessionPreference.objects.create(booking=booking)
        return booking


class AvailabilitySerializer(serializers.Serializer):
    """Serializer for checking availability."""
    
    date = serializers.DateField()
    service_id = serializers.IntegerField()

