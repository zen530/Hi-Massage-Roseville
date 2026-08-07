"""Remove demo/test bookings, CRM users, and accounting data from production."""
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounting.models import Asset, JournalEntry, Liability
from apps.bookings.models import (
    BlockedTimeSlot,
    Booking,
    Therapist,
    TherapistUnavailability,
)
from apps.records.models import IntakeForm, SoapNote
from apps.sms.models import SmsCampaign, SmsLog, SmsOptOut
from apps.users.models import User

STAFF_EMAILS = {
    'nancy@himassagespa.com',
    'frontdesk@himassagespa.com',
    'tina@himassagespa.com',
    'yumi@himassagespa.com',
}
KEEP_THERAPIST_NAMES = {'Tina', 'Yumi'}


class Command(BaseCommand):
    help = 'Clear demo/test transactional data; keep Hi Massage staff, services, and SMS settings'

    def add_arguments(self, parser):
        parser.add_argument(
            '--confirm',
            action='store_true',
            help='Required to actually delete data',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not options['confirm']:
            self.stdout.write(self.style.WARNING('Dry run only. Pass --confirm to delete data.'))
            self._report()
            return

        counts = self._clear()
        self.stdout.write(self.style.SUCCESS('Test data cleared.'))
        for label, n in counts.items():
            self.stdout.write(f'  {label}: {n}')

    def _report(self):
        self.stdout.write('Would delete:')
        self.stdout.write(f'  Bookings: {Booking.objects.count()}')
        self.stdout.write(f'  Intake forms: {IntakeForm.objects.count()}')
        self.stdout.write(f'  SOAP notes: {SoapNote.objects.count()}')
        self.stdout.write(f'  Journal entries: {JournalEntry.objects.count()}')
        self.stdout.write(f'  Assets: {Asset.objects.count()}')
        self.stdout.write(f'  Liabilities: {Liability.objects.count()}')
        self.stdout.write(f'  SMS logs: {SmsLog.objects.count()}')
        self.stdout.write(f'  SMS campaigns: {SmsCampaign.objects.count()}')
        self.stdout.write(f'  Extra users: {User.objects.exclude(email__in=STAFF_EMAILS).count()}')
        self.stdout.write(
            f'  Extra therapists: {Therapist.objects.exclude(name__in=KEEP_THERAPIST_NAMES).count()}'
        )

    def _clear(self):
        counts = {}

        counts['sms_logs'], _ = SmsLog.objects.all().delete()
        counts['sms_campaigns'], _ = SmsCampaign.objects.all().delete()
        counts['sms_opt_outs'], _ = SmsOptOut.objects.all().delete()

        counts['intake_forms'], _ = IntakeForm.objects.all().delete()
        counts['soap_notes'], _ = SoapNote.objects.all().delete()

        counts['journal_entries'], _ = JournalEntry.objects.all().delete()
        counts['assets'], _ = Asset.objects.all().delete()
        counts['liabilities'], _ = Liability.objects.all().delete()

        counts['bookings'], _ = Booking.objects.all().delete()
        counts['blocked_slots'], _ = BlockedTimeSlot.objects.all().delete()
        counts['therapist_unavailability'], _ = TherapistUnavailability.objects.all().delete()

        extra_users = User.objects.exclude(email__in=STAFF_EMAILS)
        counts['extra_users'], _ = extra_users.delete()

        extra_therapists = Therapist.objects.exclude(name__in=KEEP_THERAPIST_NAMES)
        if extra_therapists.exists():
            self.stdout.write(
                f'  Removing extra therapists: {list(extra_therapists.values_list("name", flat=True))}'
            )
        counts['extra_therapists'], _ = extra_therapists.delete()

        return counts
