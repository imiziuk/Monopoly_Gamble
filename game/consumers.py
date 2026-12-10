"""
================================================================================
 game/consumers.py : the live part of a room (one RoomConsumer per open tab)
--------------------------------------------------------------------------------
 How online games stay in sync ("lockstep"):
   Every browser in a room runs the same JavaScript rules (web/js/rules/*) with
   the same random seed (GameSave.seed), so dice, cards and bots come out the
   same everywhere. The only thing that differs between players is what the
   HUMANS choose. So the server's job is small and strict:
     1. take a player's choice (a "move"), check that this user really is that
        player, give it the next number (seq) and save it in GameSave.moves;
     2. send it to every open tab in the room, in that order.
   A browser waits for its own move to come back before using it, so every
   browser applies the same moves in the same order. A page refresh asks for
   the moves it has not seen ("hello" with since = how many it has) and replays
   them at full speed.

 MESSAGES (JSON)
   browser -> server
     {"type": "hello", "since": k}        send me the moves from number k on
     {"type": "move", "player": i, "id": "buy", "n": 3, "seq": k}
                                          my choice for the open question;
                                          n only for questions with a number;
                                          seq (optional) = the number this
                                          move should get; if the server
                                          already has more moves, it answers
                                          error "stale" and saves nothing
                                          (safe resend after a reconnect)
     {"type": "bot", "player": i}         host only: hand player i (who left)
                                          to a bot from this point on
   server -> browser
     {"type": "moves", "from": k, "moves": [...]}   answer to hello
     {"type": "move", "seq": k, "move": {...}}      a new move, to everyone
     {"type": "presence", "online": ["ivan", ...]}  who has the room open
     {"type": "room"}                               seats/status changed:
                                                    reload the page (sent by
                                                    game/views.py)
     {"type": "results", "results": [...]}          rating changes at the end
     {"type": "error", "message": "..."}            only to the sender

 MODULE VARIABLES (live in the one server process)
   LOCKS    code -> asyncio.Lock; one move at a time per room, so two clicks
            at the same moment cannot get the same seq.
   ONLINE   code -> {username: open tab count}, for presence.
   MAX_MOVES  a game longer than this refuses more moves (stops a flood).

 FUNCTIONS
   group(code)      Returns: the channel-layer group name of a room.
   load_room(code)  (sync, run in a thread) Returns: the Room with host or None.
   save_move(code, user, content)
     (sync, run in a thread)
     Takes:   room code, the sending User, the message.
     Returns: (seq, move) when accepted, or raises Refused(message).
     Effect:  appends the move to GameSave.moves.
   moves_since(code, k)  (sync) Returns: GameSave.moves[k:] or [] if no save.

 RoomConsumer methods
   connect()            logged-in users only; joins the room's group, counts
                        the user as online and tells the room.
   disconnect(code)     leaves the group, updates presence.
   receive_json(msg)    hello / move / bot as described above.
   room_event(event)    group_send {"type": "room.event", "data": {...}}
                        arrives here; forwards data to this browser.
================================================================================
"""

import asyncio

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

from .models import GameSave, Room

LOCKS = {}
ONLINE = {}
MAX_MOVES = 20000


class Refused(Exception):
    pass


def group(code):
    return f'room_{code}'


def load_room(code):
    return Room.objects.select_related('host').filter(code=code).first()


def moves_since(code, k):
    save = GameSave.objects.filter(room__code=code).first()
    return save.moves[k:] if save else []


def save_move(code, user, content):
    room = Room.objects.filter(code=code).first()
    if not room or room.status != Room.PLAYING:
        raise Refused('The game is not running.')
    save = room.gamesave
    try:
        player = int(content.get('player'))
    except (TypeError, ValueError):
        raise Refused('Bad move.')
    humans = room.human_count()
    if not 0 <= player < humans:
        raise Refused('Bad player.')
    handed = {m['player'] for m in save.moves if m.get('id') == '__bot'}
    if player in handed:
        raise Refused('That player is played by a bot now.')

    if content.get('type') == 'bot':
        if user.id != room.host_id:
            raise Refused('Only the host can do that.')
        move = {'player': player, 'id': '__bot'}
    else:
        if room.player_index(user) != player:
            raise Refused('That is not your player.')
        opt = content.get('id')
        if not isinstance(opt, str) or not opt or len(opt) > 20 or opt.startswith('__'):
            raise Refused('Bad choice.')
        n = content.get('n')
        if n is not None:
            if isinstance(n, bool) or not isinstance(n, (int, float)) or abs(n) > 1_000_000:
                raise Refused('Bad number.')
            n = int(n)
        move = {'player': player, 'id': opt, 'n': n}

    if len(save.moves) >= MAX_MOVES:
        raise Refused('This game is too long.')
    # The browser says which number it expects this move to get. A different
    # number = a resend of a move we already have (after a reconnect): ignore it.
    seq = content.get('seq')
    if seq is not None and seq != len(save.moves):
        raise Refused('stale')
    save.moves.append(move)
    save.save(update_fields=['moves', 'updated_at'])
    return len(save.moves) - 1, move


class RoomConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.code = self.scope['url_route']['kwargs']['code']
        self.user = self.scope['user']
        self.counted = False
        if not self.user.is_authenticated or not await database_sync_to_async(load_room)(self.code):
            await self.close()
            return
        await self.channel_layer.group_add(group(self.code), self.channel_name)
        await self.accept()
        online = ONLINE.setdefault(self.code, {})
        online[self.user.username] = online.get(self.user.username, 0) + 1
        self.counted = True
        await self.send_presence()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(group(self.code), self.channel_name)
        if self.counted:
            online = ONLINE.get(self.code, {})
            online[self.user.username] = online.get(self.user.username, 1) - 1
            if online[self.user.username] <= 0:
                del online[self.user.username]
            if not online:
                ONLINE.pop(self.code, None)
            await self.send_presence()

    async def send_presence(self):
        names = sorted(ONLINE.get(self.code, {}))
        await self.channel_layer.group_send(group(self.code), {
            'type': 'room.event', 'data': {'type': 'presence', 'online': names}})

    async def receive_json(self, content, **kwargs):
        kind = content.get('type') if isinstance(content, dict) else None
        if kind == 'hello':
            try:
                k = max(0, int(content.get('since', 0)))
            except (TypeError, ValueError):
                k = 0
            moves = await database_sync_to_async(moves_since)(self.code, k)
            await self.send_json({'type': 'moves', 'from': k, 'moves': moves})
        elif kind in ('move', 'bot'):
            lock = LOCKS.setdefault(self.code, asyncio.Lock())
            async with lock:
                try:
                    seq, move = await database_sync_to_async(save_move)(self.code, self.user, content)
                except Refused as e:
                    await self.send_json({'type': 'error', 'message': str(e)})
                    return
                # Still inside the lock, so moves go out in seq order.
                await self.channel_layer.group_send(group(self.code), {
                    'type': 'room.event', 'data': {'type': 'move', 'seq': seq, 'move': move}})
        else:
            await self.send_json({'type': 'error', 'message': 'Unknown message.'})

    async def room_event(self, event):
        await self.send_json(event['data'])
