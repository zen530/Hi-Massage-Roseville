"""Client record models: in-store intake forms and SOAP notes.

Every record ties back to a client (users.User). Guests who fill an
intake on the in-store iPad are matched to an existing CRM user by
phone/email, or a CRM-only user record is created automatically —
mirroring how the CRM handles manually-added customers.
"""
from django.conf import settings
from django.db import models


class IntakeForm(models.Model):
    """Digital intake / consultation form filled by the client in store."""

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='intake_forms'
    )
    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='intake_forms'
    )
    therapist = models.ForeignKey(
        'bookings.Therapist',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='intake_forms'
    )

    # Structured answers from the visual (picture-select) intake UI.
    # Keys include: visit_reasons, pain_areas, pain_level, pressure,
    # conditions, medications, allergies, focus_areas, avoid_areas,
    # goals, pregnancy, recent_injury, notes, etc.
    data = models.JSONField(default=dict, blank=True)

    # Consent + digital signature (PNG data URL drawn with a finger)
    consent_agreed = models.BooleanField(default=False)
    signature = models.TextField(blank=True, help_text="Signature image as PNG data URL")
    signed_name = models.CharField(max_length=200, blank=True)
    signed_at = models.DateTimeField(null=True, blank=True)

    pdf_file = models.FileField(upload_to='records/intakes/', null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Intake for {self.client.get_full_name()} on {self.created_at:%Y-%m-%d}"


class SoapNote(models.Model):
    """SOAP note written by the therapist after a session."""

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='soap_notes'
    )
    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='soap_notes'
    )
    therapist = models.ForeignKey(
        'bookings.Therapist',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='soap_notes'
    )

    subjective = models.TextField(blank=True)
    objective = models.TextField(blank=True)
    assessment = models.TextField(blank=True)
    plan = models.TextField(blank=True)

    # Structured selections from the visual UI: body areas worked,
    # techniques used, pressure applied, client response, etc.
    data = models.JSONField(default=dict, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='authored_soap_notes'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"SOAP note for {self.client.get_full_name()} on {self.created_at:%Y-%m-%d}"
