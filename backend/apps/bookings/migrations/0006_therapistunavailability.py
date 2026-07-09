from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('bookings', '0005_therapist_blockedtimeslot_therapist_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='TherapistUnavailability',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('date_range', 'Date Range'), ('daily_time', 'Daily Time Range')], max_length=20)),
                ('start_date', models.DateField()),
                ('end_date', models.DateField(blank=True, help_text='Inclusive end date. Leave blank for a single day.', null=True)),
                ('start_time', models.TimeField(blank=True, help_text='Required for daily time range blocks.', null=True)),
                ('end_time', models.TimeField(blank=True, null=True)),
                ('reason', models.CharField(blank=True, max_length=255)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('created_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to=settings.AUTH_USER_MODEL)),
                ('therapist', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='unavailabilities', to='bookings.therapist')),
            ],
            options={
                'ordering': ['-start_date', '-created_at'],
            },
        ),
    ]
