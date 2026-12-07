"""
accounts/apps.py : registers the accounts app with Django (AccountsConfig, listed in
settings.INSTALLED_APPS). The app holds: Join / Login / Logout (views.py, forms.py, urls.py).
"""

from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'accounts'
