"""Core URL patterns."""
from django.urls import path
from . import views

app_name = 'core'

urlpatterns = [
    path('business-info/', views.business_info, name='business_info'),
    path('health/', views.health_check, name='health_check'),
    path('translate/', views.translate, name='translate'),
]



