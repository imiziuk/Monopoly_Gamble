"""
================================================================================
 game/models.py : rooms, seats, saved games and match results
--------------------------------------------------------------------------------
 How an online game is stored (see docs in README "How online play works"):
   Room        one table of 2-4 players, found by a 5-character code
   Seat        a user sitting in a Room (FK Room, FK User)
   GameSave    the game itself (one-to-one Room): the random seed and the list
               of every human move in order. Every browser runs the same rules
               with the same seed, so seed + moves = the whole game.
   MatchResult one row per human player when the game ends (FK Room, FK User)

 CONSTANTS
   CODE_CHARS     letters/digits used in room codes (no 0/O or 1/I mix-ups)
   CODE_LEN       5
   MAX_SEATS      4 players per room, humans + bots
   BOT_NAMES      names given to bots, in order
   ROUND_CHOICES  (value, label) for the "game ends" setting; 0 = last one standing

 FUNCTIONS
   new_code()
     Returns: a random room code that no Room uses yet.

   rating_change(place, total)
     Takes:   place = 1 (best) .. total, total = players in the game (with bots).
     Returns: points won or lost: +20 for first, -20 for last, evenly between.
              2 players: +20/-20. 4 players: +20/+7/-7/-20.

 MODELS (fields; methods take/return as noted)
   Room
     code, host (FK User), status (waiting/playing/done), rounds, bots,
     created_at, started_at, ended_at
     seat_list()        Returns: the room's Seats with users, in seat order.
     human_count()      Returns: number of Seats.
     player_count()     Returns: humans + bots.
     is_full()          Returns: True when player_count() reaches MAX_SEATS.
     seat_of(user)      Returns: that user's Seat in this room, or None.
     players()          Returns: the players list the browser game starts with:
                        humans in seat order, then bots
                        [{name, bot, seat}]  (seat = player index 0..3).
     player_index(user) Returns: index of the user's player in players(), or None.

   Seat       room (FK Room), user (FK User), number (0..3), joined_at
   GameSave   room (one-to-one Room, room.gamesave), seed, moves (JSON list), updated_at
              Each move: {"player": index, "id": option id, "n": number or null}
              or {"player": index, "id": "__bot"} = the host handed that
              player to a bot (player left).
   MatchResult room (FK Room), user (FK User), place, worth, rating_before,
               rating_change, created_at
================================================================================
"""

import secrets

from django.contrib.auth.models import User
from django.db import models

CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
CODE_LEN = 5
MAX_SEATS = 4
BOT_NAMES = ['Mira', 'Dex', 'Lou']
ROUND_CHOICES = [(10, 'After 10 rounds'), (20, 'After 20 rounds'), (30, 'After 30 rounds'),
                 (0, 'When one player is left')]


def new_code():
    while True:
        code = ''.join(secrets.choice(CODE_CHARS) for _ in range(CODE_LEN))
        if not Room.objects.filter(code=code).exists():
            return code


def rating_change(place, total):
    if total < 2:
        return 0
    return round(20 * (total - 2 * place + 1) / (total - 1))


class Room(models.Model):
    WAITING, PLAYING, DONE = 'waiting', 'playing', 'done'
    STATUS_CHOICES = [(WAITING, 'Waiting for players'), (PLAYING, 'Playing'), (DONE, 'Finished')]

    code = models.CharField(max_length=CODE_LEN, unique=True)
    host = models.ForeignKey(User, on_delete=models.CASCADE, related_name='hosted_rooms')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=WAITING)
    rounds = models.PositiveSmallIntegerField(choices=ROUND_CHOICES, default=20)
    bots = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.code} ({self.status})'

    def seat_list(self):
        return list(self.seats.select_related('user').order_by('number'))

    def human_count(self):
        return self.seats.count()

    def player_count(self):
        return self.human_count() + self.bots

    def is_full(self):
        return self.player_count() >= MAX_SEATS

    def seat_of(self, user):
        if not user.is_authenticated:
            return None
        return self.seats.filter(user=user).first()

    def players(self):
        humans = [{'name': s.user.username, 'bot': False} for s in self.seat_list()]
        bots = [{'name': BOT_NAMES[i], 'bot': True} for i in range(self.bots)]
        return [{**p, 'seat': i} for i, p in enumerate(humans + bots)]

    def player_index(self, user):
        for i, s in enumerate(self.seat_list()):
            if s.user_id == user.id:
                return i
        return None


class Seat(models.Model):
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='seats')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='seats')
    number = models.PositiveSmallIntegerField()
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['number']
        constraints = [
            models.UniqueConstraint(fields=['room', 'user'], name='one_seat_per_user'),
            models.UniqueConstraint(fields=['room', 'number'], name='one_user_per_seat'),
        ]

    def __str__(self):
        return f'{self.room.code} seat {self.number + 1}: {self.user.username}'


class GameSave(models.Model):
    room = models.OneToOneField(Room, on_delete=models.CASCADE, related_name='gamesave')
    seed = models.BigIntegerField()
    moves = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.room.code}: {len(self.moves)} moves'


class MatchResult(models.Model):
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='results')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='results')
    place = models.PositiveSmallIntegerField()
    worth = models.IntegerField()
    rating_before = models.IntegerField()
    rating_change = models.IntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', 'place']
        constraints = [models.UniqueConstraint(fields=['room', 'user'], name='one_result_per_player')]

    def __str__(self):
        return f'{self.room.code}: {self.user.username} #{self.place} ({self.rating_change:+d})'
