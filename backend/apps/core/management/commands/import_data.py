"""
Import data from JSON backup to database.
Usage: python manage.py import_data --input data_backup.json
"""
import json
from django.core.management.base import BaseCommand
from django.core.serializers import deserialize
from django.db import transaction
from apps.users.models import User
from apps.bookings.models import Service, Booking, BlockedTimeSlot, SessionPreference


class Command(BaseCommand):
    help = 'Import data from JSON backup file'

    def add_arguments(self, parser):
        parser.add_argument(
            '--input',
            default='data_backup.json',
            help='Input file path (default: data_backup.json)'
        )
        parser.add_argument(
            '--skip-existing',
            action='store_true',
            help='Skip records that already exist'
        )

    def handle(self, *args, **options):
        input_file = options['input']
        skip_existing = options['skip_existing']
        
        self.stdout.write(f'Importing data from {input_file}...\n')
        
        # Read JSON file
        with open(input_file, 'r') as f:
            data = json.load(f)
        
        with transaction.atomic():
            # Import in order to respect foreign key dependencies
            
            # 1. Import Users
            self.stdout.write('Importing Users...')
            for item in deserialize('json', json.dumps(data['users'])):
                if skip_existing and User.objects.filter(pk=item.object.pk).exists():
                    self.stdout.write(f'  Skipping existing user: {item.object.email}')
                    continue
                item.save()
                self.stdout.write(f'  Imported: {item.object.email}')
            
            # 2. Import Services
            self.stdout.write('Importing Services...')
            for item in deserialize('json', json.dumps(data['services'])):
                if skip_existing and Service.objects.filter(pk=item.object.pk).exists():
                    self.stdout.write(f'  Skipping existing service: {item.object.name}')
                    continue
                item.save()
                self.stdout.write(f'  Imported: {item.object.name}')
            
            # 3. Import Blocked Time Slots
            self.stdout.write('Importing Blocked Time Slots...')
            for item in deserialize('json', json.dumps(data['blocked_time_slots'])):
                if skip_existing and BlockedTimeSlot.objects.filter(pk=item.object.pk).exists():
                    self.stdout.write(f'  Skipping existing blocked slot')
                    continue
                item.save()
                self.stdout.write(f'  Imported blocked slot: {item.object.date}')
            
            # 4. Import Bookings
            self.stdout.write('Importing Bookings...')
            for item in deserialize('json', json.dumps(data['bookings'])):
                if skip_existing and Booking.objects.filter(pk=item.object.pk).exists():
                    self.stdout.write(f'  Skipping existing booking: {item.object.reference}')
                    continue
                item.save()
                self.stdout.write(f'  Imported: {item.object.reference}')
            
            # 5. Import Session Preferences
            self.stdout.write('Importing Session Preferences...')
            for item in deserialize('json', json.dumps(data['session_preferences'])):
                if skip_existing and SessionPreference.objects.filter(pk=item.object.pk).exists():
                    self.stdout.write(f'  Skipping existing preference')
                    continue
                item.save()
                self.stdout.write(f'  Imported preference for booking')
        
        self.stdout.write(self.style.SUCCESS('\nData import completed successfully!'))







