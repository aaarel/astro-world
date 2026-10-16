# Astro World

A bright, friendly 3D robot platformer for a 5-year-old, in the spirit of modern console platformers.
You play **Leo**, a small white robot who rescues lost robot friends across 17 worlds, then rides home in a
rocket, a submarine, a balloon, a giant owl… It runs from **one file** (`index.html`) in Safari and Chrome on a
Mac, with a Bluetooth Nintendo Switch Pro-style controller. Everything on the child's screens is pictures —
no reading needed. Falling never fails: a bubble floats Leo back. There are no lives, no timers, no game over.

## How to play

1. Pair the controller with the Mac (System Settings → Bluetooth).
2. Double-click `index.html`. It opens in your default browser (Safari or Chrome both work).
3. **Parent: click once** on the page (or press Enter). The click turns on sound and full screen.
4. The child presses any button, picks a world picture with the stick, and presses a face button.

### Controls

| Action | Controller | Keyboard |
|---|---|---|
| Move | Left stick (or D-pad) | Arrows / WASD |
| Jump (hold in the air to hover) | B or A | Space |
| Spin attack / throw a held star or fireball | Y or X | J or X |
| Grab and pull a cable (hold) | Y or X next to the cable | J or X |
| Turn the view | Right stick | Q / E |
| Put the camera behind Leo | Any shoulder button | C |
| Pause | + | Enter / Esc |
| Parent menu | — | P |

### The controller in Chrome (important)

Safari sees the Pro Controller out of the box. **Chrome on macOS often does not.** If the game loads in Chrome but
ignores the controller:

1. On the title screen click **"Parent: connect the controller"**.
2. Pick the controller in Chrome's list (it may be called "Pro Controller") and click Connect.
3. The controller's player-1 light turns on and the game reacts. You only need to do this once per Chrome profile.

If the game runs inside another page (for example a chat window), Chrome blocks that direct connection. Click
**"Parent: save the game file for Chrome"**, open the saved `astro-world.html` in Chrome (right-click → Open With →
Google Chrome) and click "Connect the controller" there. Safari works inside the page as it is.

If nothing moves at all, open the parent menu (P) → **Controller** tab. It says in plain English what it sees and
what to do, has a live stick tester, a setup wizard for unusual controllers, and the direct-connection button.

## The worlds

| # | World | Friends | Ride home | What's inside |
|---|---|---|---|---|
| 1 | Sunny Island | 5 | Rocket | Grassy islands over a sparkling sea: a jumping lesson, a bouncy mushroom, a meadow with blobs, a moving platform, a hover gap, a secret cove and a spiral hill |
| 2 | Bubble Reef | 5 | Submarine | Swimming, currents, bubble vents, clams, kelp, a secret cave and a deep trench |
| 3 | Starlight Station | 9 | Starship | Laser gates, conveyor belts, lifts, low gravity, a warp tube, a teleporter and a light bridge |
| 4 | Candy Kingdom | 9 | Hot-air balloon | Jelly blocks, cotton-candy clouds, cupcakes, a spiral cake, a rainbow slide and cream jets |
| 5 | Jungle Treetops | 9 | Giant parrot | Vine swings, giant mushrooms, drooping leaves, a firefly glade, a zipline and frog fountains |
| 6–12 | Galaxies | 24–48 (+puzzle pieces) | Balloon, dragon, starship, owl | Chains of planets linked by star trails, one secret portal each |
| 13 | Lost Galaxy (secret) | 55 (+22) | Starship | Unlocks after finding 3 portals |
| 14–17 | Story worlds | 10–12 | Balloon, starship, golden goose, top-hat balloon | Long up-and-down levels with ladders, escalators, cables and a goofy boss |

(Worlds are added phase by phase; the stage picker shows the ones that exist.)

## Parent menu (press P)

- **Settings**: Easy / Extra Easy, start any world, volume, music, rumble, camera (follows Leo / fixed), graphics
  quality (Auto, Ultra, High, Fast) with a frame-rate readout, restart level.
- **Controller**: what the game sees, a live tester, controller setup wizard, direct connection for Chrome.
- **Stats**: time, falls, bumps, jumps, hovers, coins and friends per section of the current run, session history,
  and **Copy JSON** so you can paste the numbers into a chat to tune the difficulty.

Extra Easy makes hovering longer (1.7 s), critters slower and non-chasing, keeps pulled cables where they were, and
turns the invisible edge rails on in mid-air too, so Leo can only jump where a jump is intended.

## Privacy and safety

- No account, no network play, no tracking, no ads. The only network requests fetch the Three.js library and two fonts.
- Saved data (settings, controller calibration, stats, found portals) lives only in the browser's local storage on
  this computer, under keys starting with `astroworld.`.
- The controller is only connected directly (WebHID) after a grown-up clicks and picks it.

## Build and test

```
export PATH=$HOME/.local/node/bin:$PATH   # or any Node 18+
npm install                                # three (pinned) + playwright
npx playwright install chromium
sh build.sh            # joins src/ into index.html
sh build.sh --embed    # also writes dist/embed.html (no page wrapper / CSP line) for hosts that wrap the page
npm test               # all suites in parallel, each with a hard time budget
node test/run.js robot # only suites whose name contains "robot"
node tools/shots.js --stage 1   # screenshots of a world at Ultra into shots/
node tools/shots.js --screens   # title, picker, HUD, pause, victory, parent menu
```

## Project layout

```
src/            numbered parts joined by build.sh (one <script type="module">)
  head.html     page, CSS, UI markup, import map, CSP
  00_core.js    CONFIG, maths, seeded random, safe storage
  00a_audio.js  synthesised sound effects and the 16-bar song composer
  01a_hid.js    WebHID driver for Chrome and the "save the game file" helper
  01_input.js   Gamepad API, drift calibration, setup wizard, keyboard
  02_gfx.js / 02b_hd.js   renderer, lights, sky, sea, post-processing, quality levels
  03*_models*.js          models built from primitives and procedural textures
  04*_level*.js           levels as data (one file per world family)
  05_fx.js      pooled particles
  06*_*.js      entities and mechanics
  07_player.js  Leo and the camera
  08_game.js    game states, HUD, menus, stats, test hook
  08a_icons.js  inline SVG icons, world pictures, logo
test/           Playwright harness, route robot, suites
tools/          screenshot and debugging tools
docs/HOW-IT-WORKS.md   developer notes
```

## Publishing on GitHub Pages

1. Create an empty repository on GitHub and push this folder (`index.html` is at the root).
2. Settings → Pages → Deploy from a branch → `main` / root.
3. The game is at `https://<user>.github.io/<repo>/`. Chrome users click "Parent: connect the controller" once.

## Credits and notes

Made with [Three.js](https://threejs.org) (MIT). Fonts: Lilita One and Nunito (Google Fonts, OFL). All models,
textures, sounds and music are generated in code; there are no asset files. Astro World is a fan-made,
non-commercial game inspired by the *feel* of modern platformers; every character, name and design is original.
The story worlds draw only on public-domain tales (Jack and the Beanstalk; Lewis Carroll's *Alice's Adventures in
Wonderland*, 1865) with original characters, and the mall's shops are generic.
