"""URL routes for accounting API."""
from django.urls import path
from . import views

urlpatterns = [
    path('journal/', views.journal_list, name='journal_list'),
    path('journal/expense/', views.journal_create_expense, name='journal_create_expense'),
    path('journal/owner-draw/', views.journal_create_owner_draw, name='journal_create_owner_draw'),
    path('journal/<int:entry_id>/', views.journal_delete_entry, name='journal_delete_entry'),
    path('assets/', views.assets_list_create, name='assets_list_create'),
    path('liabilities/', views.liabilities_list_create, name='liabilities_list_create'),
    path('balance/', views.balance_sheet, name='balance_sheet'),
]
