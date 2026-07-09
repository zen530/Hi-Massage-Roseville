# Migration to add payment_amount field to Booking model

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('bookings', '0003_alter_booking_options'),
    ]

    operations = [
        migrations.AddField(
            model_name='booking',
            name='payment_amount',
            field=models.DecimalField(
                blank=True, decimal_places=2, help_text='Amount paid by the client for this booking',
                max_digits=8, null=True
            ),
        ),
    ]

