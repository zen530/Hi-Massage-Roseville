"""URL patterns for booking management."""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register('services', views.ServiceViewSet, basename='service')
router.register('therapists', views.TherapistViewSet, basename='therapist')
router.register('admin/bookings', views.BookingViewSet, basename='admin-booking')
router.register('admin/blocked-slots', views.BlockedTimeSlotViewSet, basename='blocked-slot')
router.register('admin/therapists', views.AdminTherapistViewSet, basename='admin-therapist')

app_name = 'bookings'

urlpatterns = [
    path('', include(router.urls)),
    path('availability/', views.check_availability, name='check_availability'),
    path('next-available/', views.next_available, name='next_available'),
    path('book/', views.create_booking, name='create_booking'),
    path('preferences/<str:booking_reference>/', views.update_preferences, name='update_preferences'),
    path('admin/stats/', views.admin_dashboard_stats, name='admin_stats'),
    path('admin/create-booking/', views.admin_create_booking, name='admin_create_booking'),
    # Schedule views
    path('admin/schedule/day/', views.schedule_day_view, name='schedule_day'),
    path('admin/schedule/month/', views.schedule_month_view, name='schedule_month'),
    path('admin/schedule/year/', views.schedule_year_view, name='schedule_year'),
    # CRM
    path('admin/crm/send-email/', views.send_crm_campaign, name='send_crm_email'),
    # Bookkeeping
    path('admin/bookkeeping/', views.bookkeeping_summary, name='bookkeeping_summary'),
]

