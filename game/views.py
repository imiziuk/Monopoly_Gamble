"""
================================================================================
 game/views.py : every page of the game app + the room actions
--------------------------------------------------------------------------------
 PAGES (GET; each returns a rendered template from templates/game/)
   home(request)              /                     title, buttons, top 5 players
   about(request)             /about/               what the project is, team
   play(request)              /play/                pass-and-play on one screen
                                                    (no login, nothing saved)
   lobby(request)             /lobby/               login: create a room, join by
                                                    code, open rooms, my rooms
   room(request, code)        /room/<code>/         login: waiting room, the live
                                                    game, or the finished game
   leaderboard(request)       /leaderboard/         players by rating
   profile(request, username) /players/<username>/  rating, wins, match history

 ROOM ACTIONS (POST, login required; each redirects back to a page and, when
 something changed, tells the room's open tabs to reload via tell_room)
   room_create(request)       makes a Room (you = host, seat 1) from RoomForm
   room_join(request)         takes a free seat in a waiting room (by code)
   room_settings(request, c)  host: change rounds / bots while waiting
   room_leave(request, c)     leave a waiting room; the host leaving closes it
   room_start(request, c)     host: 2+ players -> status playing, GameSave with
                              a random seed (the game starts in every tab)
   room_result(request, c)    JSON from the browser when the game ends:
                              {"order": [{"player": i, "worth": w}, ...]}
                              best first. Saves one MatchResult per human,
                              updates Profiles (rating, games, wins), room
                              status done. Returns {"results": [...]}.
                              The first report wins; later ones just get the
                              saved results back.

 HELPERS
   tell_room(code, data)      sends data to every open tab of the room
                              (game.consumers.RoomConsumer.room_event).
   results_json(room)         Returns: [{username, place, worth, rating_change,
                              rating}] for the room, best first.
   room_or_lobby(code)        Returns: the Room, or None after adding a
                              "room is closed" message (the view then
                              redirects to the lobby).
================================================================================
"""

import json
import secrets
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from accounts.models import Profile

from .forms import JoinRoomForm, RoomForm
from .models import MAX_SEATS, GameSave, MatchResult, Room, Seat, new_code, rating_change


def tell_room(code, data):
    async_to_sync(get_channel_layer().group_send)(f'room_{code}', {'type': 'room.event', 'data': data})


def results_json(room):
    return [{'username': r.user.username, 'place': r.place, 'worth': r.worth,
             'rating_change': r.rating_change, 'rating': r.rating_before + r.rating_change}
            for r in room.results.select_related('user').order_by('place')]


def room_or_lobby(request, code):
    room = Room.objects.filter(code=code.upper()).first()
    if room is None:
        messages.info(request, f'Room {code.upper()} is closed or does not exist.')
    return room


# ---------------------------------------------------------------- pages

def home(request):
    top = Profile.objects.select_related('user').filter(games__gt=0)[:5]
    return render(request, 'game/home.html', {'top': top})


def about(request):
    return render(request, 'game/about.html')


def play(request):
    return render(request, 'game/play.html')


@login_required
def lobby(request):
    recent = timezone.now() - timedelta(hours=12)
    open_rooms = (Room.objects.filter(status=Room.WAITING, created_at__gte=recent)
                  .exclude(seats__user=request.user)
                  .select_related('host').annotate(humans=Count('seats')))
    open_rooms = [r for r in open_rooms if r.humans + r.bots < MAX_SEATS]
    mine = (Room.objects.filter(seats__user=request.user, status__in=[Room.WAITING, Room.PLAYING])
            .select_related('host').annotate(humans=Count('seats')))
    live = (Room.objects.filter(status=Room.PLAYING).exclude(seats__user=request.user)
            .select_related('host').annotate(humans=Count('seats'))[:10])
    return render(request, 'game/lobby.html', {
        'create_form': RoomForm(), 'join_form': JoinRoomForm(),
        'open_rooms': open_rooms, 'mine': mine, 'live': live,
    })


@login_required
def room(request, code):
    room = room_or_lobby(request, code)
    if room is None:
        return redirect('lobby')
    seats = room.seat_list()
    me = room.player_index(request.user)
    is_host = room.host_id == request.user.id
    game = None
    if room.status != Room.WAITING:
        game = {
            'code': room.code, 'status': room.status, 'seed': room.gamesave.seed,
            'rounds': room.rounds, 'players': room.players(), 'me': me, 'host': is_host,
            'humans': len(seats),
            'resultUrl': reverse('room_result', args=[room.code]), 'csrf': get_token(request),
        }
    return render(request, 'game/room.html', {
        'room': room, 'seats': seats, 'me': me, 'is_host': is_host,
        'bot_names': [p['name'] for p in room.players() if p['bot']],
        'free': MAX_SEATS - room.player_count(),
        'settings_form': RoomForm(instance=room, humans=len(seats)) if is_host else None,
        'game': game, 'results': results_json(room) if room.status == Room.DONE else [],
    })


def leaderboard(request):
    players = (Profile.objects.select_related('user')
               .annotate(played=Count('user__results'))
               .filter(Q(games__gt=0) | Q(played__gt=0))
               .order_by('-rating', '-wins', 'user__username'))  # annotate() drops Meta.ordering
    return render(request, 'game/leaderboard.html', {'players': players})


def profile(request, username):
    user = get_object_or_404(User, username=username)
    prof = Profile.for_user(user)
    history = user.results.select_related('room').order_by('-created_at')[:50]
    return render(request, 'game/profile.html', {'person': user, 'prof': prof, 'history': history})


# ---------------------------------------------------------------- room actions

@login_required
@require_POST
def room_create(request):
    form = RoomForm(request.POST, humans=1)
    if not form.is_valid():
        messages.error(request, 'Could not create the room: ' + ' '.join(
            e for errs in form.errors.values() for e in errs))
        return redirect('lobby')
    with transaction.atomic():
        room = form.save(commit=False)
        room.code = new_code()
        room.host = request.user
        room.save()
        Seat.objects.create(room=room, user=request.user, number=0)
    messages.success(request, f'Room {room.code} is open. Send the code to your friends.')
    return redirect('room', code=room.code)


@login_required
@require_POST
def room_join(request):
    form = JoinRoomForm(request.POST)
    if not form.is_valid():
        messages.error(request, ' '.join(form.errors['code']))
        return redirect('lobby')
    room = room_or_lobby(request, form.cleaned_data['code'])
    if room is None:
        return redirect('lobby')
    if room.seat_of(request.user):
        return redirect('room', code=room.code)
    if room.status != Room.WAITING:
        messages.info(request, 'That game already started: you can watch it.')
        return redirect('room', code=room.code)
    try:
        with transaction.atomic():
            if room.is_full():
                messages.error(request, f'Room {room.code} is full.')
                return redirect('lobby')
            taken = set(room.seats.values_list('number', flat=True))
            number = min(n for n in range(MAX_SEATS) if n not in taken)
            Seat.objects.create(room=room, user=request.user, number=number)
    except IntegrityError:
        messages.error(request, 'Someone took that seat at the same moment. Try again.')
        return redirect('lobby')
    tell_room(room.code, {'type': 'room'})
    return redirect('room', code=room.code)


@login_required
@require_POST
def room_settings(request, code):
    room = get_object_or_404(Room, code=code, host=request.user, status=Room.WAITING)
    form = RoomForm(request.POST, instance=room, humans=room.human_count())
    if form.is_valid():
        form.save()
        tell_room(room.code, {'type': 'room'})
    else:
        messages.error(request, ' '.join(e for errs in form.errors.values() for e in errs))
    return redirect('room', code=room.code)


@login_required
@require_POST
def room_leave(request, code):
    room = room_or_lobby(request, code)
    if room is None:
        return redirect('lobby')
    if room.status != Room.WAITING:
        messages.info(request, 'The game already started. If you leave the page, the host can hand your player to a bot.')
        return redirect('room', code=room.code)
    if room.host_id == request.user.id:
        room.delete()
        tell_room(code, {'type': 'room'})
        messages.info(request, f'Room {code} is closed.')
    else:
        room.seats.filter(user=request.user).delete()
        tell_room(room.code, {'type': 'room'})
        messages.info(request, f'You left room {room.code}.')
    return redirect('lobby')


@login_required
@require_POST
def room_start(request, code):
    room = get_object_or_404(Room, code=code, host=request.user)
    if room.status != Room.WAITING:
        return redirect('room', code=room.code)
    if room.player_count() < 2:
        messages.error(request, 'Need at least 2 players: wait for a friend or add a bot.')
        return redirect('room', code=room.code)
    with transaction.atomic():
        GameSave.objects.create(room=room, seed=secrets.randbits(31), moves=[])
        room.status = Room.PLAYING
        room.started_at = timezone.now()
        room.save(update_fields=['status', 'started_at'])
    tell_room(room.code, {'type': 'room'})
    return redirect('room', code=room.code)


@login_required
@require_POST
def room_result(request, code):
    room = get_object_or_404(Room, code=code)
    if room.status == Room.DONE:
        return JsonResponse({'results': results_json(room)})
    if room.status != Room.PLAYING:
        return JsonResponse({'error': 'The game is not running.'}, status=400)
    if room.seat_of(request.user) is None:
        return JsonResponse({'error': 'Only players report results.'}, status=403)
    try:
        order = json.loads(request.body)['order']
        ids = [int(o['player']) for o in order]
        worths = [int(o['worth']) for o in order]
    except (ValueError, KeyError, TypeError):
        return JsonResponse({'error': 'Bad result.'}, status=400)
    total = room.player_count()
    if sorted(ids) != list(range(total)):
        return JsonResponse({'error': 'Bad result.'}, status=400)

    seats = room.seat_list()
    with transaction.atomic():
        room = Room.objects.select_for_update().get(pk=room.pk)
        if room.status != Room.PLAYING:  # someone else reported first
            return JsonResponse({'results': results_json(room)})
        for place, (i, worth) in enumerate(zip(ids, worths), start=1):
            if i >= len(seats):
                continue  # a bot
            prof = Profile.for_user(seats[i].user)
            delta = rating_change(place, total)
            MatchResult.objects.create(room=room, user=seats[i].user, place=place, worth=worth,
                                       rating_before=prof.rating, rating_change=delta)
            prof.rating += delta
            prof.games += 1
            prof.wins += place == 1
            prof.save()
        room.status = Room.DONE
        room.ended_at = timezone.now()
        room.save(update_fields=['status', 'ended_at'])
    results = results_json(room)
    tell_room(room.code, {'type': 'results', 'results': results})
    return JsonResponse({'results': results})
