# CSCI 565 Final Project Proposal

**Group members:** Akash S Bhatia and Ivan Miziuk.

## What it is
Ranked Monopoly game with gambling stations and special events utilized to attain, steal and lose property.

## Who it's for
It is to entertain and connect a group of friends via playing the game through the network.

## What's new compared to regular Monopoly
This game has all the features of regular Monopoly; however, we add some additional cards and stations that involve gambling to attain, steal, buy-out and lose property in the game. Along the game, we also include additional cards that add more random events and fun moments during the game.

## How it works
On the central server we have a database container which will hold all the user information. Once users are logged in, users can create a room to play with their peers or join a room by entering the room's code. For each game room we utilize separate containers, and if all are busy we spin up more containers of the game. The user inputs go to the server and the server broadcasts the inputs of the player.

## Features
- Join, Login, Logout and About pages
- Create a room or join one with a room code
- All regular Monopoly rules
- Gambling stations to attain, steal, buy-out and lose property
- Special event cards
- Real-time multiplayer (server broadcasts every move)
- Ranking: players gain or lose rank points after each game, shown on a leaderboard
- Profile with match history

## UI
**Navbar:** Home, Play, Leaderboard, Profile, About, Join/Login or Logout.

**Pages:** Home → Login/Join → Lobby (create or join room) → Waiting room (room code, players) → Game board → Results → back to Lobby.

## AI Usage
We will use AI to help generate some code. To make up for it, we increased the scope with the ranked system, the leaderboard, and the extra gambling stations and event cards. We will also keep adding more features and polishing the final result, such as increased security, text chat, voice chat, and more.
