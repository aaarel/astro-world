# Astro World

A bright, friendly 3D robot platformer for a 5-year-old, in the spirit of modern console platformers.
You play **Leo**, a small white robot who rescues lost robot friends across **17 worlds**, then rides home in a
rocket, a submarine, a balloon, a giant owl… It runs from **one file** (`index.html`) in Safari and Chrome on a
Mac, with a Bluetooth Nintendo Switch Pro-style controller. Everything on the child's screens is pictures —
no reading needed. Falling never fails: a bubble floats Leo back. There are no lives, no timers, no game over.

![Title screen](docs/img/screen-title.jpg)

## How to play

1. Pair the controller with the Mac (System Settings → Bluetooth).
2. Double-click `index.html`. It opens in your default browser (Safari or Chrome both work).
3. **Parent: click once** on the page (or press Enter). The click turns on sound and full screen.
4. The child presses any button, picks a world picture with the stick, and presses a face button.

![Stage picker](docs/img/screen-picker.jpg)

### Controls

| Action | Controller | Keyboard |
|---|---|---|
| Move | Left stick (or D-pad) | Arrows / WASD |
| Jump (hold in the air to hover) | B or A | Space |
| Spin attack / throw a held star or fireball | Y or X | J or X |
| Grab and pull a cable (hold, then push the stick away from the socket) | Y or X next to the cable | J or X |
| Turn the view | Right stick | Q / E |
| Put the camera behind Leo | Any shoulder button | C |
| Pause | + | Enter / Esc |
| Parent menu | — | P |

### The controller in Chrome (important)

Safari sees the Pro Controller out of the box. **Chrome on macOS often does not.** If the game loads in Chrome but
ignores the controller:

1. On the title screen click **"Parent: connect the controller"** (it is there as soon as the page opens).
2. Pick the controller in Chrome's list (it may be called "Pro Controller") and click Connect.
3. The controller's player-1 light turns on and the game reacts. You only need to do this once per Chrome profile.

If the game runs inside another page (for example a chat window), Chrome blocks that direct connection. Click
**"Parent: save the game file for Chrome"**, open the saved `astro-world.html` in Chrome (right-click → Open With →
Google Chrome) and click "Connect the controller" there. Safari works inside the page as it is.

If nothing moves at all, open the parent menu (P) → **Controller** tab. It says in plain English what it sees and
what to do, has a live stick tester, a setup wizard for unusual controllers, and the direct-connection button.

![Controller tab](docs/img/screen-parent-controller.jpg)

## The worlds

Every world can be started directly from the picker — nothing has to be replayed. Each has its own sky, light,
music, checkpoints and a vehicle home. Galaxies hide puzzle pieces and a secret portal; three portals unlock the
Lost Galaxy. Story worlds end with a goofy boss.

| # | World | Friends | Ride home | What's inside |
|---|---|---|---|---|
| 1 | Sunny Island | 5 | Rocket | A jumping lesson, a bouncy mushroom, a meadow with blobs, a moving platform, a hover gap, a secret cove, a spiral hill, two cables to pull |
| 2 | Bubble Reef | 5 | Submarine | Swimming, currents and bubble vents, clams, kelp, a secret cave and a deep trench |
| 3 | Starlight Station | 9 | Starship | Blinking laser gates, conveyor belts, shuttles and lifts, low gravity, a warp tube, a teleporter, a light bridge |
| 4 | Candy Kingdom | 9 | Hot-air balloon | Jelly blocks (hold jump for a super bounce), cotton-candy clouds, cupcake pads, a spiral cake, a rainbow slide, cream jets |
| 5 | Jungle Treetops | 9 | Giant parrot | Vine swings, giant mushrooms, drooping leaves, a firefly glade, a zipline, frog fountains, a rope bridge |
| 6 | Squishy World | 24 (+10 pieces) | Balloon | Pastel jelly planets over a pink sea, sponges, bubble hazards, a spiral tower |
| 7 | Dragon World | 24 (+10) | Dragon | Volcano planets over lava, fire-breathing statues, stone rafts, magma pads, friendly dragons overhead |
| 8 | Gorilla Nebula | 42 (+16) | Starship | The gentlest galaxy: vines, bongo drums, log rafts, banana trees and a giant waving gorilla |
| 9 | Tentacle System | 43 (+16) | Starship | Coral planets, tentacle lifts, ink jets, jellyfish pads, a starway slide |
| 10 | Serpent Starway | 42 (+16) | Starship | Rides on serpents' heads, long star slides, floating lanterns, a floaty shrine |
| 11 | Camo Cosmos | 40 (+16) | Starship | Paths that appear only when Leo is near, chameleons, hidden friends |
| 12 | Feather Cluster | 48 (+19) | Giant owl | Updrafts to high ledges, cloud pads, nest trampolines, wind gusts, big birds |
| 13 | Lost Galaxy (secret) | 55 (+22) | Starship | Eleven planets echoing the other galaxies; unlocks after three portals (or from the parent menu) |
| 14 | Topsy Town | 10 | Balloon | Crooked houses, ladders, rooftops, trampolines, a balloon lift, a twisty slide, the fountain cord and **Grumbleboom** |
| 15 | Mega Mall | 12 | Starship | Escalators, a glass bridge, a ball pit, a shopping-cart ride, a glass lift, the neon arcade, power gloves and **Robo-Vac 9000** |
| 16 | Beanstalk Castle | 11 | Golden goose | Up the glowing beanstalk, sinking clouds, icy gusts, the giant's table, the treasure room and **Brrrumble** |
| 17 | Wonderland | 11 | Top-hat balloon | Down the rabbit hole, shrinking and growing, flipping cards, a tea party, a chessboard and **Tick-Tock** |

| | | |
|---|---|---|
| ![Sunny Island](docs/img/w01-island.jpg) | ![Bubble Reef](docs/img/w02-reef.jpg) | ![Starlight Station](docs/img/w03-station.jpg) |
| ![Candy Kingdom](docs/img/w04-candy.jpg) | ![Jungle Treetops](docs/img/w05-jungle.jpg) | ![Squishy World](docs/img/w06-squishy.jpg) |
| ![Dragon World](docs/img/w07-dragon.jpg) | ![Gorilla Nebula](docs/img/w08-gorilla.jpg) | ![Tentacle System](docs/img/w09-tentacle.jpg) |
| ![Serpent Starway](docs/img/w10-serpent.jpg) | ![Camo Cosmos](docs/img/w11-camo.jpg) | ![Feather Cluster](docs/img/w12-feather.jpg) |
| ![Lost Galaxy](docs/img/w13-lost.jpg) | ![Topsy Town](docs/img/w14-topsy.jpg) | ![Mega Mall](docs/img/w15-mall.jpg) |
| ![Beanstalk Castle](docs/img/w16-beanstalk.jpg) | ![Wonderland](docs/img/w17-wonder.jpg) | ![Victory](docs/img/screen-victory.jpg) |

## Kid-friendly rules

- No words on the child's screens: friend slots, coins, puzzle pieces, ammo and boss hearts are pictures.
- Invisible edge rails: Leo cannot walk off a big drop by accident, only where a jump is intended.
- Forgiving timing: coyote time, jump buffering, hover after every jump, ledge assist, generous pickups and a coin magnet.
- Getting bumped only knocks Leo back for a moment. Falling brings a bubble that floats him back to the last safe spot.
- If he is stuck for 10 seconds, sparkles show the way.
- Checkpoints are arches; Pause can send him back to the last one.

## Parent menu (press P)

- **Settings**: Easy / Extra Easy, start any world (including the Lost Galaxy), volume, music, rumble, camera
  (follows Leo / fixed), graphics quality (Auto, Ultra, High, Fast) with a frame-rate readout, restart level.
- **Controller**: what the game sees, a live tester, controller setup wizard, direct connection for Chrome.
- **Stats**: time, falls, bumps, jumps, hovers, coins and friends per section of the current run, session history,
  and **Copy JSON** so you can paste the numbers into a chat to tune the difficulty.

Extra Easy makes hovering longer (1.7 s), critters slower and non-chasing, keeps pulled cables where they were, and
turns the edge rails on in mid-air too, so Leo can only fly where a jump is intended.

## Graphics

The game picks a quality level automatically (Auto) from the graphics card and a two-second warm-up, and keeps the
frame rate near 60 by scaling the render resolution. Ultra is native Retina with cascaded shadows, ambient
occlusion, reflections and bloom; Fast is for older Macs. If Chrome is drawing without the graphics card, the game
switches to Fast and shows a hint: Chrome → Settings → System → "Use graphics acceleration when available".

## Privacy and safety

- No account, no network play, no tracking, no ads. The only network requests fetch the Three.js library and two fonts
  (and none at all in the offline bundle / Android app, which only ever contacts GitHub Pages to look for updates).
- Saved data (settings, controller calibration, stats, found portals) lives only in the browser's local storage on
  this computer, under keys starting with `astroworld.`.
- The controller is only connected directly (WebHID) after a grown-up clicks and picks it. Saving the game file
  only happens after a click and the host's confirmation.

## Build and test

```
npm install                      # three (pinned) + playwright
npx playwright install chromium
sh build.sh                      # joins src/ into index.html
sh build.sh --embed              # also writes dist/embed.html (no page wrapper / CSP line) for hosts that wrap the page
npm test                         # every suite in parallel, each with a hard time budget, stops at the first failure
node test/run.js robot           # only suites whose name contains "robot" (the route robot, every world, both difficulties)
node tools/shots.js --all        # screenshots of every world at Ultra into shots/
node tools/shots.js --screens    # title, picker, HUD, pause, victory, parent menu, wizard
node tools/thumbs.js             # README thumbnails into docs/img/
node tools/serve.js 8765         # play the current build from http://localhost:8765/
```

The test harness runs headless Chromium offline (the pinned Three.js is served from `node_modules`), injects fake
controllers and a fake WebHID device, and shows the game inside a cross-origin iframe the way a chat page does.
The **route robot** plays each world's own route like a child would (steering relative to the live camera) and
must rescue every friend, collect every puzzle piece, find the portal and beat the boss with zero falls on both
difficulties.

## Project layout

```
src/            numbered parts joined by build.sh (one <script type="module">)
  head.html     page, CSS, UI markup, import map, CSP
  00_core.js    CONFIG, maths, seeded random, safe storage
  00a_audio.js  synthesised sound effects and the 16-bar song composer
  01a_hid.js    WebHID driver for Chrome and the "save the game file" helper
  01_input.js   Gamepad API, drift calibration, setup wizard, keyboard
  02_gfx.js / 02b_hd.js   renderer, lights, sky, sea, post-processing, quality levels
  03*_models*.js          models built from primitives and procedural textures (one file per world family)
  04*_level*.js           levels as data: hand-built worlds, the galaxy generator, the story builder
  05_fx.js      pooled particles
  06*_*.js      entities and mechanics (shared library, per-world extras, story mechanics, cables)
  07_player.js  Leo and the camera
  08_game.js    game states, HUD, menus, stats, test hook
  08a_icons.js  inline SVG icons, world pictures, logo
test/           Playwright harness, route robot (+ robot_steps per world family), suites
tools/          screenshot, thumbnail, draw-call and debugging tools, a tiny play server
docs/HOW-IT-WORKS.md   developer notes
```

## Publishing on GitHub Pages

The GitHub Actions workflow (`.github/workflows/build-and-deploy.yml`) does this on every push to `main`: it runs
the test suite, builds the **offline bundle** (`dist-ota/`: the game plus a vendored Three.js and the two fonts, so
nothing is fetched from a CDN), publishes it to GitHub Pages (Settings → Pages → Source: *GitHub Actions*) and builds
the Android app. The web game is then at `https://<user>.github.io/<repo>/`.

## Android tablet app (offline, auto-updating)

`android/` is a small Kotlin wrapper (WebView, immersive landscape, min Android 8) that bakes the offline bundle into
the APK and checks GitHub Pages over Wi-Fi for newer bundles (SHA-256 verified, swapped atomically, with a rollback to
the built-in version from the title screen's ⚙️ button — hold it for 2 seconds). On a tablet the game shows
**on-screen touch controls**: a floating stick on the left half, jump / spin / camera buttons on the right, pause at
the top, and dragging the right half turns the camera. A Bluetooth controller still works. Install from
`https://github.com/<user>/<repo>/releases/latest/download/AstroWorld.apk`; see
[docs/TABLET_SETUP_GUIDE.md](docs/TABLET_SETUP_GUIDE.md) for the parent walkthrough.

```
node scripts/build_ota_bundle.mjs --version=1.2.3   # dist-ota/ + manifest.json (what Pages and the APK ship)
node test/suites/tablet.js                            # emulated 1200×720 touch tablet, offline, Android Back, ⚙️ panel
```

## Credits and notes

Made with [Three.js](https://threejs.org) (MIT). Fonts: Lilita One and Nunito (Google Fonts, OFL). All models,
textures, sounds and music are generated in code; there are no asset files. Astro World is a fan-made,
non-commercial game inspired by the *feel* of modern platformers; every character, name and design is original.
The story worlds draw only on public-domain tales (Jack and the Beanstalk; Lewis Carroll's *Alice's Adventures in
Wonderland*, 1865) with original characters, and the mall's shops are generic.
