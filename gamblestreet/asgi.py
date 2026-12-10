"""
================================================================================
 gamblestreet/asgi.py : the server entry point (pages AND WebSockets)
--------------------------------------------------------------------------------
 gunicorn (with a uvicorn worker) runs this in Docker, and `manage.py runserver`
 runs it on a laptop (through daphne). WSGI (wsgi.py) cannot hold a WebSocket
 open, so online games need this file.

 application   splits incoming traffic by type:
   "http"       normal Django views (every page, form and JSON address)
   "websocket"  game.consumers.RoomConsumer at /ws/room/<CODE>/
                AuthMiddlewareStack reads the same login cookie as the pages,
                so the consumer knows which user sent a move.
                AllowedHostsOriginValidator refuses sockets opened by pages of
                other sites (Origin must be one of ALLOWED_HOSTS).
================================================================================
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'gamblestreet.settings')

# Must run before anything imports models (the consumer does).
django_asgi_app = get_asgi_application()

from channels.auth import AuthMiddlewareStack  # noqa: E402
from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402
from channels.security.websocket import AllowedHostsOriginValidator  # noqa: E402

import game.routing  # noqa: E402

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    'websocket': AllowedHostsOriginValidator(
        AuthMiddlewareStack(URLRouter(game.routing.websocket_urlpatterns))
    ),
})
