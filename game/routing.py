"""
================================================================================
 game/routing.py : WebSocket addresses (the Channels version of urls.py)
--------------------------------------------------------------------------------
   ws/room/<CODE>/   game.consumers.RoomConsumer, one per open browser tab
================================================================================
"""

from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r'^ws/room/(?P<code>[A-Z0-9]{5})/$', consumers.RoomConsumer.as_asgi()),
]
