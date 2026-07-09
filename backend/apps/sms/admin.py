"""Admin configuration for SMS."""
from django.contrib import admin
from .models import SmsSettings, SmsLog, SmsOptOut, SmsCampaign


@admin.register(SmsSettings)
class SmsSettingsAdmin(admin.ModelAdmin):
    list_display = ['label', 'sender_phone', 'device_id', 'is_active', 'updated_at']


@admin.register(SmsCampaign)
class SmsCampaignAdmin(admin.ModelAdmin):
    list_display = ['id', 'status', 'total', 'sent', 'failed', 'skipped', 'created_at']
    list_filter = ['status']


@admin.register(SmsLog)
class SmsLogAdmin(admin.ModelAdmin):
    list_display = ['recipient', 'category', 'success', 'booking_reference', 'created_at']
    list_filter = ['category', 'success']
    search_fields = ['recipient', 'booking_reference']


@admin.register(SmsOptOut)
class SmsOptOutAdmin(admin.ModelAdmin):
    list_display = ['phone_digits', 'reason', 'created_at']
    search_fields = ['phone_digits']
