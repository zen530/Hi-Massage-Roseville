"""Management command to reset admin user password."""
from django.core.management.base import BaseCommand
from apps.users.models import User


class Command(BaseCommand):
    help = 'Reset or create admin user password'

    def add_arguments(self, parser):
        parser.add_argument(
            '--email',
            type=str,
            default='info@himassageroseville.com',
            help='Admin email address'
        )
        parser.add_argument(
            '--password',
            type=str,
            required=True,
            help='New password for admin user'
        )

    def handle(self, *args, **options):
        email = options['email']
        password = options['password']
        
        try:
            user = User.objects.get(email=email)
            self.stdout.write(f'Found user: {email}')
            
            # Update password
            user.set_password(password)
            user.is_staff = True
            user.is_admin = True
            user.is_superuser = True
            user.is_active = True
            user.save()
            
            self.stdout.write(
                self.style.SUCCESS(
                    f'✅ Successfully updated password for {email}'
                )
            )
            self.stdout.write(f'   - is_active: {user.is_active}')
            self.stdout.write(f'   - is_staff: {user.is_staff}')
            self.stdout.write(f'   - is_admin: {user.is_admin}')
            self.stdout.write(f'   - is_superuser: {user.is_superuser}')
            
        except User.DoesNotExist:
            # Create new admin user
            user = User.objects.create_superuser(
                email=email,
                password=password,
                is_staff=True,
                is_admin=True,
                is_superuser=True
            )
            self.stdout.write(
                self.style.SUCCESS(
                    f'✅ Successfully created admin user: {email}'
                )
            )









