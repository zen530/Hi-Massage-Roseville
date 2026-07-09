"""
Export all data from database to JSON for migration.
Usage: python manage.py export_data --output data_backup.json
"""
import json
from django.core.management.base import BaseCommand
from django.core.serializers import serialize
from apps.users.models import User
from apps.bookings.models import Service, Booking, BlockedTimeSlot, SessionPreference


class Command(BaseCommand):
    help = 'Export all data to JSON file for database migration'

    def add_arguments(self, parser):
        parser.add_argument(
            '--output',
            default='data_backup.json',
            help='Output file path (default: data_backup.json)'
        )

    def handle(self, *args, **options):
        output_file = options['output']
        
        self.stdout.write('Exporting data from database...\n')
        
        # Export all models in order (respect foreign key dependencies)
        data = {
            'users': json.loads(serialize('json', User.objects.all())),
            'services': json.loads(serialize('json', Service.objects.all())),
            'blocked_time_slots': json.loads(serialize('json', BlockedTimeSlot.objects.all())),
            'bookings': json.loads(serialize('json', Booking.objects.all())),
            'session_preferences': json.loads(serialize('json', SessionPreference.objects.all())),
        }
        
        # Print summary
        self.stdout.write(f'  Users: {len(data["users"])}')
        self.stdout.write(f'  Services: {len(data["services"])}')
        self.stdout.write(f'  Blocked Time Slots: {len(data["blocked_time_slots"])}')
        self.stdout.write(f'  Bookings: {len(data["bookings"])}')
        self.stdout.write(f'  Session Preferences: {len(data["session_preferences"])}')
        
        # Write to file
        with open(output_file, 'w') as f:
            json.dump(data, f, indent=2, default=str)
        
        self.stdout.write(self.style.SUCCESS(f'\nData exported to {output_file}'))







