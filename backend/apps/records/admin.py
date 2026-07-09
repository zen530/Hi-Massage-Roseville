"""Admin configuration for client records."""
from django.contrib import admin
from .models import IntakeForm, SoapNote


@admin.register(IntakeForm)
class IntakeFormAdmin(admin.ModelAdmin):
    list_display = ['client', 'therapist', 'consent_agreed', 'signed_at', 'created_at']
    list_filter = ['consent_agreed', 'created_at', 'therapist']
    search_fields = ['client__email', 'client__first_name', 'client__last_name', 'signed_name']


@admin.register(SoapNote)
class SoapNoteAdmin(admin.ModelAdmin):
    list_display = ['client', 'therapist', 'created_by', 'created_at']
    list_filter = ['created_at', 'therapist']
    search_fields = ['client__email', 'client__first_name', 'client__last_name']
