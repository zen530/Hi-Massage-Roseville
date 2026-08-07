"""
Django settings for Hi Massage Roseville booking system.
Simple, stable configuration for a booking website.
"""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env file from backend directory
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.getenv('SECRET_KEY', 'django-insecure-hi-massage-dev-key-change-in-production')

DEBUG = os.getenv('DEBUG', 'True').lower() == 'true'

ALLOWED_HOSTS = os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1,himassagespa.com,www.himassagespa.com,himassageroseville.com,www.himassageroseville.com').split(',')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third party
    'rest_framework',
    'corsheaders',
    'phonenumber_field',
    # Local apps
    'apps.core',
    'apps.bookings',
    'apps.users',
    'apps.records',
    'apps.accounting',
    'apps.sms',
]

# Simple middleware - NO CSRF for API-only backend with JWT auth
MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    # CSRF removed - using JWT authentication for API
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database Configuration
# Use MySQL if DB_ENGINE is set to 'mysql', otherwise use SQLite for local development
DB_ENGINE = os.getenv('DB_ENGINE', 'sqlite')

if DB_ENGINE == 'mysql':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': os.getenv('DB_NAME', 'hi_massage'),
            'USER': os.getenv('DB_USER', 'hi_massage_user'),
            'PASSWORD': os.getenv('DB_PASSWORD', ''),
            'HOST': os.getenv('DB_HOST', 'localhost'),
            'PORT': os.getenv('DB_PORT', '3306'),
            'OPTIONS': {
                'charset': 'utf8mb4',
                'init_command': "SET sql_mode='STRICT_TRANS_TABLES'",
            },
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Custom user model
AUTH_USER_MODEL = 'users.User'

# Authentication backends - ensure custom user model works correctly
AUTHENTICATION_BACKENDS = [
    'django.contrib.auth.backends.ModelBackend',  # Default backend for custom user models
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'America/Los_Angeles'
USE_I18N = True
USE_TZ = True

# Static files
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static']

# Media files
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Logging configuration
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'INFO',
    },
    'loggers': {
        'apps.users': {
            'handlers': ['console'],
            'level': 'DEBUG',
            'propagate': False,
        },
    },
}

# Security settings - ensure API is accessible
SECURE_SSL_REDIRECT = False  # Let nginx handle SSL
SESSION_COOKIE_SECURE = False  # Set to True in production with HTTPS
CSRF_COOKIE_SECURE = False  # Set to True in production with HTTPS

# CORS settings - Allow frontend to access API
CORS_ALLOWED_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://himassageroseville.com',
    'https://www.himassageroseville.com',
]
# New stores: add their domain via CORS_EXTRA_ORIGINS=https://newstore.com,https://www.newstore.com
CORS_ALLOWED_ORIGINS += [o.strip() for o in os.getenv('CORS_EXTRA_ORIGINS', '').split(',') if o.strip()]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_METHODS = [
    'DELETE',
    'GET',
    'OPTIONS',
    'PATCH',
    'POST',
    'PUT',
]
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]
CORS_EXPOSE_HEADERS = [
    'content-type',
    'authorization',
]
CORS_PREFLIGHT_MAX_AGE = 86400

# REST Framework - Simple JWT-based authentication
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'apps.users.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.AllowAny',  # Default to AllowAny, override per view
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    # Ensure authentication doesn't block requests without tokens
    'UNAUTHENTICATED_USER': None,
    'UNAUTHENTICATED_TOKEN': None,
}

# Business configuration
# ---------------------------------------------------------------------------
# STORE CONFIGURATION (SaaS template)
# Every value can be overridden per store via environment variables in .env —
# see backend/.env.example. Defaults below are Hi Massage Roseville.
# Frontend branding lives in frontend/src/config/store.js.
# ---------------------------------------------------------------------------
_default_open = os.getenv('STORE_OPEN_TIME', '10:00')
_default_close = os.getenv('STORE_CLOSE_TIME', '21:00')

BUSINESS_CONFIG = {
    'name': os.getenv('STORE_NAME', 'Hi Massage'),
    'tagline': os.getenv('STORE_TAGLINE', 'Swedish & Deep Tissue Massage in Roseville'),
    'city': os.getenv('STORE_CITY', 'Roseville'),
    'address': os.getenv('STORE_ADDRESS', '1611 Lead Hill Blvd #100, Roseville, CA 95661'),
    'address_note': os.getenv('STORE_ADDRESS_NOTE', ''),
    'phone': os.getenv('STORE_PHONE', '(916) 879-3032'),
    'email': os.getenv('STORE_EMAIL', 'himassageroseville@gmail.com'),
    'site_url': os.getenv('STORE_SITE_URL', 'https://himassagespa.com'),
    'booking_url': os.getenv('STORE_BOOKING_URL', 'https://himassagespa.com/booking'),
    'opening_hours': {
        day: {'open': _default_open, 'close': _default_close}
        for day in ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    },
    'services': [
        {'category': 'Swedish Massage', 'name': 'Swedish Massage', 'duration': 30, 'price': 50},
        {'category': 'Swedish Massage', 'name': 'Swedish Massage', 'duration': 60, 'price': 70},
        {'category': 'Swedish Massage', 'name': 'Swedish Massage', 'duration': 90, 'price': 110},
        {'category': 'Deep Tissue', 'name': 'Deep Tissue', 'duration': 30, 'price': 50},
        {'category': 'Deep Tissue', 'name': 'Deep Tissue', 'duration': 60, 'price': 80},
        {'category': 'Deep Tissue', 'name': 'Deep Tissue', 'duration': 90, 'price': 120},
        {'category': 'Prenatal Massage', 'name': 'Prenatal Massage', 'duration': 60, 'price': 90},
        {'category': 'Prenatal Massage', 'name': 'Prenatal Massage', 'duration': 90, 'price': 130},
        {'category': 'Detox & Destress', 'name': 'Full Body Detox & Destress', 'duration': 90, 'price': 120},
        {'category': 'Couple Massage', 'name': 'Couple Massage', 'duration': 60, 'price': 130},
        {'category': 'Couple Massage', 'name': 'Couple Massage', 'duration': 90, 'price': 190},
        {'category': 'Add On', 'name': 'Hot Stone', 'duration': 15, 'price': 15},
        {'category': 'Add On', 'name': 'CBD Oil', 'duration': 15, 'price': 15},
        {'category': 'Add On', 'name': 'Essential Oil', 'duration': 15, 'price': 15},
        {'category': 'Skin Care', 'name': 'Signature HydraFacial', 'duration': 60, 'price': 80},
        {'category': 'Skin Care', 'name': 'Chemical Peel with Extraction Cleaning Facial', 'duration': 60, 'price': 80},
        {'category': 'Skin Care', 'name': 'Deluxe HydraFacial with LED Treatment', 'duration': 75, 'price': 100},
        {'category': 'Skin Care', 'name': 'Anti-Aging Facial with LED Treatment', 'duration': 75, 'price': 100},
    ],
    'google_maps_embed': os.getenv(
        'STORE_MAPS_EMBED',
        'https://www.google.com/maps?q=1611+Lead+Hill+Blvd+%23100,+Roseville,+CA+95661&output=embed'
    ),
}

# Email Configuration
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() == 'true'
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', 'himassageroseville@gmail.com')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'Hi Massage <himassageroseville@gmail.com>')
