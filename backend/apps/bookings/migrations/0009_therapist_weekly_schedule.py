from django.db import migrations, models
import apps.bookings.models


class Migration(migrations.Migration):

    dependencies = [
        ('bookings', '0008_service_category_sort_order'),
    ]

    operations = [
        migrations.AddField(
            model_name='therapist',
            name='weekly_schedule',
            field=models.JSONField(
                blank=True,
                default=apps.bookings.models.default_weekly_schedule,
                help_text='Per-day working hours for online booking. Keys: monday–sunday, each {enabled, start, end}.',
            ),
        ),
    ]
