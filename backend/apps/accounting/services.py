"""Accounting business logic — journal entry creation."""
from decimal import Decimal

from .models import JournalEntry, Asset, Liability, INFLOW_TYPES


def _category_label(category):
    from .models import EXPENSE_CATEGORY_CHOICES
    return dict(EXPENSE_CATEGORY_CHOICES).get(category, category)


def record_booking_income(booking, user=None):
    """Create or update a journal income entry when a booking is completed."""
    if not booking.payment_amount:
        return None

    description = f"Massage Income — {booking.get_customer_name()}"
    if booking.service:
        description = f"Massage Income — {booking.service.name} ({booking.get_customer_name()})"

    defaults = {
        'date': booking.date,
        'description': description,
        'entry_type': 'income',
        'amount': booking.payment_amount,
        'payment_method': booking.payment_method or '',
        'created_by': user,
    }

    entry, created = JournalEntry.objects.update_or_create(
        booking=booking,
        defaults=defaults,
    )
    return entry


def create_expense(*, date, category, description, amount, payment_method, receipt=None, user=None):
    """Manual expense entry."""
    label = _category_label(category)
    desc = description.strip() or label
    return JournalEntry.objects.create(
        date=date,
        description=desc,
        entry_type='expense',
        amount=Decimal(str(amount)),
        category=category,
        payment_method=payment_method,
        receipt=receipt,
        created_by=user,
    )


def create_owner_draw(*, date, amount, payment_method='', description='Owner Draw', user=None):
    """Owner equity withdrawal."""
    return JournalEntry.objects.create(
        date=date,
        description=description,
        entry_type='equity',
        amount=Decimal(str(amount)),
        payment_method=payment_method,
        created_by=user,
    )


def create_asset(*, name, description, purchase_date, cost, payment_method, user=None):
    """Record a new asset and its purchase journal entry."""
    asset = Asset.objects.create(
        name=name,
        description=description,
        purchase_date=purchase_date,
        cost=Decimal(str(cost)),
        payment_method=payment_method,
    )
    entry = JournalEntry.objects.create(
        date=purchase_date,
        description=f"{name} — Asset Purchase",
        entry_type='asset_purchase',
        amount=Decimal(str(cost)),
        payment_method=payment_method,
        asset=asset,
        created_by=user,
    )
    return asset, entry


def create_liability(*, name, lender, description, amount, date_incurred, user=None):
    """Record a new liability and loan journal entry."""
    amt = Decimal(str(amount))
    liability = Liability.objects.create(
        name=name,
        lender=lender,
        description=description,
        amount=amt,
        balance=amt,
        date_incurred=date_incurred,
    )
    desc = f"{name} — Loan"
    if lender:
        desc = f"Loan from {lender}"
    entry = JournalEntry.objects.create(
        date=date_incurred,
        description=desc,
        entry_type='loan',
        amount=amt,
        liability=liability,
        created_by=user,
    )
    return liability, entry


def backfill_booking_income(user=None):
    """Create journal entries for completed bookings that lack one."""
    from apps.bookings.models import Booking

    created = 0
    bookings = Booking.objects.filter(
        status='completed',
        payment_amount__isnull=False,
        journal_entry__isnull=True,
    ).select_related('service')
    for booking in bookings:
        record_booking_income(booking, user=user)
        created += 1
    return created


def journal_summary(entries):
    """Compute totals from a queryset of journal entries."""
    total_income = Decimal('0')
    total_expenses = Decimal('0')
    total_loans = Decimal('0')
    total_asset_purchases = Decimal('0')
    total_equity = Decimal('0')

    for e in entries:
        if e.entry_type == 'income':
            total_income += e.amount
        elif e.entry_type == 'expense':
            total_expenses += e.amount
        elif e.entry_type == 'loan':
            total_loans += e.amount
        elif e.entry_type == 'asset_purchase':
            total_asset_purchases += e.amount
        elif e.entry_type == 'equity':
            total_equity += e.amount

    net_cash_flow = total_income + total_loans - total_expenses - total_asset_purchases - total_equity
    return {
        'total_income': float(total_income),
        'total_expenses': float(total_expenses),
        'total_loans': float(total_loans),
        'total_asset_purchases': float(total_asset_purchases),
        'total_equity_draws': float(total_equity),
        'net_cash_flow': float(net_cash_flow),
    }
