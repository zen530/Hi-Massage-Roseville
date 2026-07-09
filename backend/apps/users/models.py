"""User models for the massage booking system."""
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from phonenumber_field.modelfields import PhoneNumberField


class UserManager(BaseUserManager):
    """Custom user manager."""
    
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_admin', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Custom user model for the massage booking system."""

    ROLE_CHOICES = [
        ('', 'Customer'),
        ('therapist', 'Therapist'),
        ('marketer', 'Frontdesk'),
    ]

    email = models.EmailField(unique=True, max_length=255)
    phone = PhoneNumberField(blank=True, null=True)
    first_name = models.CharField(max_length=100, blank=True)
    last_name = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True, null=True, help_text="Admin notes about the customer")
    is_potential_client = models.BooleanField(default=True, help_text="True if potential client (no bookings yet), False if booking client")

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_admin = models.BooleanField(default=False)
    role = models.CharField(
        max_length=20, choices=ROLE_CHOICES, blank=True, default='',
        help_text="Employee role. Blank = regular customer account."
    )
    therapist = models.OneToOneField(
        'bookings.Therapist',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='user_account',
        help_text="Therapist record this login belongs to (for therapist role)."
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    objects = UserManager()
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []
    
    class Meta:
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.email
    
    def get_full_name(self):
        return f"{self.first_name} {self.last_name}".strip() or self.email
    
    def get_short_name(self):
        return self.first_name or self.email.split('@')[0]

    @property
    def is_therapist(self):
        return self.role == 'therapist'

    @property
    def is_marketer(self):
        return self.role == 'marketer'

    @property
    def is_employee(self):
        """Any staff-level login: admin, therapist or marketer."""
        return self.is_admin or self.is_superuser or self.role in ('therapist', 'marketer')



