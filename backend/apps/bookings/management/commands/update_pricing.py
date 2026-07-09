"""Update service pricing to the new rates.

    python manage.py update_pricing

60 minute: $65 -> $70, 90 minute: $95 -> $100. Idempotent; existing
bookings keep their historical payment amounts.
"""
from decimal import Decimal

from django.core.management.base import BaseCommand

from apps.bookings.models import Service

NEW_PRICES = {60: Decimal('70.00'), 90: Decimal('100.00')}


class Command(BaseCommand):
    help = "Update service prices (60min $70, 90min $100)."

    def handle(self, *args, **options):
        for duration, price in NEW_PRICES.items():
            updated = Service.objects.filter(duration=duration).exclude(price=price).update(price=price)
            if updated:
                self.stdout.write(self.style.SUCCESS(f"{duration}min service price set to ${price} ({updated} row(s))"))
            else:
                self.stdout.write(f"{duration}min service already at ${price} (or not found)")
