# verse-zero-prototype

Playable prototype for VERSE//ZERO browser game.

This branch carries the **One Piece arcade fighter** that was written as a Code.org
App Lab script. The game code stays App Lab-compatible, and a small local harness
lets it run in a plain browser so it can be played and tested without Code.org.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Controls: **← →** move, **A** slash, **D** ultimate (once the special bar is full).

## Layout

| Path | What it is |
| --- | --- |
| `public/game.js` | **The game.** Pure App Lab API — paste it into the App Lab code tab as-is. |
| `public/applab-runtime.js` | Local preview harness: a stand-in for the App Lab design-mode API plus placeholder art for every element id. Not part of the game. |
| `index.html` | Loads the harness, then the game, as classic scripts (so top-level `var`s are globals, like in App Lab). |
| `src/style.css` | Placeholder styling for the harness rectangles. |

`applab-runtime.js` throws on an unknown element id on purpose, exactly like App
Lab does — a typo in `game.js` fails loudly instead of silently doing nothing.

Audio is silent in the local preview: the project's `.mp3` files live in the App
Lab project, not in this repo. Everything else runs.

## Element ids the script expects

Screens: `start`, `ChooseChar`, `screen4`, `screen6`, `screen7`, `Winner!`, `Loser!`

- Buttons: `PlayButton`, `selectZoroBtn`, `NextScreen`
- Zoro bars: `image32` (track), `image33` (trail), `image34` (fill)
- Luffy bars: `LuffyHP1` (track), `LuffyHP2` (low-HP fill), `LuffyHP3` (trail), `LuffyHP4` (fill)
- Meter: `specialTrack`, `specialFill`
- Combat text: `comboLabel`, `damagePopup`
- Zoro: `Walkingframe1..3`, `ZoroSlash`, `ZoroSlash2`, `ZoroSlash3`, `OG1..3`
- Luffy: `luffyStand`, `Luffyframe1..3`, `Luffypunch1`, `Luffypunch2`, `SunGod1`, `SunGod2`
- Food: `meat1`, `meat2`, `bento1`, `bento2`

## What was fixed

1. **The script died on load.** A leftover `onEvent("id", "click", …)` bound a
   handler to an element that does not exist. App Lab throws on that, so nothing
   after it ran — no sprites hidden, no timers started, no buttons wired. Removed.
2. **Movement stuttered.** A held arrow key was dropped 200 ms after the last
   keydown, which is shorter than the OS key-repeat delay, so Zoro stopped and
   restarted while the key was held. A held key now lasts until keyup, with a
   1200 ms watchdog as a safety net.
3. **`NEXT` started a broken fight.** Coming from the cutscene it jumped straight
   to `screen7` without resetting HP, positions or food. It now runs
   `startZoroBattle()`.
4. **Health-bar animation leaked between fights.** The yellow "damage trail" loop
   kept running after a KO and corrupted the next battle's bars. It is cleared on
   death, and `stopTimedLoop` is never called with a null id.
5. **No clean restart.** `resetBattleState()` now resets combo, damage popup, food,
   attack timers, slash cooldown and both bars' trail layers before a fight.
6. **Food kept rescheduling forever.** The drop chain now stops with the fight and
   clears any food still in the air.
7. **Attack animations played on the result screen.** Late `setTimeout` callbacks
   from a slash/ultimate are now ignored once the battle has ended.
8. **Knockback was invisible for a frame.** Luffy's sprites now move on the same
   frame the hit lands, and hits are ignored outside the battle screen.
9. **Luffy could walk off-stage** while chasing Zoro; his position is clamped.
10. **KO handling** returns after `finishBattle`, so the dead fighter's branch no
    longer keeps running.

## Known design choices (unchanged)

- The character-select screen auto-advances after 15 s if nothing is picked, which
  plays the intro cutscene and then drops you into the fight. Say the word if you
  would rather it waited for the pick.
- There is no replay button after `Winner!` / `Loser!`; reload to play again.
