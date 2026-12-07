"""
================================================================================
 game/urls.py : addresses of the game app (included at the site root)
--------------------------------------------------------------------------------
   ""        name 'home'     game.views.home
   about/    name 'about'    game.views.about
   play/     name 'play'     game.views.play
================================================================================
"""

from django.urls import path

from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('about/', views.about, name='about'),
    path('play/', views.play, name='play'),
]
