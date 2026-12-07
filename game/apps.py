"""
game/apps.py : registers the game app with Django (GameConfig, listed in
settings.INSTALLED_APPS). The app holds: Home, About and the game page (views.py, urls.py).
"""

from django.apps import AppConfig


class GameConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'game'
