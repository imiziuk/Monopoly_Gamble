"""
================================================================================
 game/views.py : Home, About and the game page
--------------------------------------------------------------------------------
 home(request)    GET /         -> templates/game/home.html
 about(request)   GET /about/   -> templates/game/about.html
 play(request)    GET /play/    -> templates/game/play.html
   Each takes the request and returns the rendered page. Nothing is saved.
   play is open to everyone for now (pass-and-play on one screen). Rooms and
   online games come later and will need a login.
================================================================================
"""

from django.shortcuts import render


def home(request):
    return render(request, 'game/home.html')


def about(request):
    return render(request, 'game/about.html')


def play(request):
    return render(request, 'game/play.html')
