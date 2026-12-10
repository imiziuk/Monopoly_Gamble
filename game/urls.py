"""
================================================================================
 game/urls.py : addresses of the game app (included at the site root)
--------------------------------------------------------------------------------
   ""                          name 'home'           views.home
   about/                      name 'about'          views.about
   play/                       name 'play'           views.play (pass-and-play)
   lobby/                      name 'lobby'          views.lobby
   lobby/create/               name 'room_create'    views.room_create   (POST)
   lobby/join/                 name 'room_join'      views.room_join     (POST)
   room/<code>/                name 'room'           views.room
   room/<code>/settings/       name 'room_settings'  views.room_settings (POST)
   room/<code>/leave/          name 'room_leave'     views.room_leave    (POST)
   room/<code>/start/          name 'room_start'     views.room_start    (POST)
   room/<code>/result/         name 'room_result'    views.room_result   (POST JSON)
   leaderboard/                name 'leaderboard'    views.leaderboard
   players/<username>/         name 'profile'        views.profile
 WebSockets have their own map: game/routing.py.
================================================================================
"""

from django.urls import path

from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('about/', views.about, name='about'),
    path('play/', views.play, name='play'),
    path('lobby/', views.lobby, name='lobby'),
    path('lobby/create/', views.room_create, name='room_create'),
    path('lobby/join/', views.room_join, name='room_join'),
    path('room/<str:code>/', views.room, name='room'),
    path('room/<str:code>/settings/', views.room_settings, name='room_settings'),
    path('room/<str:code>/leave/', views.room_leave, name='room_leave'),
    path('room/<str:code>/start/', views.room_start, name='room_start'),
    path('room/<str:code>/result/', views.room_result, name='room_result'),
    path('leaderboard/', views.leaderboard, name='leaderboard'),
    path('players/<str:username>/', views.profile, name='profile'),
]
