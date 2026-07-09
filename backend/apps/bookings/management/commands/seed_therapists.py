"""Seed the default therapist and backfill existing bookings.

Run once after deploying multi-therapist support:

    python manage.py seed_therapists

Idempotent: re-running makes no further changes. Until this runs (i.e.
while the Therapist table is empty) the system stays in legacy
single-therapist mode and behaves exactly as before.
"""
from django.core.management.base import BaseCommand

from apps.bookings.models import Booking, Therapist


class Command(BaseCommand):
    help = "Create the default therapist and assign legacy bookings to them."

    def add_arguments(self, parser):
        parser.add_argument(
            '--name', default='Staff',
            help="Name for the default therapist (default: Staff)"
        )
        parser.add_argument(
            '--skip-backfill', action='store_true',
            help="Only create the therapist; leave existing bookings unassigned"
        )

    def handle(self, *args, **options):
        therapist, created = Therapist.objects.get_or_create(
            name=options['name'],
            defaults={
                'title': 'Massage Therapist',
                'display_order': 0,
                'is_active': True,
            }
        )
        if created:
            self.stdout.write(self.style.SUCCESS(f"Created therapist '{therapist.name}' (id={therapist.id})"))
        else:
            self.stdout.write(f"Therapist '{therapist.name}' already exists (id={therapist.id})")

        if options['skip_backfill']:
            return

        updated = Booking.objects.filter(therapist__isnull=True).update(therapist=therapist)
        self.stdout.write(self.style.SUCCESS(f"Assigned {updated} existing booking(s) to '{therapist.name}'"))
