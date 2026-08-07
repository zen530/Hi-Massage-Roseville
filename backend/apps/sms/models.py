"""SMS (TextBee) models.

The gateway account lives in the database, not in code/env — this app
will be cloned for other stores (SaaS), so each deployment configures
its own TextBee API key + device from the admin UI.
"""
import uuid

from django.conf import settings
from django.db import models


class SmsSettings(models.Model):
    """TextBee gateway configuration (single active row).

    Kept as a table (not a singleton) so a future SaaS layer can hold one
    row per store; get_active() returns the active row for this deployment.
    """

    label = models.CharField(
        max_length=100, default='Primary',
        help_text="Friendly name for this gateway account (e.g. store name)"
    )
    base_url = models.URLField(default='https://api.textbee.dev/api/v1')
    api_key = models.CharField(max_length=200, blank=True)
    device_id = models.CharField(
        max_length=100, blank=True,
        help_text="TextBee registered device ID"
    )
    sender_phone = models.CharField(
        max_length=20, blank=True, default='(916) 879-3032',
        help_text="In-house phone number shown for SMS (TextBee SIM / business line)"
    )
    default_country_code = models.CharField(max_length=5, default='+1')

    is_active = models.BooleanField(default=True)

    # Workflow toggles
    send_booking_sms = models.BooleanField(
        default=True, help_text="Text guests on new booking / confirmation / cancellation"
    )
    notify_therapist = models.BooleanField(
        default=True, help_text="Text the assigned therapist a copy of new bookings"
    )

    # Anti-spam controls for campaigns (protects the number from carrier bans)
    batch_size = models.PositiveIntegerField(
        default=10, help_text="Recipients per API call during campaigns"
    )
    batch_delay_seconds = models.PositiveIntegerField(
        default=8, help_text="Pause between campaign batches"
    )
    daily_campaign_limit = models.PositiveIntegerField(
        default=200, help_text="Max campaign messages per calendar day"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'SMS settings'
        verbose_name_plural = 'SMS settings'

    def __str__(self):
        return f"{self.label} ({self.sender_phone or 'no number'})"

    @property
    def is_configured(self):
        return bool(self.api_key and self.device_id)

    @classmethod
    def get_active(cls):
        return cls.objects.filter(is_active=True).order_by('-updated_at').first()


class SmsOptOut(models.Model):
    """Numbers that must never receive campaign texts (STOP requests)."""

    phone_digits = models.CharField(max_length=20, unique=True)
    reason = models.CharField(max_length=200, blank=True, default='Requested opt-out')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.phone_digits


class SmsCampaign(models.Model):
    """A group send. Runs in a background thread; progress via SmsLog."""

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('running', 'Running'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    message = models.TextField()
    total = models.PositiveIntegerField(default=0)
    sent = models.PositiveIntegerField(default=0)
    failed = models.PositiveIntegerField(default=0)
    skipped = models.PositiveIntegerField(default=0, help_text="Opted-out or invalid numbers")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    error = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Campaign {self.id} ({self.status})"


class SmsLog(models.Model):
    """Every outbound SMS attempt, for audit + rate limiting."""

    CATEGORY_CHOICES = [
        ('booking_inquiry', 'Booking Inquiry'),
        ('booking_confirmation', 'Booking Confirmation'),
        ('booking_cancellation', 'Booking Cancellation'),
        ('therapist_copy', 'Therapist Copy'),
        ('campaign', 'Campaign'),
        ('test', 'Test'),
    ]

    recipient = models.CharField(max_length=25)
    message = models.TextField()
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES)
    success = models.BooleanField(default=False)
    error = models.CharField(max_length=500, blank=True)
    campaign = models.ForeignKey(
        SmsCampaign, on_delete=models.SET_NULL, null=True, blank=True, related_name='logs'
    )
    booking_reference = models.CharField(max_length=20, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.category} -> {self.recipient} ({'ok' if self.success else 'fail'})"
