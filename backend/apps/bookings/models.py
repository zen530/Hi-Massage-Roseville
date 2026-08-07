"""Models for the booking system."""
import uuid
from django.conf import settings
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


WEEKDAY_KEYS = [
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
]


def default_weekly_schedule():
    """Default: works every day during store hours."""
    hours = settings.BUSINESS_CONFIG['opening_hours']['Monday']
    day_hours = {'enabled': True, 'start': hours['open'], 'end': hours['close']}
    return {day: dict(day_hours) for day in WEEKDAY_KEYS}


class Therapist(models.Model):
    """A massage therapist who can take bookings.

    When this table is empty the system runs in legacy single-therapist
    mode and all availability checks behave as before.
    """

    name = models.CharField(max_length=100)
    title = models.CharField(max_length=100, blank=True, default='Massage Therapist')
    bio = models.TextField(blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    photo_url = models.URLField(blank=True)
    color = models.CharField(
        max_length=7, blank=True, default='#4A9B9B',
        help_text="Hex color used to identify this therapist on the schedule"
    )
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    weekly_schedule = models.JSONField(
        default=default_weekly_schedule,
        blank=True,
        help_text='Per-day working hours for online booking. Keys: monday–sunday, each {enabled, start, end}.',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.name


class TherapistUnavailability(models.Model):
    """Scheduled periods when a therapist cannot accept new bookings.

    Permanent removal from the public booking flow uses Therapist.is_active=False.
    """

    KIND_CHOICES = [
        ('date_range', 'Date Range'),
        ('daily_time', 'Daily Time Range'),
    ]

    therapist = models.ForeignKey(
        Therapist,
        on_delete=models.CASCADE,
        related_name='unavailabilities',
    )
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    start_date = models.DateField()
    end_date = models.DateField(
        null=True,
        blank=True,
        help_text='Inclusive end date. Leave blank for a single day.',
    )
    start_time = models.TimeField(
        null=True,
        blank=True,
        help_text='Required for daily time range blocks.',
    )
    end_time = models.TimeField(null=True, blank=True)
    reason = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ['-start_date', '-created_at']

    def __str__(self):
        end = self.end_date or self.start_date
        if self.kind == 'date_range':
            return f"{self.therapist.name}: {self.start_date} – {end} (days off)"
        return f"{self.therapist.name}: {self.start_date}–{end} {self.start_time}-{self.end_time}"


class Service(models.Model):
    """Massage service offerings."""
    
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=100, blank=True, default='')
    description = models.TextField(blank=True)
    duration = models.PositiveIntegerField(help_text="Duration in minutes")
    price = models.DecimalField(max_digits=8, decimal_places=2)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['sort_order', 'duration']
    
    def __str__(self):
        return f"{self.name} - {self.duration}min (${self.price})"


class BlockedTimeSlot(models.Model):
    """Time slots blocked by admin."""
    
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    reason = models.CharField(max_length=255, blank=True)
    is_full_day = models.BooleanField(default=False)
    therapist = models.ForeignKey(
        Therapist,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='blocked_slots',
        help_text="Blocked only for this therapist. Empty = blocked for all therapists."
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.SET_NULL, 
        null=True
    )
    
    class Meta:
        ordering = ['date', 'start_time']
    
    def __str__(self):
        if self.is_full_day:
            return f"Blocked: {self.date} (Full Day)"
        return f"Blocked: {self.date} {self.start_time}-{self.end_time}"


class Booking(models.Model):
    """Main booking/appointment model."""
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('no_show', 'No Show'),
    ]
    
    # Unique booking reference
    reference = models.CharField(max_length=20, unique=True, editable=False)
    
    # Customer info (can be guest or registered user)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='bookings'
    )
    guest_email = models.EmailField(blank=True)
    guest_phone = models.CharField(max_length=20, blank=True)
    guest_first_name = models.CharField(max_length=100, blank=True)
    guest_last_name = models.CharField(max_length=100, blank=True)
    
    # Booking details
    service = models.ForeignKey(Service, on_delete=models.PROTECT)
    therapist = models.ForeignKey(
        Therapist,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bookings',
        help_text="Empty on legacy bookings; treated as the default therapist."
    )
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    payment_amount = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True,
        help_text="Amount paid by the client for this booking"
    )
    PAYMENT_METHOD_CHOICES = [
        ('cash', 'Cash'),
        ('card', 'Card'),
        ('venmo', 'Venmo'),
        ('zelle', 'Zelle'),
    ]
    payment_method = models.CharField(
        max_length=20, blank=True, choices=PAYMENT_METHOD_CHOICES,
        help_text="How the client paid for this session"
    )
    notes = models.TextField(blank=True, help_text="Admin notes")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']  # Order by booking time, not appointment time
    
    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = f"ZM{uuid.uuid4().hex[:8].upper()}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        name = self.get_customer_name()
        return f"{self.reference}: {name} - {self.date} {self.start_time}"
    
    def get_customer_name(self):
        if self.user:
            return self.user.get_full_name()
        return f"{self.guest_first_name} {self.guest_last_name}".strip()
    
    def get_customer_email(self):
        if self.user:
            return self.user.email
        return self.guest_email
    
    def get_customer_phone(self):
        if self.user and self.user.phone:
            return str(self.user.phone)
        return self.guest_phone


class SessionPreference(models.Model):
    """Session preferences/questionnaire for each booking."""
    
    PRESSURE_CHOICES = [
        ('light', 'Light'),
        ('medium', 'Medium'),
        ('firm', 'Firm'),
        ('deep', 'Deep'),
    ]
    
    booking = models.OneToOneField(
        Booking, 
        on_delete=models.CASCADE, 
        related_name='preferences'
    )
    
    # Pressure preference
    pressure = models.CharField(max_length=20, choices=PRESSURE_CHOICES, default='medium')
    
    # Focus areas (body parts to focus on)
    focus_head = models.BooleanField(default=False)
    focus_neck = models.BooleanField(default=True)
    focus_shoulders = models.BooleanField(default=True)
    focus_back = models.BooleanField(default=True)
    focus_arms_hands = models.BooleanField(default=False)
    focus_legs = models.BooleanField(default=False)
    focus_feet = models.BooleanField(default=False)
    focus_gluteal = models.BooleanField(default=False)
    
    # Areas to avoid (consent)
    avoid_scalp = models.BooleanField(default=False)
    avoid_face = models.BooleanField(default=False)
    avoid_chest = models.BooleanField(default=True)
    avoid_abdomen = models.BooleanField(default=True)
    avoid_gluteal = models.BooleanField(default=True)
    avoid_feet = models.BooleanField(default=False)
    
    # Massage techniques
    technique_swedish = models.BooleanField(default=False)
    technique_deep_tissue = models.BooleanField(default=False)
    technique_relaxing = models.BooleanField(default=True)
    technique_acupressure = models.BooleanField(default=False)
    technique_reflexology = models.BooleanField(default=False)
    
    # Additional notes
    general_preferences = models.TextField(blank=True)
    health_conditions = models.TextField(blank=True, help_text="Any health conditions or concerns")
    session_notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Preferences for {self.booking.reference}"
    
    def get_focus_areas(self):
        """Return list of focus areas."""
        areas = []
        if self.focus_head: areas.append('Head')
        if self.focus_neck: areas.append('Neck')
        if self.focus_shoulders: areas.append('Shoulders')
        if self.focus_back: areas.append('Back')
        if self.focus_arms_hands: areas.append('Arms & Hands')
        if self.focus_legs: areas.append('Legs')
        if self.focus_feet: areas.append('Feet')
        if self.focus_gluteal: areas.append('Gluteal Region')
        return areas
    
    def get_avoid_areas(self):
        """Return list of areas to avoid."""
        areas = []
        if self.avoid_scalp: areas.append('Scalp')
        if self.avoid_face: areas.append('Face')
        if self.avoid_chest: areas.append('Chest/Pectoral')
        if self.avoid_abdomen: areas.append('Abdomen')
        if self.avoid_gluteal: areas.append('Gluteal Region')
        if self.avoid_feet: areas.append('Feet')
        return areas
    
    def get_techniques(self):
        """Return list of preferred techniques."""
        techniques = []
        if self.technique_swedish: techniques.append('Swedish')
        if self.technique_deep_tissue: techniques.append('Deep Tissue')
        if self.technique_relaxing: techniques.append('Relaxing')
        if self.technique_acupressure: techniques.append('Acupressure')
        if self.technique_reflexology: techniques.append('Reflexology')
        return techniques



