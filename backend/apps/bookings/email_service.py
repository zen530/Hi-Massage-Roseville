"""Email service for booking confirmations and CRM."""
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.conf import settings
import logging

logger = logging.getLogger(__name__)


def send_booking_confirmation(booking):
    """Send booking confirmation email to customer."""
    try:
        customer_email = booking.get_customer_email()
        customer_name = booking.get_customer_name()
        
        if not customer_email:
            logger.warning(f"No email for booking {booking.reference}")
            return False
        
        subject = f"Booking Confirmation - {booking.reference}"
        
        # Build email content
        context = {
            'booking': booking,
            'customer_name': customer_name,
            'service_name': booking.service.name,
            'service_duration': booking.service.duration,
            'service_price': booking.service.price,
            'date': booking.date.strftime('%A, %B %d, %Y'),
            'time': booking.start_time.strftime('%I:%M %p'),
            'address': settings.BUSINESS_CONFIG['address'],
            'phone': settings.BUSINESS_CONFIG['phone'],
            'reference': booking.reference,
        }
        
        # Plain text version
        text_content = f"""
Dear {customer_name},

Thank you for booking with {settings.BUSINESS_CONFIG['name']}!

BOOKING DETAILS
---------------
Reference: {booking.reference}
Service: {booking.service.name}{f'''
Therapist: {booking.therapist.name}''' if booking.therapist else ''}
Date: {context['date']}
Time: {context['time']}
Duration: {booking.service.duration} minutes
Price: ${booking.service.price}

LOCATION
--------
{settings.BUSINESS_CONFIG['name']}
{settings.BUSINESS_CONFIG['address']}

CONTACT
-------
Phone: {settings.BUSINESS_CONFIG['phone']}

IMPORTANT NOTES
---------------
- Please arrive 5-10 minutes early
- Wear comfortable clothing
- Stay hydrated before your session
- Let us know about any health conditions

To cancel or reschedule, please call us at least 24 hours in advance.

We look forward to seeing you!

Best regards,
{settings.BUSINESS_CONFIG['name']}
{settings.BUSINESS_CONFIG['city']}
"""

        # HTML version
        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f5f3f0;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #3d8a8a 0%, #5fb3a5 100%); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Booking Confirmed!</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Thank you for choosing {settings.BUSINESS_CONFIG['name']}</p>
        </div>
        
        <!-- Content -->
        <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">
            <p style="color: #1a3a4a; font-size: 16px; margin: 0 0 25px 0;">Dear {customer_name},</p>
            
            <p style="color: #4a5568; font-size: 15px; line-height: 1.6; margin: 0 0 25px 0;">
                Your massage appointment has been successfully booked. Here are your booking details:
            </p>
            
            <!-- Booking Details Card -->
            <div style="background: #f8f6f3; border-radius: 10px; padding: 25px; margin-bottom: 25px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #e8e4df;">
                    <span style="color: #718096; font-size: 14px;">Reference</span>
                    <span style="color: #1a3a4a; font-weight: 600; font-size: 14px;">{booking.reference}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #e8e4df;">
                    <span style="color: #718096; font-size: 14px;">Service</span>
                    <span style="color: #1a3a4a; font-weight: 600; font-size: 14px;">{booking.service.name}</span>
                </div>
                {f'''<div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #e8e4df;">
                    <span style="color: #718096; font-size: 14px;">Therapist</span>
                    <span style="color: #1a3a4a; font-weight: 600; font-size: 14px;">{booking.therapist.name}</span>
                </div>''' if booking.therapist else ''}
                <div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #e8e4df;">
                    <span style="color: #718096; font-size: 14px;">Date</span>
                    <span style="color: #1a3a4a; font-weight: 600; font-size: 14px;">{context['date']}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #e8e4df;">
                    <span style="color: #718096; font-size: 14px;">Time</span>
                    <span style="color: #1a3a4a; font-weight: 600; font-size: 14px;">{context['time']}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <span style="color: #718096; font-size: 14px;">Price</span>
                    <span style="color: #3d8a8a; font-weight: 700; font-size: 18px;">${booking.service.price}</span>
                </div>
            </div>
            
            <!-- Location -->
            <div style="margin-bottom: 25px;">
                <h3 style="color: #1a3a4a; font-size: 16px; margin: 0 0 10px 0;">📍 Location</h3>
                <p style="color: #4a5568; font-size: 14px; line-height: 1.6; margin: 0;">
                    {settings.BUSINESS_CONFIG['name']}<br>
                    {settings.BUSINESS_CONFIG['address']}<br>
                                    </p>
            </div>
            
            <!-- Important Notes -->
            <div style="background: #fff9e6; border-left: 4px solid #f6ad55; padding: 15px; margin-bottom: 25px; border-radius: 4px;">
                <h4 style="color: #744210; font-size: 14px; margin: 0 0 10px 0;">📋 Before Your Appointment</h4>
                <ul style="color: #744210; font-size: 13px; margin: 0; padding-left: 20px; line-height: 1.8;">
                    <li>Please arrive 5-10 minutes early</li>
                    <li>Wear comfortable clothing</li>
                    <li>Stay hydrated before your session</li>
                    <li>Let us know about any health conditions</li>
                </ul>
            </div>
            
            <!-- Contact -->
            <div style="text-align: center; padding-top: 20px; border-top: 1px solid #e8e4df;">
                <p style="color: #718096; font-size: 13px; margin: 0 0 10px 0;">Need to cancel or reschedule?</p>
                <p style="color: #1a3a4a; font-size: 15px; margin: 0;">
                    Call us at <a href="tel:{''.join(c for c in settings.BUSINESS_CONFIG['phone'] if c.isdigit())}" style="color: #3d8a8a; text-decoration: none; font-weight: 600;">{settings.BUSINESS_CONFIG['phone']}</a>
                </p>
            </div>
        </div>
        
        <!-- Footer -->
        <div style="text-align: center; padding: 30px 20px;">
            <p style="color: #718096; font-size: 12px; margin: 0 0 5px 0;">{settings.BUSINESS_CONFIG['name']}</p>
            <p style="color: #718096; font-size: 12px; margin: 0;">{settings.BUSINESS_CONFIG['city']}, CA</p>
        </div>
    </div>
</body>
</html>
"""

        # Send email
        email = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[customer_email],
        )
        email.attach_alternative(html_content, "text/html")
        email.send(fail_silently=False)
        
        logger.info(f"Confirmation email sent for booking {booking.reference} to {customer_email}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send confirmation email for {booking.reference}: {str(e)}")
        return False


def send_crm_email(recipients, subject, message, from_name=None):
    from_name = from_name or settings.BUSINESS_CONFIG['name']
    """Send CRM email to multiple recipients."""
    try:
        if not recipients:
            return {'success': False, 'error': 'No recipients provided'}
        
        text_content = message
        
        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f5f3f0;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #1a3a4a 0%, #2d5a6a 100%); padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 600;">{settings.BUSINESS_CONFIG['name']}</h1>
            <p style="color: rgba(255,255,255,0.8); margin: 5px 0 0 0; font-size: 14px;">{settings.BUSINESS_CONFIG['city']}</p>
        </div>
        
        <!-- Content -->
        <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">
            <div style="color: #4a5568; font-size: 15px; line-height: 1.8; white-space: pre-wrap;">{message}</div>
            
            <!-- CTA Button -->
            <div style="text-align: center; margin-top: 30px;">
                <a href="{settings.BUSINESS_CONFIG['booking_url']}" style="display: inline-block; background: linear-gradient(135deg, #3d8a8a 0%, #5fb3a5 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">Book Your Session</a>
            </div>
        </div>
        
        <!-- Footer -->
        <div style="text-align: center; padding: 30px 20px;">
            <p style="color: #718096; font-size: 12px; margin: 0 0 5px 0;">{settings.BUSINESS_CONFIG['address']}</p>
            <p style="color: #718096; font-size: 12px; margin: 0;">{settings.BUSINESS_CONFIG['phone']}</p>
        </div>
    </div>
</body>
</html>
"""

        sent_count = 0
        failed = []
        
        for recipient in recipients:
            try:
                email = EmailMultiAlternatives(
                    subject=subject,
                    body=text_content,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    to=[recipient],
                )
                email.attach_alternative(html_content, "text/html")
                email.send(fail_silently=False)
                sent_count += 1
            except Exception as e:
                failed.append({'email': recipient, 'error': str(e)})
        
        return {
            'success': True,
            'sent': sent_count,
            'failed': len(failed),
            'failures': failed
        }
        
    except Exception as e:
        logger.error(f"Failed to send CRM email: {str(e)}")
        return {'success': False, 'error': str(e)}


def send_confirmation_email(booking):
    """Send email when admin confirms a booking."""
    try:
        customer_email = booking.get_customer_email()
        customer_name = booking.get_customer_name()
        
        if not customer_email:
            logger.warning(f"No email for booking {booking.reference}")
            return False
        
        subject = f"Appointment Confirmed - {booking.reference}"
        
        date_str = booking.date.strftime('%A, %B %d, %Y')
        time_str = booking.start_time.strftime('%I:%M %p')
        
        text_content = f"""
Dear {customer_name},

Great news! Your appointment at {settings.BUSINESS_CONFIG['name']} has been CONFIRMED!

CONFIRMED APPOINTMENT
---------------------
Reference: {booking.reference}
Service: {booking.service.name}
Date: {date_str}
Time: {time_str}
Duration: {booking.service.duration} minutes
Price: ${booking.service.price}

LOCATION
--------
{settings.BUSINESS_CONFIG['name']}
{settings.BUSINESS_CONFIG['address']}

We look forward to seeing you!

Best regards,
{settings.BUSINESS_CONFIG['name']}
"""

        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
</head>
<body style="margin: 0; padding: 0; font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f5f3f0;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
            <div style="font-size: 48px; margin-bottom: 10px;">✓</div>
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Appointment Confirmed!</h1>
        </div>
        
        <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px;">
            <p style="color: #1a3a4a; font-size: 16px; margin: 0 0 25px 0;">Dear {customer_name},</p>
            
            <p style="color: #4a5568; font-size: 15px; line-height: 1.6;">Your appointment has been confirmed! Here are the details:</p>
            
            <div style="background: #f0fdf4; border-radius: 10px; padding: 25px; margin: 25px 0; border-left: 4px solid #22c55e;">
                <div style="margin-bottom: 15px;"><strong style="color: #166534;">Reference:</strong> <span style="color: #1a3a4a;">{booking.reference}</span></div>
                <div style="margin-bottom: 15px;"><strong style="color: #166534;">Service:</strong> <span style="color: #1a3a4a;">{booking.service.name}</span></div>
                <div style="margin-bottom: 15px;"><strong style="color: #166534;">Date:</strong> <span style="color: #1a3a4a;">{date_str}</span></div>
                <div style="margin-bottom: 15px;"><strong style="color: #166534;">Time:</strong> <span style="color: #1a3a4a;">{time_str}</span></div>
                <div><strong style="color: #166534;">Price:</strong> <span style="color: #1a3a4a; font-weight: bold;">${booking.service.price}</span></div>
            </div>
            
            <p style="color: #4a5568; font-size: 14px; line-height: 1.6;">
                📍 <strong>Location:</strong> {settings.BUSINESS_CONFIG['address']}<br>
                📞 <strong>Contact:</strong> {settings.BUSINESS_CONFIG['phone']}
            </p>
            
            <p style="color: #4a5568; font-size: 14px; margin-top: 25px;">Please arrive 5-10 minutes early. We look forward to seeing you!</p>
        </div>
    </div>
</body>
</html>
"""

        email = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[customer_email],
        )
        email.attach_alternative(html_content, "text/html")
        email.send(fail_silently=False)
        
        logger.info(f"Confirmation email sent for {booking.reference}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send confirmation email: {str(e)}")
        return False


def send_cancellation_email(booking):
    """Send email when booking is cancelled."""
    try:
        customer_email = booking.get_customer_email()
        customer_name = booking.get_customer_name()
        
        if not customer_email:
            logger.warning(f"No email for booking {booking.reference}")
            return False
        
        subject = f"Appointment Cancelled - {booking.reference}"
        
        date_str = booking.date.strftime('%A, %B %d, %Y')
        time_str = booking.start_time.strftime('%I:%M %p')
        
        text_content = f"""
Dear {customer_name},

Your appointment at {settings.BUSINESS_CONFIG['name']} has been cancelled.

CANCELLED APPOINTMENT
---------------------
Reference: {booking.reference}
Service: {booking.service.name}
Date: {date_str}
Time: {time_str}

If you'd like to reschedule, please visit our website or call us.

Website: {settings.BUSINESS_CONFIG['booking_url']}
Phone: {settings.BUSINESS_CONFIG['phone']}

We hope to see you again soon!

Best regards,
{settings.BUSINESS_CONFIG['name']}
"""

        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
</head>
<body style="margin: 0; padding: 0; font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f5f3f0;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Appointment Cancelled</h1>
        </div>
        
        <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px;">
            <p style="color: #1a3a4a; font-size: 16px; margin: 0 0 25px 0;">Dear {customer_name},</p>
            
            <p style="color: #4a5568; font-size: 15px; line-height: 1.6;">Your appointment has been cancelled.</p>
            
            <div style="background: #fef2f2; border-radius: 10px; padding: 25px; margin: 25px 0; border-left: 4px solid #ef4444;">
                <div style="margin-bottom: 15px;"><strong style="color: #991b1b;">Reference:</strong> <span style="color: #1a3a4a;">{booking.reference}</span></div>
                <div style="margin-bottom: 15px;"><strong style="color: #991b1b;">Service:</strong> <span style="color: #1a3a4a;">{booking.service.name}</span></div>
                <div style="margin-bottom: 15px;"><strong style="color: #991b1b;">Date:</strong> <span style="color: #1a3a4a;">{date_str}</span></div>
                <div><strong style="color: #991b1b;">Time:</strong> <span style="color: #1a3a4a;">{time_str}</span></div>
            </div>
            
            <p style="color: #4a5568; font-size: 14px; line-height: 1.6; margin-top: 25px;">
                Would you like to reschedule? Book a new appointment:
            </p>
            
            <div style="text-align: center; margin-top: 20px;">
                <a href="{settings.BUSINESS_CONFIG['booking_url']}" style="display: inline-block; background: linear-gradient(135deg, #3d8a8a 0%, #5fb3a5 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; font-weight: 600;">Book New Appointment</a>
            </div>
            
            <p style="color: #718096; font-size: 13px; margin-top: 30px; text-align: center;">
                Or call us at {settings.BUSINESS_CONFIG['phone']}
            </p>
        </div>
    </div>
</body>
</html>
"""

        email = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[customer_email],
        )
        email.attach_alternative(html_content, "text/html")
        email.send(fail_silently=False)
        
        logger.info(f"Cancellation email sent for {booking.reference}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send cancellation email: {str(e)}")
        return False

