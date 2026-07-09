"""URL patterns for client records."""
from django.urls import path
from . import views

app_name = 'records'

urlpatterns = [
    path('intake/submit/', views.submit_intake, name='submit_intake'),
    path('clients/search/', views.search_clients, name='search_clients'),
    path('clients/<int:client_id>/', views.client_record, name='client_record'),
    path('clients/<int:client_id>/soap/', views.create_soap_note, name='create_soap_note'),
    path('soap/<int:note_id>/', views.soap_note_detail, name='soap_note_detail'),
    path('by-booking/<str:reference>/', views.client_by_booking, name='client_by_booking'),
    path('intake/<int:intake_id>/pdf/', views.intake_pdf, name='intake_pdf'),
]
