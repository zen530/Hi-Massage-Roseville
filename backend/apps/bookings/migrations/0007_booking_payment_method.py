from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('bookings', '0006_therapistunavailability'),
    ]

    operations = [
        migrations.AddField(
            model_name='booking',
            name='payment_method',
            field=models.CharField(
                blank=True,
                choices=[('cash', 'Cash'), ('card', 'Card'), ('venmo', 'Venmo'), ('zelle', 'Zelle')],
                help_text='How the client paid for this session',
                max_length=20,
            ),
        ),
    ]
