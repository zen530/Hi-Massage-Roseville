"""URL patterns for SMS (TextBee) integration."""
from django.urls import path
from . import views

app_name = 'sms'

urlpatterns = [
    path('settings/', views.sms_settings, name='sms_settings'),
    path('status/', views.sms_status, name='sms_status'),
    path('test/', views.sms_test, name='sms_test'),
    path('campaign/', views.sms_campaign, name='sms_campaign'),
    path('campaign/<uuid:campaign_id>/', views.sms_campaign_status, name='sms_campaign_status'),
    path('logs/', views.sms_logs, name='sms_logs'),
    path('opt-outs/', views.sms_opt_outs, name='sms_opt_outs'),
]
