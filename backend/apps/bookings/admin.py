"""Admin configuration for bookings."""
from django.contrib import admin
from .models import Service, Booking, BlockedTimeSlot, SessionPreference, Therapist


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ['name', 'duration', 'price', 'is_active']
    list_filter = ['is_active']
    search_fields = ['name']


@admin.register(Therapist)
class TherapistAdmin(admin.ModelAdmin):
    list_display = ['name', 'title', 'is_active', 'display_order']
    list_filter = ['is_active']
    search_fields = ['name', 'email']
    list_editable = ['display_order', 'is_active']


class SessionPreferenceInline(admin.TabularInline):
    model = SessionPreference
    extra = 0


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ['reference', 'get_customer_name', 'service', 'therapist', 'date', 'start_time', 'status']
    list_filter = ['status', 'date', 'service', 'therapist']
    search_fields = ['reference', 'guest_email', 'guest_first_name', 'guest_last_name']
    date_hierarchy = 'date'
    inlines = [SessionPreferenceInline]
    
    def get_customer_name(self, obj):
        return obj.get_customer_name()
    get_customer_name.short_description = 'Customer'


@admin.register(BlockedTimeSlot)
class BlockedTimeSlotAdmin(admin.ModelAdmin):
    list_display = ['date', 'start_time', 'end_time', 'is_full_day', 'reason']
    list_filter = ['is_full_day', 'date']
    date_hierarchy = 'date'


@admin.register(SessionPreference)
class SessionPreferenceAdmin(admin.ModelAdmin):
    list_display = ['booking', 'pressure', 'created_at']
    list_filter = ['pressure']



