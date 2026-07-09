"""Lightweight accounting models for a massage business."""
from django.conf import settings
from django.db import models


PAYMENT_METHOD_CHOICES = [
    ('cash', 'Cash'),
    ('card', 'Card'),
    ('venmo', 'Venmo'),
    ('zelle', 'Zelle'),
    ('bank', 'Bank'),
    ('credit_card', 'Credit Card'),
]

EXPENSE_CATEGORY_CHOICES = [
    ('rent', 'Rent'),
    ('utilities', 'Utilities'),
    ('laundry', 'Laundry'),
    ('massage_oil', 'Massage Oil'),
    ('furniture', 'Furniture'),
    ('advertising', 'Advertising'),
    ('payroll', 'Payroll'),
    ('insurance', 'Insurance'),
    ('repairs', 'Repairs'),
    ('office_supplies', 'Office Supplies'),
    ('miscellaneous', 'Miscellaneous'),
]

ENTRY_TYPE_CHOICES = [
    ('income', 'Income'),
    ('expense', 'Expense'),
    ('loan', 'Loan'),
    ('asset_purchase', 'Asset Purchase'),
    ('equity', 'Equity'),
]

# Entry types where money flows IN (positive signed amount)
INFLOW_TYPES = {'income', 'loan'}


class JournalEntry(models.Model):
    """Single line in the daily journal."""

    date = models.DateField()
    description = models.CharField(max_length=255)
    entry_type = models.CharField(max_length=20, choices=ENTRY_TYPE_CHOICES)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=30, blank=True, choices=EXPENSE_CATEGORY_CHOICES)
    payment_method = models.CharField(max_length=20, blank=True, choices=PAYMENT_METHOD_CHOICES)
    receipt = models.FileField(upload_to='accounting/receipts/', null=True, blank=True)
    booking = models.OneToOneField(
        'bookings.Booking',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='journal_entry',
    )
    asset = models.ForeignKey(
        'Asset',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='journal_entries',
    )
    liability = models.ForeignKey(
        'Liability',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='journal_entries',
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date', '-created_at']
        verbose_name_plural = 'journal entries'

    def __str__(self):
        return f"{self.date} {self.description} ({self.entry_type})"

    @property
    def signed_amount(self):
        """Positive for inflows, negative for outflows."""
        from decimal import Decimal
        amt = Decimal(str(self.amount))
        return amt if self.entry_type in INFLOW_TYPES else -amt

    @property
    def type_label(self):
        return dict(ENTRY_TYPE_CHOICES).get(self.entry_type, self.entry_type)


class Asset(models.Model):
    """Business asset (equipment, furniture, etc.)."""

    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    purchase_date = models.DateField()
    cost = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(max_length=20, blank=True, choices=PAYMENT_METHOD_CHOICES)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-purchase_date', '-created_at']

    def __str__(self):
        return f"{self.name} (${self.cost})"


class Liability(models.Model):
    """Business liability (loans, borrowed money)."""

    name = models.CharField(max_length=200)
    lender = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2, help_text='Original loan amount')
    balance = models.DecimalField(max_digits=12, decimal_places=2, help_text='Current balance owed')
    date_incurred = models.DateField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date_incurred', '-created_at']
        verbose_name_plural = 'liabilities'

    def __str__(self):
        return f"{self.name} — ${self.balance} owed"
