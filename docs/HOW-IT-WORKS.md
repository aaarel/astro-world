# How Astro World works (developer notes)

This document is the contract between the parts of the game. Every file in
`src/` is concatenated into **one** `<script type="module">` by `build.sh`, so
all top-level declarations share a single scope. There are no imports between
parts; the only imports are the Three.js ones at the top of `head.html`.

> Rules that keep the shared scope healthy
>
> * Only **define** things at top level (`const`, `class`, `function`); do real
>   work inside functions that run after all parts are loaded (`Game` boots at
>   the end of `08_game.js`).
> * **Never** name anything after a browser global (`Blob`, `Image`, `Audio`,
>   `Event`, `Node`, `Text`, `Range`, `Map`, `Set`, `Option`, `Plane`, `Touch`,
>   `Comment`, `Attr`, `Storage`, `Path2D`, `Animation`, `Request`, `Response`).
>   Entity classes are prefixed with `E` (`ECoin`, `EBlob`), model builders with
>   `build`, UI helpers with `ui`.
> * Gameplay never calls `Math.random()`; it uses the seeded `rng` (`?seed=`).
> * Everything that touches `localStorage`, `navigator.getGamepads`, WebHID,
>   WebGL or the Audio context is wrapped in `try/catch`.
> * No personal information anywhere (names, places, e-mails, hostnames).

## 1. File layout

| Part | Owns |
|---|---|
| `src/head.html` | Page, CSP meta, fonts, CSS, UI markup, import map, opening `<script type="module">` with the Three.js imports |
| `src/00_core.js` | `CONFIG`, `QS`, `HEADLESS`, `SEED`, `M` (maths), `RNG`/`rng`, `Store`, `esc()`, `Emitter`, browser sniffing (`ENV`) |
| `src/00a_audio.js` | `Sound` (synth SFX), `Music` (16-bar composer), `SONGS`, globals `sound`, `music` |
| `src/01a_hid.js` | `HidPads` (WebHID driver) and `GameFile` ("save the game file") |
| `src/01_input.js` | `Input` (Gamepad API, drift, active-pad rule, wizard, keyboard, latched presses, menu repeat, rumble) |
| `src/02_gfx.js` | `Gfx` (renderer, scene, camera, lights, CSM, sky, sea, fog, env maps, themes) |
| `src/02b_hd.js` | `HD` (post chain, quality levels, dynamic resolution, software-GPU detection, fallbacks, LUT) |
| `src/03_materials.js` | `Tex` (canvas textures + normal/roughness maps), `Mat` (PBR material factories), `Geo` (cached geometry) |
| `src/03_models.js` + `03x_models_*.js` | `buildLeo`, `buildFriend`, `buildCoin`, `buildCrate`, critters, checkpoint, pod, vehicles, scenery (one file per world family) |
| `src/04_level.js` + `04x_level_*.js` | `WORLDS` registry, `LevelBuilder`, `ColliderWorld`, levels as data |
| `src/05_fx.js` | `FX` pooled particles |
| `src/06_entities.js` + `06x_*.js` | `Entity` base, `ENTITY_TYPES`, `registerEntity`, all mechanics |
| `src/07_player.js` | `Player`, `CameraCtl` |
| `src/08_game.js` | `Game` (states, UI, HUD, parent menu, stats, test hook) |
| `src/08a_icons.js` | `ICONS`, `WORLD_ICONS` (inline SVG strings) |
| `src/tail.html` | closing tags |

`sh build.sh` writes `index.html`; `sh build.sh --embed` also writes
`dist/embed.html` (no doctype/html/head/body wrapper lines, and **only** the
line that starts with `<meta http-equiv="Content-Security-Policy"` removed).

## 2. Core globals (`00_core.js`)

```js
QS            // URLSearchParams(location.search)
HEADLESS      // QS.get('headless') === '1'  -> no renderer, no models, no audio
SEED          // +QS.get('seed') || 1
ENV           // {safari, chromium, firefox, name, inFrame, mac}
CONFIG        // every tuning number (section 6 of the brief); CONFIG.diff.easy / CONFIG.diff.xeasy
M             // clamp, lerp, damp(a,b,rate,dt), smoothstep, wrapAngle, angleLerp, dist2d, len2d, sign, easeOutBack, ...
class RNG     // mulberry32: next(), range(a,b), int(n), pick(arr), chance(p), gauss()
rng           // the global seeded instance (reseeded on loadStage with SEED + stage index)
Store         // get(key, def), set(key, val), remove(key)  -> localStorage 'astroworld.' + key, JSON, try/catch
esc(s)        // HTML-escape anything read from storage before showing it
class Emitter // on(ev, fn), off, emit(ev, ...args)
```

## 3. Audio contract (`00a_audio.js`)

```js
sound.unlock()                        // first parent click; idempotent; no-op in HEADLESS
sound.play(name, {vol, pitch, pos})   // pos = THREE.Vector3 for spatial volume/pan relative to sound.listener
sound.setVolumes({master, sfx, music}) sound.setMusicEnabled(bool)
sound.duck(seconds)                   // music to 0.25 for a while
sound.friendBeep(distance)            // 'help' beep, louder when closer (caller rate-limits)
sound.listener = {pos:Vector3, yaw}   // set by the camera each frame
music.play(worldId); music.stop(); music.pause(); music.resume()
SONGS[worldId] = {mood, bpm:118, key, chords:[...16 bars...], ...}  // one per world
```
SFX names: jump, hover, land, spin, coin, crate, bush, pop, bump, help, rescue,
checkpoint, boing, bubble, splash, laser, teleport, warp, button, bridge, grab,
tug, snap, nope, gloves, panel, shrink, grow, throw, roar, bosshit, fanfare,
portal, menu, select, piece, stomp, zip, step, swim, dizzy, melt, star.

## 4. Input contract (`01_input.js`, `01a_hid.js`)

```js
input = new Input(game)
input.poll()                 // once per simulation step
input.move  {x, y}           // left stick after rest-calibration + radial dead zone; y = +1 means pushed UP (forward)
input.look  {x, y}           // right stick
input.held(action)           // 'jump' | 'spin' | 'pause' | 'cam' | 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'
input.pressed(action)        // latched press consumed by this step (menu directions auto-repeat: 0.6 threshold, long first delay, 0.35 s)
input.anyPressed             // any button at all this step (title / "press any button")
input.override               // null | {move:{x,y}, look:{x,y}, held:{jump,spin,pause,cam,ok,up,...}}  -- robot/tests; replaces pads+keys, edges derived from held
input.diagnostics()          // {verdict:'blocked'|'none'|'silent'|'ok', browser, inFrame, hidAvailable, hidBlocked, pads:[{index,id,mapping,calibrated,standard,lastInputAgo,rumble,source,active}]}
input.rumble(strong, weak, ms)
input.wizard                 // {active, step, steps, padIndex, start(padIndex), cancel(), onChange}
input.forgetCalibration(idOrAll)
input.connectHid()           // from a parent click -> HidPads.request()
input.hid                    // HidPads | null ; input.hid.card() -> {mode, reports, battery, lastBytes, devices:[...]}
input.onPadLost / onPadBack / onAnyButton   // callbacks assigned by Game
GameFile.available()  GameFile.save()       // see brief 3.4
```

Rules implemented inside `Input`: rest calibration (first 0.5 s average of |v|<0.35, then re-learn after 0.8 s still), radial dead zone 0.25, an axis counts only after being seen near centre, the active pad is the one that most recently *changed*, unknown mappings open the wizard on first press, calibrations saved per pad id (`Store 'calib'`), rumble via `vibrationActuator.playEffect('dual-rumble')` or HID report 0x10.

## 5. Graphics contract (`02_gfx.js`, `02b_hd.js`, `03_materials.js`)

```js
gfx = new Gfx(canvas)         // never constructed in HEADLESS
gfx.renderer gfx.scene gfx.camera gfx.worldGroup gfx.sun gfx.hemi gfx.rim gfx.csm|null
gfx.applyTheme(theme)         // see Theme below; rebuilds sky + PMREM env, fog, exposure, sea, grade, bloom
gfx.render(dt, {dof:boolean, focus:Vector3})
gfx.resize()
gfx.follow(pos)               // shadow/CSM follow target (Leo)
gfx.info()                    // {gpu, software, quality, fps, scale, width, height}
gfx.hd.setQuality('auto'|'ultra'|'high'|'fast')  gfx.hd.quality  gfx.hd.level ('ultra'|'high'|'fast')
gfx.hd.onQualityChange(fn)
gfx.setUnderwater(bool, params)
gfx.compile(group)            // async warm-up of shaders for a world group
Tex.get(kind, {size, ...}) -> {map, normalMap, roughnessMap, aoMap?}  (kinds: grass, dirt, rock, wood, planks, bricks, metal, brushed, scales, fabric, leaves, sand, candy, tiles, checker, noise)
Mat.plastic(color, o) Mat.ceramic(color, o) Mat.metal(color, o) Mat.jelly(color, o) Mat.glass(color, o)
Mat.neon(color, intensity) Mat.fabric(color, o) Mat.matte(color, o) Mat.textured(kind, color, o) Mat.water(...)
Geo.rbox(w,h,d, radius, seg) Geo.sphere(r, seg) Geo.cyl(rTop, rBot, h, seg) Geo.torus(r, tube) Geo.capsule(r, len)
```

Theme object (per world, lives in the level data):
```js
{
  sky: {kind:'sun', elevation:38, azimuth:160, turbidity:3, rayleigh:1.2, mie:0.004, mieG:0.8} | {kind:'gradient', top:0x..., horizon:0x..., bottom:0x..., stars:true, nebula:[colors]},
  sun: {color:0xfff2d0, intensity:3.2}, hemi:{sky:0x..., ground:0x..., intensity:0.8}, rim:{color:0x9fd8ff, intensity:1.2},
  fog: {color:0x..., near:40, far:160}, exposure: 1.0,
  sea: null | {kind:'water'|'lava'|'jelly'|'cloud', level:-6, color:0x..., deep:0x...},
  bloom: {strength:0.55, radius:0.6, threshold:0.85},
  grade: {saturation:1.1, contrast:1.05, lift:0, gamma:1, gain:1, tint:0xffffff, vignette:0.25},
  ambient: 'pollen'|'bubbles'|'embers'|'snow'|'sparkles'|'feathers'|null, underwater:false
}
```

Quality levels (brief 13.3): Ultra (pixel ratio ≤2, 4× MSAA, CSM 3×4096, GTAO+SSR, 2048 textures),
High (≤1.5, CSM 2×2048, GTAO half, 1024), Fast (1.0, one 1024 map, FXAA only, 512–1024).
`HD` measures frame time and scales the render target 0.6–1.0; after sustained slow frames it steps
down one level (never up). Software GPUs force Fast and set `gfx.info().software = true`.
`?gfx=ultra|high|fast` forces a level; `?forcegl=1` disables the software-GPU demotion (screenshot tools).

## 6. Levels as data (`04_level.js`)

```js
WORLDS[i] = {id:'island', name:'Sunny Island', index:1, friends:5, pieces:0, vehicle:'rocket', build: () => levelData}
```
`levelData` (returned by a builder, cached per world after the first visit):
```js
{
  id, name, theme, song, vehicle, start:{x,y,z,facing}, friendsTotal, piecesTotal,
  colliders:[Collider],            // static
  entities:[{type, id?, x,y,z, ...}],
  scenery:[{kind, x,y,z, ...}],    // purely visual, merged into chunks
  openZones:[{x,z,r} | {x1,z1,x2,z2}],   // rails disabled here (ground and air)
  camZones:[{shape:'box'|'circle'|'ring', ..., pitch, dist, height, lookAhead, yaw?}],
  fixedCams:[{shape, ..., pos:{x,y,z}, look:{x,y,z}}],
  sections:[{name, z1, z2} | {name, box}],
  route:[RouteStep],
  boss?: id
}
```

Collider: `{kind:'box', x,y,z, hw,hh,hd, yaw, solid, walkable, noLedge, ent, surface}`,
`{kind:'cyl', x,y,z(bottom), r, h, ...}`, `{kind:'ramp', x,y,z, hw,hh,hd, yaw, lo, hi, ...}` (top rises from `lo` at local −z to `hi` at local +z).
`y` of a box is its **centre**; helpers in `LevelBuilder` take tops.

`LevelBuilder` helpers (all return what they create):
`deck(x, top, z, w, d, o)`, `round(x, top, z, r, o)`, `ramp(...)`, `bridge(...)`, `wall(...)`,
`coin(x,y,z)`, `coinLine(a, b, n)`, `coinArc(a, b, n, h)`, `coinRing(x,y,z,r,n)`,
`crate(x,y,z)`, `crateStack(x,y,z,n, {friend})`, `bush(x,y,z,{friend})`, `tree(kind, x,y,z,{coins})`,
`friend(id, x,y,z, color)`, `critter(kind, x,y,z, o)`, `checkpoint(id, x,y,z, yaw)`, `goal(x,y,z, vehicle)`, `pod(x,y,z)`,
`ent(type, data)`, `prop(kind, x,y,z, o)`, `open(x,z,r)`, `openBox(x1,z1,x2,z2)`, `cam(zone)`, `section(name, z1, z2)`,
route: `walk(x,z)`, `jump(x,y,z,o)`, `hopTo(x,y,z,o)` (jump + coin arc + open zone over the gap + route step), `drop(x,y,z)`,
`step(t, data)`, `detour(fn)`.

Route steps (`t`): walk, jump, drop, mover, disc, bounce, vine, zip, slide, tube, tele, updraft, current,
ladder, escalator, swim, spin, friend, checkpoint, button, cable, gloves, ammo, potion, piece, portal,
cards, boss, goal, wait. Each carries a target `{x,y,z}` where it makes sense and `id` of the entity.
`detour:true` marks steps that leave the main path (guide sparkles skip them; the robot does them).

## 7. Entities (`06_entities.js`)

```js
class Entity {
  constructor(game, d)   // this.game, this.d, this.id, this.pos (Vector3), this.colliders=[], this.dynamic=false, this.alive=true, this.obj=null
  build()                // create this.obj (Object3D) — never called in HEADLESS; added to level.group by the Level
  reset()                // level (re)start
  update(dt)             // 60 Hz
  render(alpha)          // interpolate/animate visuals
  dispose()
}
registerEntity('coin', ECoin)
```
Dynamic colliders set `c.ent = entity` and `entity.dynamic = true`; anything standing on them is
carried (`entity.carry(player, dt)` default: translate by the collider delta, rotate about discs).

Player API used by entities: `P.pos`, `P.vel`, `P.grounded`, `P.groundCol`, `P.radius`, `P.height`,
`P.bounce(vy)`, `P.bump(fromVec3, o)`, `P.grab(kind, entity)`, `P.release()`, `P.teleportTo(x,y,z, facing)`,
`P.setRide(entity|null)`, `P.setScaleTarget(s)`, `P.addAmmo(kind, n)`, `P.giveGloves()`,
`P.inZone(zone)`, `P.invulnerable`, `P.state` ('ground','air','hover','swim','climb','ride','pull','bubble','cutscene').
Game API used by entities: `game.collectCoin(n, pos)`, `game.rescue(friend)`, `game.checkpoint(cp)`,
`game.piece(p)`, `game.portal(p)`, `game.goal()`, `game.fx`, `game.cam.shake(a)`, `game.hitStop(ms)`,
`game.diff` (current difficulty config), `game.time`.

## 8. Simulation and rendering

Fixed step at 60 Hz (`CONFIG.sim`), at most 8 steps per frame, `maxFrameDt` 0.1. `Game.step()` =
`input.poll()` → `P.update(dt)` → entities `update(dt)` → `cam.update(dt)` → `fx.update(dt)`.
Rendering interpolates `prev`/`cur` transforms of the player, camera and dynamic entities by `alpha`.
`?headless=1` skips `Gfx`, models and audio; `window.__game` (see brief section 2) drives tests.

## 9. Tests

`node test/run.js` runs every file in `test/suites/` in parallel (one per CPU) with a hard budget,
stops at the first failure and prints a table. `test/harness.js` serves the project, maps the pinned
jsDelivr URLs to `node_modules/three`, stubs Google Fonts, injects fake gamepads / fake WebHID, and can
show the game inside a cross-origin iframe. `test/robot.js` is injected into the page and plays a
level's `route` with `input.override`, frozen between moves (`SEED`, `TRACE=jump`).
