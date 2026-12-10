"""
================================================================================
 game/admin.py : rooms, seats, saves and results in the Django admin (/admin/)
--------------------------------------------------------------------------------
 A Room page shows its Seats and MatchResults inline (one screen per game).
================================================================================
"""

from django.contrib import admin

from .models import GameSave, MatchResult, Room, Seat


class SeatInline(admin.TabularInline):
    model = Seat
    extra = 0


class ResultInline(admin.TabularInline):
    model = MatchResult
    extra = 0


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ('code', 'host', 'status', 'rounds', 'bots', 'created_at')
    list_filter = ('status',)
    search_fields = ('code', 'host__username')
    inlines = [SeatInline, ResultInline]


@admin.register(Seat)
class SeatAdmin(admin.ModelAdmin):
    list_display = ('room', 'number', 'user', 'joined_at')


@admin.register(GameSave)
class GameSaveAdmin(admin.ModelAdmin):
    list_display = ('room', 'seed', 'move_count', 'updated_at')

    @admin.display(description='moves')
    def move_count(self, obj):
        return len(obj.moves)


@admin.register(MatchResult)
class MatchResultAdmin(admin.ModelAdmin):
    list_display = ('room', 'user', 'place', 'worth', 'rating_change', 'created_at')
    search_fields = ('user__username', 'room__code')
