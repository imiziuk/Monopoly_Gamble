"""
================================================================================
 accounts/models.py : the player's Profile (one per User)
--------------------------------------------------------------------------------
 Django's own User keeps the username, email and password hash. Profile adds
 what the game needs on top of that.

 MODELS
   Profile
     user          one-to-one -> User (deleted together with the user)
     rating        ranking points, starts at START_RATING; changes after every
                   online game (game.models.MatchResult keeps each change)
     games         online games finished
     wins          online games finished in first place
     Methods:
       for_user(user)   (classmethod) Takes: a User. Returns: that user's
                        Profile, creating it first if it does not exist yet
                        (users made before this model, or by createsuperuser).
================================================================================
"""

from django.contrib.auth.models import User
from django.db import models

START_RATING = 1000


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    rating = models.IntegerField(default=START_RATING)
    games = models.PositiveIntegerField(default=0)
    wins = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-rating', '-wins', 'user__username']

    def __str__(self):
        return f'{self.user.username} ({self.rating})'

    @classmethod
    def for_user(cls, user):
        return cls.objects.get_or_create(user=user)[0]
