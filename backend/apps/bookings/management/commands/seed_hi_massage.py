"""Seed Hi Massage Roseville services, therapists, and staff accounts."""
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.bookings.models import Service, Therapist
from apps.users.auth_utils import normalize_phone_e164
from apps.users.models import User


SERVICES = [
    # (category, name, duration, price, sort_order, description)
    ('Swedish Massage', 'Swedish Massage', 30, '50.00', 10, 'Classic relaxation massage'),
    ('Swedish Massage', 'Swedish Massage', 60, '70.00', 11, 'Classic relaxation massage'),
    ('Swedish Massage', 'Swedish Massage', 90, '110.00', 12, 'Classic relaxation massage'),
    ('Deep Tissue', 'Deep Tissue', 30, '50.00', 20, 'Focused pressure for chronic tension'),
    ('Deep Tissue', 'Deep Tissue', 60, '80.00', 21, 'Focused pressure for chronic tension'),
    ('Deep Tissue', 'Deep Tissue', 90, '120.00', 22, 'Focused pressure for chronic tension'),
    ('Prenatal Massage', 'Prenatal Massage', 60, '90.00', 30, 'Gentle care for expecting mothers'),
    ('Prenatal Massage', 'Prenatal Massage', 90, '130.00', 31, 'Gentle care for expecting mothers'),
    ('Detox & Destress', 'Full Body Detox & Destress', 90, '120.00', 40, 'Full-body detox and stress relief'),
    ('Couple Massage', 'Couple Massage', 60, '130.00', 50, 'Price for 2 people'),
    ('Couple Massage', 'Couple Massage', 90, '190.00', 51, 'Price for 2 people'),
    ('Add On', 'Hot Stone', 15, '15.00', 60, 'Add-on enhancement'),
    ('Add On', 'CBD Oil', 15, '15.00', 61, 'Add-on enhancement'),
    ('Add On', 'Essential Oil', 15, '15.00', 62, 'Add-on enhancement'),
    ('Skin Care', 'Signature HydraFacial', 60, '80.00', 70, 'Hydrating facial treatment'),
    ('Skin Care', 'Chemical Peel with Extraction Cleaning Facial', 60, '80.00', 71, 'Deep cleanse and peel'),
    ('Skin Care', 'Deluxe HydraFacial with LED Treatment', 75, '100.00', 72, 'Premium HydraFacial with LED'),
    ('Skin Care', 'Anti-Aging Facial with LED Treatment', 75, '100.00', 73, 'Anti-aging facial with LED'),
]

THERAPISTS = [
    {'name': 'Tina', 'email': 'tina@himassagespa.com', 'phone': '4158664368', 'password': '1234', 'color': '#00539C'},
    {'name': 'Yumi', 'email': 'yumi@himassagespa.com', 'phone': '9165550103', 'password': '1234', 'color': '#EEA47F'},
]

STAFF = [
    {
        'email': 'nancy@himassagespa.com',
        'phone': '4086214284',
        'password': '12345678',
        'first_name': 'Nancy',
        'role': 'admin',
    },
    {
        'email': 'frontdesk@himassagespa.com',
        'phone': '9168793032',
        'password': '1234',
        'first_name': 'Front Desk',
        'role': 'marketer',
    },
]


class Command(BaseCommand):
    help = 'Seed Hi Massage services, therapists, and staff accounts'

    @transaction.atomic
    def handle(self, *args, **options):
        self._seed_services()
        self._seed_therapists()
        self._seed_staff()
        self._seed_sms()
        self.stdout.write(self.style.SUCCESS('Hi Massage seed complete.'))

    def _seed_services(self):
        Service.objects.filter(is_active=True).update(is_active=False)
        created = updated = 0
        for category, name, duration, price, sort_order, description in SERVICES:
            service, was_created = Service.objects.update_or_create(
                category=category,
                name=name,
                duration=duration,
                defaults={
                    'price': Decimal(price),
                    'sort_order': sort_order,
                    'description': description,
                    'is_active': True,
                },
            )
            if was_created:
                created += 1
            else:
                updated += 1
        self.stdout.write(f'  Services: {created} created, {updated} updated')

    def _seed_therapists(self):
        keep_names = {data['name'] for data in THERAPISTS}
        extra = Therapist.objects.exclude(name__in=keep_names)
        removed, _ = extra.delete()
        if removed:
            self.stdout.write(f'  Removed {removed} extra therapist record(s)')

        for data in THERAPISTS:
            therapist, _ = Therapist.objects.update_or_create(
                name=data['name'],
                defaults={
                    'color': data['color'],
                    'email': data['email'],
                    'phone': data.get('phone', ''),
                    'is_active': True,
                },
            )
            user, created = User.objects.get_or_create(
                email=data['email'],
                defaults={'first_name': data['name'], 'role': 'therapist'},
            )
            user.first_name = data['name']
            user.role = 'therapist'
            user.therapist = therapist
            user.is_active = True
            if data.get('phone'):
                user.phone = normalize_phone_e164(data['phone'])
            user.set_password(data['password'])
            user.save()
            action = 'created' if created else 'updated'
            self.stdout.write(f'  Therapist {data["name"]}: {action} ({data["email"]})')

    def _seed_staff(self):
        for data in STAFF:
            if data['role'] == 'admin':
                user, created = User.objects.get_or_create(
                    email=data['email'],
                    defaults={'first_name': data['first_name']},
                )
                user.first_name = data['first_name']
                user.is_staff = True
                user.is_admin = True
                user.is_superuser = True
                user.is_active = True
                user.role = ''
                if data.get('phone'):
                    user.phone = normalize_phone_e164(data['phone'])
                user.set_password(data['password'])
                user.save()
                action = 'created' if created else 'updated'
                self.stdout.write(f'  Admin Nancy: {action} ({data["email"]})')
            else:
                user, created = User.objects.get_or_create(
                    email=data['email'],
                    defaults={'first_name': data['first_name'], 'role': 'marketer'},
                )
                user.first_name = data['first_name']
                user.role = 'marketer'
                user.is_active = True
                if data.get('phone'):
                    user.phone = normalize_phone_e164(data['phone'])
                user.set_password(data['password'])
                user.save()
                action = 'created' if created else 'updated'
                self.stdout.write(f'  Front desk: {action} ({data["email"]})')

    def _seed_sms(self):
        from apps.sms.models import SmsSettings

        config, created = SmsSettings.objects.get_or_create(
            label='Primary',
            defaults={
                'sender_phone': '(916) 879-3032',
            },
        )
        if not config.sender_phone:
            config.sender_phone = '(916) 879-3032'
            config.save(update_fields=['sender_phone'])
        action = 'created' if created else 'updated'
        self.stdout.write(f'  SMS settings: {action} (sender {config.sender_phone})')
