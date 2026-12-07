"""
================================================================================
 gamblestreet/urls.py : the site's URL map (ROOT_URLCONF)
--------------------------------------------------------------------------------
 Every address of the site starts here and is handed to an app:
   admin/      Django admin (needs a superuser: python manage.py createsuperuser)
   join/  login/  logout/            -> accounts/urls.py
   ""  about/  play/                 -> game/urls.py
 Templates link to pages by NAME ({% url 'play' %}), never by path, so a path
 can change here without breaking links.
================================================================================
"""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('accounts.urls')),
    path('', include('game.urls')),
]
