# BEDROCK VAULT — end-goal vision (not built yet)

> Status: **design reference only.** Nothing in this document is implemented. **Next step: port to Roblox** —
> see [ROBLOX_PORT.md](ROBLOX_PORT.md) (Roblox Studio + Blender; the browser build is the finished core loop). The game in this repo today is
> **one mine room** — the single-player loop described in `README.md`. This file records where it is headed so
> future work builds toward it.

![Rough sketch of the end-goal map](vision/hub-sketch.png)

*Rough sketch: a central hub with eight spokes; one spoke leads to a player's mine room, which branches into
more mine rooms; a separate monster open world hangs off the bottom of the hub.*

## The end goal in one paragraph

A **multiplayer game for 8 players**. A shared **central hub** sits in the middle, with **8 spokes** leading
out to **8 mine rooms** — one per player. Each mine room is the game we have now (giant rock, cards, machines).
**Claiming:** each player **claims one mining space** of their own — **8 spaces per server, one each** (decided;
spec in `ROBLOX_PORT.md` §2). Later, an **auto-chess-style feature** lets players unlock **up to 5 more rooms**
branching off their own mine room, with **more mining machines, larger machines and more upgrades**. The
**Forge, Sell Counter and Card Fuser move into the hub**, shared by everyone. Off the hub is a **monster open
world**, and **monsters** plus a **battle area** come later too. Everyone's **progress saves over time**.

## Map structure (from the sketch)

| Area | What it is | Today |
|---|---|---|
| **Central hub** (big oval) | Shared space for all 8 players. Home of the Forge, Sell Counter and Card Fuser. | Not built — the three stations currently live inside the single mine room. |
| **8 spokes** | Tunnels from the hub to each player's mine room. | Not built. |
| **Mine room** (one per player) | The current game: the giant rock with random rarity types, vault chests, cards, machine pads. | **Built** — this is the whole current game. |
| **Extra mine rooms** (up to 5 per player) | Rooms that branch off a player's mine room, unlocked with the claim feature, adding more machines, larger machines, more upgrades and longer play. | Not built. |
| **Monster open world** | A separate open area connected to the hub (south in the sketch). | Not built. |
| **Battle area** | A dedicated place to fight — monsters and/or other players (rules to be decided). Planned for later. | Not built. |

## Systems to add later

1. **Multiplayer (8 players):** shared hub, per-player mine rooms, players visible to each other in the hub.
2. **Claim feature:** each of the 8 players claims one mining space (decided — `ROBLOX_PORT.md` §2). Later: an
   auto-chess-style feature to unlock up to 5 more rooms per player (rules still open, see below).
3. **Room expansion:** each extra room adds its own rock(s), machine pads and upgrade paths; bigger machine
   classes beyond Piston / Drill / Laser.
4. **Hub stations:** Forge, Sell Counter and Card Fuser relocated to the hub and shared.
5. **Monster open world:** a separate zone reached from the hub.
6. **Monsters + battle area (later):** creatures to fight and a dedicated arena for battles.
7. **Persistent progress over time:** saves that survive across sessions (and, with multiplayer, on a server
   rather than only in the browser).

## How today's code maps onto this

The current build already separates most of what will need to move:

- **Mine room = today's cavern + rock + machines.** `src/rock/*`, `src/economy/machines.js`, the pads in
  `LAYOUT.pads` and the per-save rock rolls (`state.seed` → `rockTypeKey`) are exactly one room's worth of state.
  A multi-room version would turn `state.rock` / `state.machines` into a list of rooms.
- **Hub stations are self-contained modules** with their own positions in `LAYOUT`: `src/cards/forge.js`
  (`LAYOUT.forge`), `src/economy/shop.js` (`LAYOUT.shop`), `src/cards/fuser.js` (`LAYOUT.fuser`). Moving them to a
  hub is mostly a change of position + scene.
- **All rules go through `ctx.actions` / `ctx.combat` / `ctx.progression`** (`src/core/*`), which is the
  natural place to put a server-authoritative version for multiplayer.
- **Saves** are one JSON tree (`src/core/state.js`), versioned (`SAVE_VERSION`) for future migrations.
- **Low-end support** (`src/core/quality.js` tiers, Safe mode) matters even more with 8 rooms and other players
  on screen.

## Open questions (to decide before building)

- ~~How does claiming work?~~ **Decided:** 8 mining spaces per server, each player claims one.
- What exactly is the **auto-chess feature** for the extra rooms — how is it unlocked, and how does it work?
- Are the 5 extra rooms **the same as the current mine room**, or different room types?
- What do players do **together** in the hub — trade cards, shared events, PvP, co-op?
- What lives in the **monster open world**, and how does it connect to mining progress?
- **Monsters and the battle area:** who fights whom (players vs monsters, PvP, or both), what you fight with
  (cards? machines? the pickaxe?), and what battles reward.
- Where do multiplayer saves live (server), and what happens to progress while a player is offline
  ("progress over time")?
