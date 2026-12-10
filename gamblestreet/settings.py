"""
================================================================================
 gamblestreet/settings.py : Django settings for On the Gamble Street
--------------------------------------------------------------------------------
 Read by manage.py and wsgi.py (DJANGO_SETTINGS_MODULE = gamblestreet.settings).
 Anything that differs between a laptop and Cloud Run comes from an environment
 variable, so the same file works in both places.

 ENVIRONMENT VARIABLES (all optional on a laptop)
   DJANGO_SECRET_KEY     the real secret key on Cloud Run. Never commit it.
                         Laptop default: an obviously fake dev key.
   DJANGO_DEBUG          "1" = debug pages on (default), "0" = off (Cloud Run).
   DJANGO_CSRF_ORIGINS   extra trusted origins for forms, comma separated, e.g.
                         https://gamble-street-xxxx.us-west1.run.app
                         Without it, Join/Login on Cloud Run fail with a CSRF error.

 SETTINGS CHANGED FROM THE DJANGO DEFAULTS
   BASE_DIR              the repo root (the folder with manage.py).
   ALLOWED_HOSTS         localhost and any *.run.app host.
   INSTALLED_APPS        + daphne (first: makes `manage.py runserver` speak ASGI,
                           so WebSockets work on a laptop too)
                         + channels (WebSockets for online games)
                         + django_bootstrap5 ({% bootstrap_form %} and friends)
                         + accounts (Join / Login / Logout, Profile)
                         + game (Home, About, Lobby, rooms, leaderboard, game page)
   ASGI_APPLICATION      gamblestreet.asgi.application (pages + WebSockets).
   CHANNEL_LAYERS        in-memory: lets the open sockets of a room talk to each
                         other. Works because there is ONE server process
                         (gunicorn --workers 1, Cloud Run min = max = 1).
   SECURE_PROXY_SSL_HEADER  Cloud Run / nginx say "https" in X-Forwarded-Proto;
                         trust it so Django knows the page is secure.
   TEMPLATES DIRS        templates/ at the repo root holds every page.
   DATABASES             sqlite file db.sqlite3 (on Cloud Run it resets on every deploy).
   STATICFILES_DIRS      web/ : the game's files, served as /static/css/... and /static/js/...
   STATIC_ROOT           staticfiles/ : where collectstatic copies them for the Docker image.
   LOGIN_URL             where @login_required sends people who are not logged in.
   LOGIN_REDIRECT_URL    where Login goes when the page gave no ?next=.
   LOGOUT_REDIRECT_URL   where Logout goes.
================================================================================
"""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'dev-only-not-a-secret')
DEBUG = os.environ.get('DJANGO_DEBUG', '1') == '1'

ALLOWED_HOSTS = ['localhost', '127.0.0.1', '.run.app']
CSRF_TRUSTED_ORIGINS = [o for o in os.environ.get('DJANGO_CSRF_ORIGINS', '').split(',') if o]

INSTALLED_APPS = [
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'channels',
    'django_bootstrap5',
    'accounts',
    'game',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'gamblestreet.urls'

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

WSGI_APPLICATION = 'gamblestreet.wsgi.application'
ASGI_APPLICATION = 'gamblestreet.asgi.application'

CHANNEL_LAYERS = {'default': {'BACKEND': 'channels.layers.InMemoryChannelLayer'}}

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATICFILES_DIRS = [BASE_DIR / 'web']
STATIC_ROOT = BASE_DIR / 'staticfiles'

LOGIN_URL = 'login'
LOGIN_REDIRECT_URL = 'home'
LOGOUT_REDIRECT_URL = 'home'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
