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
cards, boss, goal, wait, suit, suitoff, dash, fist, grapple, float, mousehole, soak, press, squirt, piecewall. Each carries a target `{x,y,z}` where it makes sense and `id` of the entity.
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


---

## 10. How to add a world (author guide)

A world is three or four files that sort into the right place, plus its tests:

| File | Contents |
|---|---|
| `src/03x_models_<world>.js` | model builders for the world's props, critters, vehicle parts (`build…` functions, `registerScenery('kind', fn)` for static props) |
| `src/04x_level_<world>.js` | the `THEME_<WORLD>` object, `build<World>Level(world)` and **`registerWorld({...})` at the bottom** |
| `src/06x_entities_<world>.js` | the world's mechanics as `E…` entity classes with `registerEntity('type', Class)` |
| `test/robot_steps/<world>.js` | robot step handlers for the new mechanics (`window.__robotSteps.<t> = function (s, i) {...}`) |
| `test/suites/robot-<world>.js` | the robot finishes the world on both difficulties, gap report ok, no page errors |

**World order = file sort order.** `registerWorld` assigns `index` in call order, and `build.sh` concatenates
`src/*.js` in C-locale order, so the level files must be named `04a_level_island.js` (1), `04b_level_reef.js` (2),
`04c_level_station.js` (3), `04d_level_candy.js` (4), `04e_level_jungle.js` (5), `04f_galaxies.js` (6–13),
`04g_story_*.js` (14–17). Models (`03x_`) and entities (`06x_`) load before the levels and the game, so any
suffix letter works there as long as it is unique.

### 10.1 Level builder (see `04a_level_island.js` for a complete, working example)

```js
const L = new LevelBuilder(world, { theme: THEME_REEF });
L.section('arrival', 10, -7);                 // stats buckets by z range (or {box:{x,z,r}})
L.round(0, 0, 0, 7, { h: 1.6 });              // round island, top at y=0, radius 7
L.deck(0, 1.9, -21.5, 6, 6, { h: 3.3 });      // box platform: x, top, z, width, depth
L.ramp(9.5, -93, 3.2, 7, 2.2, -1.0, { yaw: Math.PI / 2 }); // x, z, width, length, top at local -z, top at local +z
L.pod(0, 0, 3.5, Math.PI);                    // arrival pod = start position and facing (π faces -Z)
L.coinLine(a, b, n); L.coinArc(a, b, n, h); L.coinRing(x, y, z, r, n); L.coin(x, y, z);
L.crate(x, y, z); L.crateStack(x, y, z, 3, { friend: 'f5' }); L.bush(x, y, z, { friend: 'f3' }); L.tree('palm', x, y, z, { trunk: 3.4 });
L.friend('f1', x, y, z); L.friend('f3', x, y, z).hidden = true;  // hidden friends live in bushes / crates
L.critter('blob', x, y, z); L.checkpoint('cp1', x, y, z, yaw); L.goal(x, y, z, { vz: -4.5 });
L.ent('mover', { id: 'mover1', from: [..], to: [..], w: 3, d: 3, speed, pause, look: 'grass' });
L.ent('bouncer', { id: 'shroom1', x, y, z, bouncer: 'mushroom', r: 1.2, top: 0.9, height: 3.6 });
L.prop('rock', x, y, z, { r: 0.7 });          // visual-only scenery, merged by material
L.cam({ x, z, r, dist: 9.5, pitch: 30 });     // camera zone (circle | {x1,z1,x2,z2} | ring {x,z,rIn,rOut,orbit:true,sector:[a,b]})
L.open(x, z, r); L.openBox(x1, z1, x2, z2); L.openBetween(a, b, pad); // where the edge rails let Leo leave a ledge
// route (the robot and the guide sparkles follow it; keep it in play order, detours included)
L.at(0, 0, 3.5); L.walk(0, -5); L.step('spin', { x, y, z }); L.step('friend', { id: 'f1', x, y, z });
L.hopTo(0, 1.9, -27.5, { n: 5, arcH: 1.6 });  // jump + coin arc + open zone over the gap + route step
L.hopTo(0, 2.2, -84.2, { hover: true, coins: false, pad: 2 }); // a hover gap (≤ 5.0), marked
L.step('bounce', { id: 'shroom1', x, y, z }); L.drop(1.5, 1.9, -41.2); L.step('mover', { id: 'mover1', x, y, z, board: [..], exit: [..] });
L.detour(() => { ...steps that leave the main path and come back... });
L.step('checkpoint', { id: 'cp2', x, y, z }); L.step('goal', { x, y, z });
return L.build();
registerWorld({ id: 'reef', name: 'Bubble Reef', friends: 5, pieces: 0, vehicle: 'submarine', build: buildReefLevel });
```

Level-wide fields you can set on `L.L` before `build()`: `waterLevel` (swimming below it), `dryZones` (zones that are
not water even below the water level), `gravityZones: [{x,z,r | x1,z1,x2,z2, y1?, y2?, scale, maxFall?, float?}]`,
`fixedYaw`, `startYaw`, `killY`, `song` (defaults to the world id), `platformLook`.

Rules that every level must respect (the tests check them): required plain jumps ≤ 60 % of the max jump (gap ≤ 2.86),
hover gaps ≤ 5.0 only where marked `hover: true` with a coin line; every intended jump/drop has an open zone
(`hopTo`/`openBetween`/`open`); intended drops where Leo must not be popped back use `noLedge: true` colliders;
the route rescues **every** friend and collects every piece; zero falls for the robot on both difficulties; a
checkpoint after every demanding part; a buried friend placeholder is not needed yet (cables come in phase 5).

### 10.2 Entities

```js
class EConveyor extends Entity {
  constructor(game, d) { super(game, d); this.col = this.addCollider(Col.box(...), /*dynamic*/ false); }
  reset() { super.reset(); ... }
  update(dt) { super.update(dt); const P = this.P; if (P.grounded && P.groundCol === this.col) P.conveyor(vx, vz); }
  build() { this.obj = buildConveyor(...); this.obj.position.copy(this.pos); return this.obj; }   // never called in HEADLESS
  render(alpha) { ... animate ... }
}
registerEntity('conveyor', EConveyor);
```
Useful hooks: `this.P` (player), `this.L` (level, also during construction), `this.near(r, dy)`, `this.dist2d()`,
`this.spinHit(reach)`, `this.stompHit(r, topY)`, `this.addCollider(c, dynamic)`, `this.carryPlayer(dx,dy,dz,dyaw)`,
`c.ent.onLand(P)` (called when Leo lands on your collider), `c.surface = 'bounce'` + `launch(P)`,
`P.grab('ride'|'climb'|'pull', controller)` where `controller.control(P, dt, input)` moves Leo every step
(`controller.allowJumpOff`, `controller.jumpOff`, `controller.onRelease(P)`), `P.release()`, `P.bounce(vy)`,
`P.bump(fromPos, {force, up})`, `P.conveyor(vx, vz)` (per-step belt velocity), `P.teleportTo(x,y,z,facing)`,
`P.setScaleTarget(s)`, `P.addAmmo(kind, n)`, `P.giveGloves()`, `game.collectCoin(n, pos)`, `game.rescue(friend)`,
`game.checkpoint(cp)`, `game.piece(p)`, `game.portal(p)`, `game.sfx(name, {pos, vol, pitch})`, `game.fx.*`,
`game.cam.shake(a)`, `game.hitStop(ms)`, `game.after(sec, fn)`, `game.diff`, `spawnCoinBurst(game, pos, n)`.
Hazards never hurt: they call `P.bump(...)` and, for lasers, `this.L.zaps = (this.L.zaps || 0) + 1` so the robot can
assert zero zaps. Critters: subclass or configure `ECritter` (`critter: 'jellyfish'`, `flying: true`, `color`).
Use `rng` (seeded) for any randomness, never `Math.random`.

### 10.3 Robot steps

`test/robot.js` implements walk, jump, drop, bounce, mover/lift, spin, friend, checkpoint, goal, wait. Add handlers
for new mechanics in `test/robot_steps/<world>.js`:
```js
window.__robotSteps.swim = function (s, i) { /* this = robot */ const P = this.P(); let n = 0;
  while (n++ < 60 * 20) { const d = this.dist(s.x, s.z); if (d < 0.6 && Math.abs(P.pos.y - s.y) < 0.6) { this.neutral(); return true; }
    const st = this.stickTo(s.x, s.z, 1); this.setInput(st.x, st.y, { jump: P.pos.y < s.y - 0.2 }); this.step(1); }
  this.fail(i, 'swim timeout at ' + this.where()); };
```
Robot helpers: `this.P()`, `this.dist(x,z)`, `this.stickTo(x,z,mag)`, `this.setInput(mx,my,held)`, `this.walkInput(x,z,held)`,
`this.neutral()`, `this.step(n)`, `this.walk(i,x,z,o)`, `this.jump(i,x,y,z,o)`, `this.fail(i, reason)`, `this.where()`,
`this.falls()`, `this.f0` (falls at the start). The robot steers relative to the **live** camera, so test with the
default follow camera. Every handler must finish or fail within a bounded number of steps.

### 10.4 Models and scenery

Use the `mat(kind, color, opts)` and `geo(kind, ...)` helpers from `03_models.js` (they wrap `Mat`/`Geo` with safe
fallbacks): kinds `plastic | ceramic | metal | jelly | glass | crystal | bubble | neon | fabric | fur | matte | textured`
(`{kind: 'grass'|'dirt'|'rock'|'wood'|'planks'|'bricks'|'metal'|'brushed'|'scales'|'fabric'|'leaves'|'sand'|'candy'|'tiles'|'checker'|'noise'|'stripes'|'dots'|'clouds'|'coral'|'ice'|'crystal'|'carpet'|'marble'|'wall', repeat}`).
`mesh(geo, mat, {pos, rot, scale, static:true})` marks static meshes for merging; `registerScenery('kind', (item, theme) => Object3D)`
adds a prop kind usable through `L.prop('kind', x, y, z, opts)`. Deck looks come from `theme.deck` or the item's `look`.
Everything visible must be built from primitives and procedural textures — no files.

## 11. Cables (phase 5)

`06h_cables.js` adds `cable`, `gloves`, `riser` and `panel` entities plus two builder helpers:
```js
L.cable(id, x, y, z, yaw, reward, o)   // reward: 'coins' | 'friend' | 'rise' | 'bridge' | 'panel'; o: {heavy, wall, target, coins, length, color}
L.buried('f3', x, y, z, yaw)           // a buried friend: creates the friend (buried) and its wire (reward 'friend')
L.ent('gloves', {id, x, y, z})         // power gloves on a pedestal → P.gloves (needed for heavy chains)
L.ent('riser', {group: 'stair1', x, y, z, w, d, h, drop})   // hidden platform that rises when a cable with reward 'rise' and target 'stair1' comes out
L.ent('wallpanel', {id, x, y, z, w, h, th, yaw})            // wall panel torn off by a cable with reward 'panel' and target id
```
`yaw` is the direction Leo pulls toward (away from the socket); for wall sockets it is the wall normal. Leo stands
on the pull line at `socket + dir·(grip + 0.55)`. Route step: `{t:'cable', id}` (robot walks to the grip, holds spin and
pushes the stick away from the socket). `{t:'gloves', id}` walks onto the pedestal. Heavy chains fail the robot step
unless Leo has the gloves, so route the gloves first.


## 12. Controllers in Chrome (how it actually works)

* `Input` polls `navigator.getGamepads()` once per 60 Hz step and merges in the gamepad-like objects
  produced by `HidPads` (WebHID). Each pad gets an `InputPad` record with its rest calibration (first 0.5 s of
  near-centre samples, then slow re-learning while still for 0.8 s and |v| < 0.35), "seen near centre" flags
  per axis, a saved calibration (`Store 'calib'`, keyed by pad id) and `lastChange`.
* The **active pad** is the one whose state most recently *changed* (a new press or a stick deflection that moved
  by > 0.05 beyond the dead zone). Phantom entries with axes pinned at −1 never change, so they never become active
  and their axes never count because they were never seen near centre.
* Presses are latched: the step that polls a new press reports `pressed(action)` once; keyboard keydowns between
  steps are queued so a press is never lost even when several steps run in one frame.
* Unknown layouts (mapping !== 'standard', no calibration) open the setup wizard on their first press; until a
  pad is calibrated its buttons only count as "press any button".
* `HidPads` (01a_hid.js) requests the device from a parent click, sends the Switch handshake / subcommands
  (0x03 full mode, 0x30 player LED, 0x48 rumble) strictly one after another, parses 0x30 full reports and 0x3F
  simple reports, falls back to descriptor-driven parsing for other HID pads, and exposes them as standard pads.
* Title screen notes (`input.uiTitleNotes`) decide between "connect the controller" (Chromium, own window, no working
  pad yet), "save the game file for Chrome" (Chromium inside a cross-origin frame, where WebHID is blocked by
  permissions policy; `GameFile` clones the untouched page, keeps only the two `data-aw` scripts, re-adds the CSP meta
  and hands the HTML to the host's download capability) and "this window can't read game controllers".

## 13. HD pipeline and quality levels

`Gfx` owns the WebGL2 renderer (AgX tone mapping, sRGB output, physically correct lights), the scene, the
`PerspectiveCamera`, the sun (CSM cascades on Ultra/High, one 1024 map on Fast), hemisphere and rim lights, the
procedural sky (Sky addon or gradient/nebula/stars) baked into a PMREM environment, the sea shader (water, lava,
jelly, cloud), soft cloud billboards, instanced ambient particles, god-ray cones, caustics and the sway shaders.
Height fog, aerial perspective and caustics are injected into built-in materials through `onBeforeCompile`
(`Mat.register` / `gfx.setupMaterial`).

`HD` builds the post chain per level: scene pass (half-float, 4× MSAA on Ultra/High) → GTAO (half resolution)
→ SSR (Ultra, themes with `ssr: true`, meshes flagged `userData.ssr`) → UnrealBloom (HDR threshold = 2 × the
theme's value so sunlit white does not glow) → Bokeh (title/intro/finale/victory only) → OutputPass → colour grade
(saturation, contrast, lift/gamma/gain, tint, vignette) → SMAA (FXAA on Fast). Dynamic resolution scales the
composer between 0.6 and 1.0 with hysteresis; after 4 s of slow frames at 0.6 the level steps down once (never up).
A render exception steps down a level and redraws without post; a lost context stores `gfx.quality = fast`, counts
in `sessionStorage` and reloads at most once. Software GPUs (SwiftShader, llvmpipe, Basic Render) force Fast and set
the parent hint. `?gfx=ultra|high|fast` forces a level, `?forcegl=1` disables the software demotion (screenshot
tooling runs on SwiftShader at Ultra).

The CSM addon re-installs stale shader chunks on every `new CSM()`; `awPatchCsmChunks()` grafts only the cascade
selection into the r186 chunks and must run again after each CSM rebuild.

## 14. Audio

`Sound` (00a_audio.js) creates the AudioContext on the parent's first click, with a master → compressor →
destination graph and separate sfx/music buses (a silent constant source keeps the buses alive in Chromium). Every
effect is a short synthesised recipe (`AW_SFX`), rate-limited per name and capped at 24 voices; spatial effects
fall off from 6 m to 40 m and pan by the camera yaw. `Music` composes a deterministic 16-bar tune per world
(`SONGS[id]`, 118 bpm, chord progression + seeded melody/bass/drums/arp) and schedules it with a 0.1 s lookahead;
it ducks under big moments and pauses with the game.


## 15. Galaxy recipes (worlds 6–13)

`04f_galaxies.js` holds `GALAXY_RECIPES` (`{id, name, friends, pieces, vehicle, critter, decor, scale?, secret?,
areas: [['P'|'A', name, top, 'challenge challenge …', skin?], …]}`) and `GalaxyGen(world).build()`:

1. **plan** — one slot per planet rim (4 friends, +1 buried friend on the second planet, 1 piece), per challenge
   (`GX_CHALLENGES[k].f` friends: 2 for hops/walkway/spiral/spiralUp/arena, otherwise 1; 1 piece) and per asteroid;
   friends and pieces are dealt out until the recipe totals match exactly (asserted; `data.counts`).
2. **build** — walks the chain "into the screen" with seeded heading turns; planets are `gxplanet` rounds with
   rim decoration, friends (some in crystal bushes / on crate stacks), a checkpoint arch (areas after the first),
   then the listed challenges built by the 22 builders in `GX_CHALLENGES` (hops, walkway, mover, lift, discs,
   sinkers, jelly, pads, lasers (themed styles), conveyor, vines, button, tele, spiral, spiralUp, floaty, arena,
   camo, updraft (`gxupdraft`), serpent, tentacles, zip).
3. **trail** — a `slide` entity (`topOnly`, `solid:false`, `look:'star'`) from the exit deck to 1 m above the
   next area's rim, with coins along the curve and an open zone over the flight.
4. **finish / finalize** — launch deck + goal planet, one stats section per area, backdrop decor, the
   `chunkmgr` entity that hides far 80 m chunks, `data.areaAt(x, z)` for the HUD slots, and every friend's `.area`.

Portals (worlds 6–12) sit on a little moon reached by a marked 4.0 m hover gap; `game.portal()` stores them in
`Store 'portals'` and three of them unlock the Lost Galaxy (`w.secret`, `lostGalaxyUnlocked()`), which echoes
seven galaxies' skins. Robot steps: `piece`, `portal`, `serpent`, `tentacle`, `camo`, `floaty`, `gxsync`.

## 16. Story builder (worlds 14–17)

`storyLevel(world, kit, (S) => {...})` in `04g_story.js` wraps a `LevelBuilder` with a **kit** (`{id, theme,
deckH, deckKind, deckLook, ladder, slide, lift, bouncer, bumper, fence, arenaLook, backdrop(S)}`) and story helpers:
`deck`, `round`, `wall`, `block`, `ladder` + `climb` (route), `escalator` + `ride`, `cards` + `crossCards`,
`potion`, `ammo`, `lift`, `mover`, `slide`, `cart`, `bouncer`, `tinyDoor`, `floatZone`, `fence`, `arena(x, y, z, r,
bossType, o)` (round floor, bumpers, camera zone, boss entity, locked goal) and the cable sugar (`buried`,
`cable`, `pull`). Mechanics live in `06g_entities_story.js`: `ladder` (camera-frozen stick while climbing, steps
off at the top), `escalator` (sloped carrying ramp), `card` (wobble → flip → back), `potion` (×0.5 / ×1 with the
grow-blocked-under-ceilings rule in the Player), `floatzone`, `ammo` + `EProjectile` (homing throws; `Game.prototype
.spawnProjectile` is installed by `installStoryHooks()`), `EBoss` (sleep → wake → telegraphed shock rings, lobbed
balls, charges, sweeps; `hit(kind)`, `vulnerable(kind)`, `robotHint()`) with Grumbleboom (bumpers → dizzy → spin),
Robo-Vac 9000 (thrown stars into the core), Brrrumble (fireballs melt it) and Tick-Tock (two stars → dizzy → spin).
Robot steps: `ladder`, `escalator`, `cards`, `potion`, `ammo`, `cart`, `boss`.


## 17. Power-up suits (`06i_suits.js`, `03k_models_suits.js`)

Suits are temporary power-ups picked up from a glowing pedestal (`'suit'`), shown as a costume on Leo, and taken
off by a `'suitoff'` pad, any checkpoint (`game.respawn` identity change), the goal, or a level reset. Each suit is
a controller entity (`ESuit` subclass, id `suitctl_<kind>`, `alwaysUpdate`) created on demand by
`suitEntityFor(game, kind)`; `registerSuit(kind, Cls)` registers it as entity type `suit_<kind>`. Player hooks:
`P.wearSuit/removeSuit`, `P.suit`, `P.suitCtl`, and inside `Player.update`: `preUpdate(P, dt, input)` (return
`true` to own the step), `onSpin(P)` (claims the spin press), `overrideHover` + `hover(P, dt, held)` (replaces the
jet-pack hover) and `onLand(P)`. `CONFIG.suits` holds every number. The full API is the comment block at the top
of `06i_suits.js`.

| Suit | World | What it does | Pieces |
|---|---|---|---|
| Dash Booster (`dash`) | Candy Kingdom | spin → horizontal dash (ground or air, one per airtime), smashes `crackwall`s, crosses marked hover gaps | `crackwall` |
| Spring Fists (`fists`) | Starlight Station | spin → auto-aimed spring punch that strikes `target`s (bridge / friend / door / coins) or latches onto `grapple` rings that pull Leo across | `target`, `grapple`, `dome` |
| Octo-Balloon (`balloon`) | Jungle Treetops | hold jump in the air → inflate and rise (no hover budget), release → gentle fall; updrafts and wind gusts push it | hollow-tree shaft, nest |
| Mouse (`mouse`) | Bubble Reef | shrinks Leo to ×0.4: fits through `mousehole`s and rides `mousepipe`s | `mousehole`, `mousepipe` |
| Sponge (`sponge`) | Sunny Island | `puddle` soaks him (slow, heavy: presses `weightpad`s), spin → squeeze squirts water that grows `seedpad` platforms | `puddle`, `weightpad`, `seedpad` |

Builder sugar: `L.suit(id, kind, x, y, z)`, `L.suitoff(x, y, z, r)`, `L.crackwall(...)`, `L.target(...)`,
`L.grapple(...)`, `L.dome(...)` (+ the balloon/mouse/sponge helpers listed in the API block). Route steps
(`test/robot_steps/suits.js`): `suit {id}`, `suitoff {x,y,z}`, `dash {x,y,z,hover:true,id?}`, `fist {id,x,y,z}`,
`grapple {id,x,y,z}`, `float {x,y,z}`, `mousehole {id,x,y,z}`, `soak {id}`, `press {id,x,y,z}`, `squirt {id,x,y,z}`.
Every suit area is a `detour` off the main route that rewards one extra friend and ends on a `suitoff` pad.

## 18. The Crash Site hub, persistence and puzzle-piece walls (`04l_hub.js`, `06j_hub.js`, `03l_models_hub.js`)

* `registerHub({...})` (04_level.js) stores `HUB_WORLD` (index 0, never in `WORLDS`); `game.worldAt(0)` returns it,
  `game.loadHub()` mounts it. The picker shows a home disc first (`.hdisc`, `ICONS.hub`), the pause menu a home button.
* Persistence: `Store 'rescued'` `{[worldId]: {ids, n, colors}}` written in `rescue()`, `Store 'pieces'`
  `{[worldId]: [ids]}` in `piece()`, `Store 'coinsTotal'` throttled in `collectCoin()`; `game.rescuedIn(id)`,
  `game.rescuedTotal()`.
* Hub entities: `hubmgr` (re-reads the Store on every visit and pools up to 48 `hubfriend`s with wander / campfire /
  trampoline / slide / seesaw / swing roles), `gallery` (one frame per world painting `puzzleSvg(id, found, total)`
  or the world disc, slot bubbles in the rescued friends' colours), the coin fountain (`shower` re-armed every 20 s),
  and `parade` (title scene only: rescued friends walk a conga line with balloons; removed by `mountLevel` for play).
* `piecewall`: `L.pieceWall({id, x, y, z, w, h, th, yaw, color, floor})` creates a hidden `piece` plus a wall (or floor
  trapdoor) with a faint jigsaw outline; spin near a face or stomp (floor) cracks and shatters it, the piece pops out.
  Route step `piecewall {id, x, y, z}` (`test/robot_steps/hub.js`). Worlds 1–5 carry 3 pieces each.
* Songs: `SONGS.hub` (slow campfire lullaby). Shots: `node tools/shots.js --hub`.
