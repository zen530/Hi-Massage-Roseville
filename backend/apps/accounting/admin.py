from django.contrib import admin
from .models import JournalEntry, Asset, Liability


@admin.register(JournalEntry)
class JournalEntryAdmin(admin.ModelAdmin):
    list_display = ['date', 'description', 'entry_type', 'amount', 'payment_method']
    list_filter = ['entry_type', 'date']
    search_fields = ['description']


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ['name', 'cost', 'purchase_date', 'is_active']


@admin.register(Liability)
class LiabilityAdmin(admin.ModelAdmin):
    list_display = ['name', 'lender', 'balance', 'date_incurred', 'is_active']
