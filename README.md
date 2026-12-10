# On the Gamble Street

A ranked online board game for 2–4 players: buy plots on a round street, run Mints, Exchanges and Casinos,
draw Wish cards, and stay away from the cop. Play with friends on your own devices (rooms + WebSockets),
or pass-and-play on one screen.

CSCI 565 (*Server-Side Development*) Final Project by:
* *___Akash Singh Bhatia___*
* *___Ivan Miziuk___*

Live site: https://gamble-street-249887513166.us-west1.run.app

## Features
* **Join / Login / Logout** (Django auth), a **Profile** for every player (rating, games, wins, match history).
* **Lobby**: open a room (5-character code), pick when the game ends and how many bots play, join by code or
  from the list of open rooms, watch games that are being played.
* **Waiting room** that updates live: who sits, who is online; the host changes settings and presses Start.
* **Real-time game** over WebSockets (Django Channels). A page refresh or a lost connection picks the game up
  where it is. If a player leaves, the host can hand that player to a bot.
* **Ranking**: after each online game, first place +20, last place −20, the rest in between.
  **Leaderboard** and **profile** pages show it.
* **Pass-and-play** page: humans and bots on one screen, no account needed.
* **Gambling for property**: bet one of your plots for a rival's casino (win it or lose yours), or buy a
  rival's Mint/Exchange out at twice its value.
* Bootstrap navbar on every page: Home, Lobby, Play, Leaderboard, About, Join/Login or your profile + Logout.

## How online play works
Every browser in a room runs the same game rules (`web/js/rules/`) with the same random seed, so dice, cards and
bots come out the same for everyone. Only the human choices differ, so only those go through the server:

1. A player clicks an answer; the browser sends `{"type": "move", "player": i, "id": "buy", "n": 3}` over the
   room's WebSocket (`/ws/room/<CODE>/`).
2. The server (`game/consumers.py`) checks that this user really is player `i`, numbers the move, saves it in
   `GameSave.moves`, and sends it to every open tab of the room, in order.
3. Each browser uses the moves in that order (also its own move: it waits for the echo), so every screen stays
   the same. A move that was not a valid choice is replaced by the default choice the same way everywhere.
4. A reloaded page asks for the moves it has not seen (`{"type": "hello", "since": k}`) and replays them at full
   speed.
5. When the game ends, a player's browser reports the final standings to `/room/<CODE>/result/`; the server saves
   one `MatchResult` per human and updates the ratings once.

## Models
| Model | Fields | Links |
|---|---|---|
| `accounts.Profile` | rating, games, wins | one-to-one `User` |
| `game.Room` | code, status, rounds, bots, times | FK `User` (host) |
| `game.Seat` | seat number | FK `Room`, FK `User` |
| `game.GameSave` | seed, moves (JSON) | one-to-one `Room` |
| `game.MatchResult` | place, worth, rating before / change | FK `Room`, FK `User` |

## Run it on a laptop
```
python -m venv .venv
.venv\Scripts\activate            (Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser  (optional, for /admin/)
python manage.py runserver
```
Open http://127.0.0.1:8000/. `runserver` uses daphne, so WebSockets work too. To try a room with two players,
log in as two users in two different browsers (or one normal + one private window).

## Docker
One container: nginx on port 80 serves `/static/` and forwards pages and `/ws/` to gunicorn (one uvicorn worker,
ASGI). See `Dockerfile`, `nginx.conf`, `docker_run_server.sh`.
```
docker build -t gamble-street .
docker run -p 80:80 gamble-street
```

## Deploy (Google Cloud Run, Minimal Deployment)
```
gcloud auth configure-docker us-west1-docker.pkg.dev
docker build -t us-west1-docker.pkg.dev/<PROJECT_ID>/<REPO>/gamble-street:v1 .
docker push us-west1-docker.pkg.dev/<PROJECT_ID>/<REPO>/gamble-street:v1
gcloud run deploy gamble-street --image us-west1-docker.pkg.dev/<PROJECT_ID>/<REPO>/gamble-street:v1 \
    --region us-west1 --port 80 --min-instances 1 --max-instances 1 --timeout 3600 --no-cpu-throttling \
    --allow-unauthenticated --set-env-vars DJANGO_SECRET_KEY=<a long random string>
```
* `min = max = 1` instance is required: the sqlite database and the WebSocket groups live in that one container.
* `--no-cpu-throttling` keeps the CPU on between requests; without it the background server and open WebSockets
  stall (nginx answers 502).
* `--timeout 3600` keeps WebSockets open up to an hour; after that the page reconnects by itself.
* Forms work on `*.run.app` without extra settings (Django trusts the https origin of its own host). For another
  domain, set `DJANGO_CSRF_ORIGINS=https://your.domain`.

## Known limits
* sqlite inside the container: accounts, rooms and ratings reset when the service is redeployed or restarted.
* Every browser runs the rules, so a modified browser could make its own player play badly or report a wrong
  result; it cannot move for other players (the server checks who sends each move), and only the first result
  report counts.
* If a player leaves mid-game, the game waits for them until the host hands their player to a bot.

## Docs
* [project wiki:](https://github.com/imiziuk/Monopoly_Gamble/wiki) includes proposal features, UI flow, and architecture.
