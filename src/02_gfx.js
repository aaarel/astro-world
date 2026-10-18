// ───────────────────────────────────────────────────────────────────────────
// 02_gfx.js — Gfx: renderer, scene, camera, lights, CSM shadows, sky + PMREM
//             environment, height fog, sea, clouds, ambient particles, god rays,
//             caustics, sway shaders, reflection probes.
// The post chain / quality logic lives in HD (02b_hd.js). Material factories in Mat (03_materials.js).
// ───────────────────────────────────────────────────────────────────────────

const AW_LEVELS = ['ultra', 'high', 'fast', 'plain'];   // 'plain' = fast settings without the post chain
const AW_SEA_SIZE = 900;

// The CSM addon replaces two core shader chunks with stale copies (missing the r186 iridescence fields and the
// multi-scattering block). We keep the core chunks and graft only the CSM cascade selection into them.
const AW_CHUNKS = { orig: null, patched: false };
function awCaptureChunks() {
  if (!AW_CHUNKS.orig) AW_CHUNKS.orig = { lfb: THREE.ShaderChunk.lights_fragment_begin, lpb: THREE.ShaderChunk.lights_pars_begin };
}
function awPatchCsmChunks() {
  const SC = THREE.ShaderChunk, orig = AW_CHUNKS.orig, csmText = SC.lights_fragment_begin;
  // every `new CSM()` re-installs the addon's stale chunks, so re-patch whenever ours is not in place
  if (!orig || csmText === orig.lfb || csmText === AW_CHUNKS.patchedText) return;
  const csmStart = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && defined( USE_CSM ) && defined( CSM_CASCADES )';
  const csmEnd = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM ) && !defined( CSM_CASCADES )';
  const coreStart = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  const coreEnd = '#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )';
  const a = csmText.indexOf(csmStart), b = csmText.indexOf(csmEnd), c = orig.lfb.indexOf(coreStart), d = orig.lfb.indexOf(coreEnd);
  if (a < 0 || b < 0 || c < 0 || d < 0) { console.warn('[gfx] CSM shader chunk layout changed; keeping the addon version'); AW_CHUNKS.patchedText = csmText; return; }
  const coreBlock = orig.lfb.slice(c, d).replace(coreStart, coreStart + ' && !defined( USE_CSM )');
  SC.lights_fragment_begin = orig.lfb.slice(0, c) + csmText.slice(a, b) + '\n' + coreBlock + orig.lfb.slice(d);
  AW_CHUNKS.patchedText = SC.lights_fragment_begin; AW_CHUNKS.patched = true;
  SC.lights_pars_begin = orig.lpb + '\n#if defined( USE_CSM ) && defined( CSM_CASCADES )\nuniform vec2 CSM_cascades[CSM_CASCADES];\nuniform float cameraNear;\nuniform float shadowFar;\n#endif\n';
}

// ─── GLSL snippets injected into built-in materials (onBeforeCompile) ───
const AW_GLSL = {
  noise: /* glsl */`
float awHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float awNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(awHash(i), awHash(i + vec2(1.0, 0.0)), f.x), mix(awHash(i + vec2(0.0, 1.0)), awHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float awDepthDist(float d, float n, float f) { return n * f / (f - (f - n) * d); }`,
  // world position of the vertex after all displacement (instancing / batching aware)
  worldVertex: /* glsl */`
{
  vec4 awWP = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    awWP = batchingMatrix * awWP;
  #endif
  #ifdef USE_INSTANCING
    awWP = instanceMatrix * awWP;
  #endif
  awWP = modelMatrix * awWP;
  vAwWorldPos = awWP.xyz;
}`,
  fogPars: /* glsl */`
uniform vec4 uAwFog;        // x: fog floor height, y: height falloff, z: height density, w: sun glow amount
uniform vec4 uAwFogSun;     // xyz: direction to the sun (world)
uniform vec3 uAwFogSunColor;`,
  // distance fog + analytic exponential height fog + aerial perspective toward the sun
  fogFrag: /* glsl */`
#ifdef USE_FOG
{
  #ifdef FOG_EXP2
    float awDist = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
    float awDist = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  vec3 awRay = vAwWorldPos - cameraPosition;
  float awLen = max(length(awRay), 1e-3);
  vec3 awDir = awRay / awLen;
  float awB = max(uAwFog.y, 1e-4);
  float awCy = cameraPosition.y - uAwFog.x;
  float awDy = awDir.y;
  float awInt = abs(awDy) > 1e-3 ? (1.0 - exp(-awLen * awDy * awB)) / (awDy * awB) : awLen;
  float awH = 1.0 - exp(-uAwFog.z * min(exp(-awB * awCy), 60.0) * max(awInt, 0.0));
  float awF = clamp(max(awDist, awH), 0.0, 1.0);
  float awSun = pow(max(dot(awDir, uAwFogSun.xyz), 0.0), 8.0) * uAwFog.w;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uAwFogSunColor, awSun), awF);
}
#endif`,
  swayPars: /* glsl */`
uniform vec4 uAwPlayer;   // xyz: player position, w: push radius
uniform vec2 uAwWind;     // wind direction * strength (world xz)
uniform vec4 uAwSway;     // x: amplitude, y: frequency, z: push strength, w: height reference
varying float vAwT;`,
  // wind sway + bend away from the player; tExpr = 0 at the root .. 1 at the tip
  swayVertex: (tExpr) => /* glsl */`
{
  vec4 awBase = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    awBase = instanceMatrix * awBase;
  #endif
  awBase = modelMatrix * awBase;
  float awT = clamp(${tExpr}, 0.0, 1.0);
  vAwT = awT;
  float awPh = awBase.x * 0.37 + awBase.z * 0.23;
  float awW = uAwSway.y;
  vec2 awWind = uAwWind * (0.55 + 0.45 * sin(uAwTime * 1.3 * awW + awPh)) * (0.8 + 0.2 * sin(uAwTime * 2.9 * awW + awPh * 2.1 + awT * 3.0));
  vec2 awAway = awBase.xz - uAwPlayer.xz;
  float awD = length(awAway);
  float awPush = (1.0 - smoothstep(0.0, uAwPlayer.w, awD)) * (1.0 - smoothstep(0.6, 2.4, abs(uAwPlayer.y - awBase.y))) * uAwSway.z;
  vec2 awOff = awWind * awT * awT + (awD > 1e-4 ? awAway / awD : vec2(0.0)) * awPush * awT;
  vec3 awO = vec3(awOff.x, -length(awOff) * 0.4 * awT, awOff.y) * uAwSway.x;
  mat3 awMM = mat3(modelMatrix);
  awO = vec3(dot(awO, awMM[0]), dot(awO, awMM[1]), dot(awO, awMM[2])) / vec3(max(dot(awMM[0], awMM[0]), 1e-6), max(dot(awMM[1], awMM[1]), 1e-6), max(dot(awMM[2], awMM[2]), 1e-6));
  #ifdef USE_INSTANCING
    mat3 awIM = mat3(instanceMatrix);
    awO = vec3(dot(awO, awIM[0]), dot(awO, awIM[1]), dot(awO, awIM[2])) / vec3(max(dot(awIM[0], awIM[0]), 1e-6), max(dot(awIM[1], awIM[1]), 1e-6), max(dot(awIM[2], awIM[2]), 1e-6));
  #endif
  transformed += awO;
}`,
  grassFrag: /* glsl */`
{
  diffuseColor.rgb *= mix(vec3(uAwGrass.x), vec3(1.0), vAwT);
  diffuseColor.rgb *= 0.88 + 0.24 * awNoise(vAwWorldPos.xz * 0.35);
}`,
  macroFrag: /* glsl */`
{
  float awMac = awNoise(vAwWorldPos.xz * 0.045 + 3.1) * 0.6 + awNoise(vAwWorldPos.xz * 0.011 + 9.7) * 0.4;
  diffuseColor.rgb *= 1.0 + (awMac - 0.5) * uAwMacro;
}`,
  leafFrag: /* glsl */`
#if NUM_DIR_LIGHTS > 0
{
  vec3 awV = normalize(vViewPosition);
  vec3 awLd = directionalLights[0].direction;
  float awBack = pow(clamp(-dot(awV, awLd), 0.0, 1.0), 3.0);
  float awThin = 0.5 + 0.5 * clamp(-dot(normal, awLd), 0.0, 1.0);
  reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * awBack * awThin * uAwLeaf.x;
}
#endif`,
  causticsPars: /* glsl */`
uniform vec4 uAwCau;        // x: water level, y: uv scale, z: intensity, w: depth falloff
uniform vec3 uAwCauColor;
uniform sampler2D uAwCauTex;`,
  // animated light web on upward faces below the water level
  causticsFrag: /* glsl */`
if (uAwCau.z > 0.0) {
  float awBelow = 1.0 - smoothstep(uAwCau.x - 0.5, uAwCau.x + 0.05, vAwWorldPos.y);
  if (awBelow > 0.001) {
    vec3 awUpV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float awFace = clamp(dot(normal, awUpV), 0.0, 1.0);
    vec2 awCuv = vAwWorldPos.xz * uAwCau.y;
    float awC1 = texture2D(uAwCauTex, awCuv + vec2(uAwTime * 0.021, uAwTime * 0.017)).r;
    float awC2 = texture2D(uAwCauTex, awCuv * 1.37 + vec2(-uAwTime * 0.019, uAwTime * 0.023)).r;
    float awC = min(awC1, awC2);
    float awFade = exp(-max(uAwCau.x - vAwWorldPos.y, 0.0) * uAwCau.w);
    reflectedLight.directDiffuse += diffuseColor.rgb * uAwCauColor * (awC * awC * 3.0) * awBelow * awFace * awFade;
  }
}`,
};

// ─── gradient / night sky dome (stars, nebula, sun or moon glow) ───
class AwSkyDome {
  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color(0x0b1030) }, uHorizon: { value: new THREE.Color(0x2a4a8a) }, uBottom: { value: new THREE.Color(0x0a0d20) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(0xfff2d0) }, uSunGlow: { value: 1 },
      uStars: { value: 0 }, uTime: { value: 0 },
      uNebCol: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uNebDir: { value: [new THREE.Vector3(1, 0.3, 0), new THREE.Vector3(-0.5, 0.5, 0.7), new THREE.Vector3(0.2, 0.4, -0.9)] },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
varying vec3 vDir;
void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */`
uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor; uniform float uSunGlow, uStars, uTime;
uniform vec4 uNebCol[3]; uniform vec3 uNebDir[3];
varying vec3 vDir;
float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * n3(p); p *= 2.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, uBottom, pow(clamp(-h, 0.0, 1.0), 0.6));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, 64.0) * 1.6 + pow(sd, 6.0) * 0.18 + pow(sd, 2.0) * 0.04) * uSunGlow;
  for (int i = 0; i < 3; i++) {
    if (uNebCol[i].w <= 0.0) continue;
    vec3 nd = normalize(uNebDir[i]);
    float m = pow(max(dot(d, nd), 0.0), 2.5);
    float n = fbm3(d * 3.0 + nd * 2.0 + float(i) * 7.0);
    col += uNebCol[i].rgb * uNebCol[i].w * m * smoothstep(0.42, 0.78, n) * 0.9;
  }
  if (uStars > 0.0 && h > -0.15) {
    vec3 p = d * 110.0; vec3 cell = floor(p); vec3 f = fract(p) - 0.5;
    float r = h3(cell);
    if (r < uStars * 0.22) {
      vec3 off = (vec3(h3(cell + 1.3), h3(cell + 2.7), h3(cell + 5.1)) - 0.5) * 0.6;
      float dd = length(f - off);
      float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 6.0) + r * 40.0);
      float st = smoothstep(0.1, 0.0, dd) * tw * smoothstep(-0.05, 0.2, h);
      col += mix(vec3(1.0, 0.95, 0.9), vec3(0.8, 0.9, 1.0), h3(cell + 9.1)) * st * (0.5 + r * 4.0);
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), this.material);
    this.mesh.scale.setScalar(1000); this.mesh.frustumCulled = false; this.mesh.renderOrder = 900;
    this.mesh.name = 'skyDome'; this.mesh.userData.noProbe = false;
  }
  set(sky, sunDir, sunColor) {
    const u = this.uniforms;
    u.uTop.value.set(sky.top ?? 0x0b1030); u.uHorizon.value.set(sky.horizon ?? 0x2a4a8a); u.uBottom.value.set(sky.bottom ?? 0x0a0d20);
    u.uSunDir.value.copy(sunDir); u.uSunColor.value.set(sunColor); u.uSunGlow.value = sky.glow ?? 1;
    u.uStars.value = sky.stars ? (typeof sky.stars === 'number' ? sky.stars : 1) : 0;
    const neb = Array.isArray(sky.nebula) ? sky.nebula : [];
    for (let i = 0; i < 3; i++) {
      const c = neb[i];
      if (c === undefined) { u.uNebCol.value[i].set(0, 0, 0, 0); continue; }
      const col = new THREE.Color(typeof c === 'object' && c.color !== undefined ? c.color : c);
      u.uNebCol.value[i].set(col.r, col.g, col.b, (typeof c === 'object' && c.strength) || 0.7);
    }
  }
  dispose() { this.material.dispose(); this.mesh.geometry.dispose(); }
}

// ─── Sea: one physical material family with kinds water | lava | jelly | cloud ───
class Sea {
  constructor(gfx, cfg = {}) {
    this.gfx = gfx; this.kind = null; this.level = cfg.level ?? -6; this.mesh = null; this.material = null;
    this.uniforms = {
      uAwSea: { value: new THREE.Vector4(0.08, 0.35, 0.5, 0) },          // uv scale, wave amplitude, wave speed, -
      uAwSeaInfo: { value: new THREE.Vector4(1.4, 0.35, 0.6, 0) },       // foam width, depth colour falloff, alpha edge width, -
      uAwSeaShallow: { value: new THREE.Color(0x4fc3e8) }, uAwSeaDeep: { value: new THREE.Color(0x1d5f9e) },
      uAwSeaGlow: { value: new THREE.Color(0xff6a1a) }, uAwFoamTex: { value: null },
    };
    this.set(cfg);
  }
  static kinds() { return ['water', 'lava', 'jelly', 'cloud']; }
  set(cfg) {
    const kind = Sea.kinds().includes(cfg.kind) ? cfg.kind : 'water';
    if (kind !== this.kind || !this.material) this._build(kind);
    this.level = cfg.level ?? this.level;
    const def = Sea.DEFAULTS[kind];
    this.uniforms.uAwSeaShallow.value.set(cfg.color ?? def.color);
    this.uniforms.uAwSeaDeep.value.set(cfg.deep ?? def.deep);
    this.uniforms.uAwSeaGlow.value.set(cfg.glow ?? def.glow);
    this.uniforms.uAwSea.value.set(cfg.uvScale ?? def.uvScale, cfg.amplitude ?? def.amplitude, cfg.speed ?? def.speed, 0);
    this.mesh.position.y = this.level;
    this.cfg = cfg;
  }
  _build(kind) {
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
    if (this.material) { this.material.dispose(); Mat._all.delete(this.material); this.gfx.materials.delete(this.material); }
    this.kind = kind;
    const lv = Mat.level;
    const segs = lv === 'fast' ? 48 : lv === 'high' ? 96 : 160;
    const geo = new THREE.PlaneGeometry(AW_SEA_SIZE, AW_SEA_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const waves = Tex.sprite('waves');
    this.uniforms.uAwFoamTex.value = Tex.sprite('foam');
    const base = { color: new THREE.Color(0xffffff), normalMap: waves, normalScale: new THREE.Vector2(0.55, 0.55), metalness: 0, envMapIntensity: 1.2 };
    const byKind = {
      water: { roughness: 0.06, transparent: true, opacity: 0.94, clearcoat: lv === 'ultra' ? 0.4 : 0, clearcoatRoughness: 0.1 },
      lava: { roughness: 0.7, emissive: new THREE.Color(0xff5a1a), emissiveIntensity: 1, normalScale: new THREE.Vector2(0.3, 0.3) },
      jelly: { roughness: 0.14, transparent: true, opacity: 0.88, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0.6, sheenColor: new THREE.Color(0xffd0e6), emissive: new THREE.Color(0xff3d80), emissiveIntensity: 0.12 },
      cloud: { roughness: 1, transparent: true, opacity: 0.97, normalScale: new THREE.Vector2(0.2, 0.2), sheen: 0.5, sheenColor: new THREE.Color(0xffffff) },
    };
    const m = Mat.physical(Object.assign(base, byKind[kind]), true);
    const aw = m.userData.aw;
    aw.key = 'sea:' + kind;
    aw.uniforms = Object.assign(aw.uniforms || {}, this.uniforms);
    aw.hook = (shader) => Sea.hook(shader, kind, this.uniforms, this.gfx.U);
    this.gfx.setupMaterial(m);
    this.material = m;
    this.mesh = new THREE.Mesh(geo, m);
    this.mesh.name = 'sea'; this.mesh.layers.set(1); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 10;
    this.gfx.fxGroup.add(this.mesh);
  }
  // shader surgery: animated vertex waves, scrolled dual normal maps, depth based colour / foam / soft edges
  static hook(shader, kind, su, U) {
    for (const k in su) shader.uniforms[k] = su[k];
    shader.uniforms.uAwDepth = U.depth; shader.uniforms.uAwDepthOn = U.depthOn; shader.uniforms.uAwRes = U.res; shader.uniforms.uAwCam = U.cam;
    const def = `#define SEA_${kind.toUpperCase()}\n`;
    shader.vertexShader = def + shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uAwSea;\nvarying float vAwWave;')
      .replace('#include <beginnormal_vertex>', /* glsl */`#include <beginnormal_vertex>
{
  vec3 awP = (modelMatrix * vec4(position, 1.0)).xyz;
  float awS = uAwTime * uAwSea.z, awA = uAwSea.y;
  float c1 = cos(awP.x * 0.35 + awS * 1.9), c2 = cos(awP.z * 0.27 - awS * 1.4), c3 = cos((awP.x + awP.z) * 0.16 + awS * 1.1), c4 = cos((awP.x - awP.z * 0.7) * 0.6 + awS * 2.7);
  float dx = awA * (0.5 * 0.35 * c1 + 0.25 * 0.16 * c3 + 0.1 * 0.6 * c4);
  float dz = awA * (0.35 * 0.27 * c2 + 0.25 * 0.16 * c3 - 0.1 * 0.42 * c4);
  objectNormal = normalize(vec3(-dx, 1.0, -dz));
}`)
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
{
  vec3 awP = (modelMatrix * vec4(position, 1.0)).xyz;
  float awS = uAwTime * uAwSea.z;
  float awWave = sin(awP.x * 0.35 + awS * 1.9) * 0.5 + sin(awP.z * 0.27 - awS * 1.4) * 0.35 + sin((awP.x + awP.z) * 0.16 + awS * 1.1) * 0.25 + sin((awP.x - awP.z * 0.7) * 0.6 + awS * 2.7) * 0.1;
  transformed.y += awWave * uAwSea.y;
  vAwWave = awWave;
}`);
    shader.fragmentShader = def + shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
uniform vec4 uAwSea, uAwSeaInfo; uniform vec3 uAwSeaShallow, uAwSeaDeep, uAwSeaGlow; uniform sampler2D uAwFoamTex;
uniform sampler2D uAwDepth; uniform float uAwDepthOn; uniform vec2 uAwRes, uAwCam;
varying float vAwWave;
float awFoamF = 0.0; float awGlowF = 0.0;`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec2 awWuv = vAwWorldPos.xz * uAwSea.x;
  float awS = uAwTime * uAwSea.z;
  vec3 awN1 = texture2D(normalMap, awWuv + vec2(awS * 0.05, awS * 0.035)).xyz * 2.0 - 1.0;
  vec3 awN2 = texture2D(normalMap, awWuv * 1.9 + vec2(-awS * 0.04, awS * 0.06)).xyz * 2.0 - 1.0;
  vec3 mapN = normalize(vec3(awN1.xy + awN2.xy, awN1.z * awN2.z));
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
}
#endif`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
{
  float awSceneDist = 1e4;
  if (uAwDepthOn > 0.5) { vec2 awSuv = gl_FragCoord.xy / uAwRes; awSceneDist = awDepthDist(texture2D(uAwDepth, awSuv).x, uAwCam.x, uAwCam.y); }
  float awWd = max(awSceneDist - vViewPosition.z, 0.0);
  #if defined(SEA_WATER) || defined(SEA_JELLY)
    float awDeep = 1.0 - exp(-awWd * uAwSeaInfo.y);
    diffuseColor.rgb = mix(uAwSeaShallow, uAwSeaDeep, awDeep);
    vec2 awFuv = vAwWorldPos.xz * uAwSea.x * 2.0;
    float awFn = texture2D(uAwFoamTex, awFuv + vec2(uAwTime * 0.02, -uAwTime * 0.013)).r;
    float awShore = (uAwDepthOn > 0.5) ? (1.0 - smoothstep(0.0, uAwSeaInfo.x, awWd)) : 0.0;
    float awCrest = smoothstep(0.75, 1.2, vAwWave);
    awFoamF = clamp(awShore * 1.3 + awCrest * 0.6, 0.0, 1.0) * smoothstep(0.35, 0.75, awFn + awShore * 0.35);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), awFoamF);
    if (uAwDepthOn > 0.5) diffuseColor.a *= smoothstep(0.0, uAwSeaInfo.z, awWd);
    diffuseColor.a = max(diffuseColor.a, awFoamF);
  #endif
  #ifdef SEA_LAVA
    vec2 awLuv = vAwWorldPos.xz * uAwSea.x;
    float awCr = texture2D(uAwFoamTex, awLuv + vec2(uAwTime * 0.004, uAwTime * 0.003)).r;
    float awCr2 = texture2D(uAwFoamTex, awLuv * 2.3 - vec2(uAwTime * 0.006, 0.0)).r;
    float awCrust = smoothstep(0.38, 0.62, awCr * 0.7 + awCr2 * 0.3);
    diffuseColor.rgb = mix(uAwSeaShallow, uAwSeaDeep, awCrust);
    awGlowF = (1.0 - awCrust) * (0.75 + 0.25 * sin(uAwTime * 2.0 + vAwWorldPos.x * 0.5 + vAwWorldPos.z * 0.3)) + 0.3 * smoothstep(0.6, 1.0, vAwWave) * (1.0 - awCrust);
  #endif
  #ifdef SEA_CLOUD
    vec2 awCuv = vAwWorldPos.xz * uAwSea.x;
    float awCn = texture2D(uAwFoamTex, awCuv + vec2(uAwTime * 0.01, 0.0)).r * 0.6 + texture2D(uAwFoamTex, awCuv * 2.7 - vec2(0.0, uAwTime * 0.008)).r * 0.4;
    diffuseColor.rgb = mix(uAwSeaDeep, uAwSeaShallow, smoothstep(0.3, 0.8, awCn + vAwWave * 0.2));
    diffuseColor.a *= smoothstep(0.2, 0.55, awCn + 0.15);
    if (uAwDepthOn > 0.5) diffuseColor.a *= smoothstep(0.0, uAwSeaInfo.z * 2.0, awWd);
  #endif
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, awFoamF);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef SEA_LAVA\ntotalEmissiveRadiance = uAwSeaGlow * awGlowF * 2.5;\n#endif');
  }
  update(time, dt, follow) {
    // keep the plane under the player on a coarse grid (world-space uvs make the step invisible)
    this.mesh.position.x = Math.round(follow.x / 8) * 8;
    this.mesh.position.z = Math.round(follow.z / 8) * 8;
  }
  rebuild() { const cfg = this.cfg; this.kind = null; this.set(cfg); }
  dispose() {
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
    if (this.material) { this.gfx.materials.delete(this.material); Mat._all.delete(this.material); this.material.dispose(); }
    this.mesh = null; this.material = null;
  }
}
Sea.DEFAULTS = {
  water: { color: 0x4fc3e8, deep: 0x1d5f9e, glow: 0x000000, uvScale: 0.08, amplitude: 0.3, speed: 0.5 },
  lava: { color: 0xffb13a, deep: 0x2a0c08, glow: 0xff5a1a, uvScale: 0.05, amplitude: 0.12, speed: 0.15 },
  jelly: { color: 0xff8fc0, deep: 0xc0307a, glow: 0x000000, uvScale: 0.06, amplitude: 0.5, speed: 0.7 },
  cloud: { color: 0xffffff, deep: 0xb9c9e8, glow: 0x000000, uvScale: 0.03, amplitude: 0.35, speed: 0.25 },
};

// ─── Clouds: soft layered billboard puffs drifting around the player ───
class Clouds {
  constructor(gfx) {
    this.gfx = gfx; this.mesh = null; this.count = 0; this.radius = 170;
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uMap: { value: null }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(0xfff2d0) }, uAmbient: { value: new THREE.Color(0x9fb8d8) }, uRadius: { value: 170 }, uOpacity: { value: 1 },
      uAwDepth: { value: null }, uAwDepthOn: { value: 0 }, uAwRes: { value: new THREE.Vector2(1, 1) }, uAwCam: { value: new THREE.Vector2(0.1, 600) },
    }]);
    // share live uniform objects with the renderer
    this.uniforms.uTime = gfx.U.time; this.uniforms.uAwDepth = gfx.U.depth; this.uniforms.uAwDepthOn = gfx.U.depthOn; this.uniforms.uAwRes = gfx.U.res; this.uniforms.uAwCam = gfx.U.cam;
    this.uniforms.uMap.value = Tex.sprite('puff', 256);
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      vertexShader: /* glsl */`
attribute vec4 aData;   // x: drift speed, y: phase, z: bob amplitude, w: seed
uniform float uTime, uRadius; uniform vec3 uCenter;
varying vec2 vUv; varying float vFade, vViewZ, vSeed; varying vec3 vWorld;
void main() {
  vUv = uv; vSeed = aData.w;
  vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sx = length(vec3(instanceMatrix[0][0], instanceMatrix[1][0], instanceMatrix[2][0]));
  float sy = length(vec3(instanceMatrix[0][1], instanceMatrix[1][1], instanceMatrix[2][1]));
  c.x += uTime * aData.x; c.y += sin(uTime * 0.1 + aData.y) * aData.z;
  vec2 rel = c.xz - uCenter.xz; rel = mod(rel + uRadius, 2.0 * uRadius) - uRadius; c.xz = uCenter.xz + rel;
  vFade = 1.0 - smoothstep(uRadius * 0.7, uRadius * 0.98, max(abs(rel.x), abs(rel.y)));
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 wp = c + right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
  vWorld = wp;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */`
uniform sampler2D uMap; uniform vec3 uSunDir, uSunColor, uAmbient; uniform float uOpacity;
uniform vec3 fogColor; uniform float fogNear, fogFar;
uniform sampler2D uAwDepth; uniform float uAwDepthOn; uniform vec2 uAwRes, uAwCam;
varying vec2 vUv; varying float vFade, vViewZ, vSeed; varying vec3 vWorld;
float awDepthDist(float d, float n, float f) { return n * f / (f - (f - n) * d); }
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vFade * uOpacity;
  if (a < 0.004) discard;
  vec3 toCam = normalize(cameraPosition - vWorld);
  float lit = clamp(0.3 + 0.7 * vUv.y, 0.0, 1.0) * (0.8 + 0.2 * t.r);
  vec3 col = mix(uAmbient, uSunColor, lit);
  float rim = pow(clamp(dot(normalize(uSunDir), -toCam) * 0.5 + 0.5, 0.0, 1.0), 6.0);
  col += uSunColor * rim * 0.35 * (1.0 - t.a);
  float f = smoothstep(fogNear, fogFar * 1.8, vViewZ);
  col = mix(col, fogColor, f * 0.8);
  if (uAwDepthOn > 0.5) { float sd = awDepthDist(texture2D(uAwDepth, gl_FragCoord.xy / uAwRes).x, uAwCam.x, uAwCam.y); a *= smoothstep(0.0, 8.0, sd - vViewZ); }
  gl_FragColor = vec4(col, a * (1.0 - f * 0.5));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.visible = true;
  }
  build(count) {
    count = Math.max(0, Math.round(count));
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh = null; }
    this.count = count;
    if (!count) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, this.material, count);
    const r = new RNG(777), data = new Float32Array(count * 4), m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    let i = 0;
    while (i < count) {
      // a cloud = a cluster of 3..6 puffs
      const n = Math.min(count - i, 3 + r.int(4));
      const cx = (r.next() - 0.5) * 2 * this.radius, cz = (r.next() - 0.5) * 2 * this.radius, cy = 30 + r.next() * 28, speed = 0.4 + r.next() * 0.8, size = 22 + r.next() * 30;
      for (let k = 0; k < n; k++, i++) {
        const w = size * (0.55 + r.next() * 0.7), h = w * (0.45 + r.next() * 0.3);
        pos.set(cx + (r.next() - 0.5) * size * 1.3, cy + (r.next() - 0.5) * size * 0.25, cz + (r.next() - 0.5) * size * 0.6);
        s.set(w, h, 1); m.compose(pos, q, s); mesh.setMatrixAt(i, m);
        data[i * 4] = speed; data[i * 4 + 1] = r.next() * M.TAU; data[i * 4 + 2] = 1 + r.next() * 2; data[i * 4 + 3] = r.next();
      }
    }
    geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 15; mesh.name = 'clouds';
    mesh.castShadow = false; mesh.receiveShadow = false;
    this.mesh = mesh;
    this.gfx.fxGroup.add(mesh);
    mesh.visible = this.visible;
  }
  setVisible(v) { this.visible = !!v; if (this.mesh) this.mesh.visible = this.visible; }
  setLight(sunDir, sunColor, ambient) { this.uniforms.uSunDir.value.copy(sunDir); this.uniforms.uSunColor.value.copy(sunColor); this.uniforms.uAmbient.value.copy(ambient); }
  update(time, follow) { this.uniforms.uCenter.value.copy(follow); }
  dispose() { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); } this.material.dispose(); }
}

// ─── AmbientParticles: instanced billboards; kind drives motion, shape and colour ───
class AmbientParticles {
  constructor(gfx) {
    this.gfx = gfx; this.kind = null; this.mesh = null; this.material = null; this.density = 1;
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(22, 10, 22) }, uSize: { value: 1 },
      uColor: { value: new THREE.Color(0xffffff) }, uColor2: { value: new THREE.Color(0xffffff) }, uOpacity: { value: 1 },
      uAwDepth: { value: null }, uAwDepthOn: { value: 0 }, uAwRes: { value: new THREE.Vector2(1, 1) }, uAwCam: { value: new THREE.Vector2(0.1, 600) },
    }]);
    this.uniforms.uTime = gfx.U.time; this.uniforms.uAwDepth = gfx.U.depth; this.uniforms.uAwDepthOn = gfx.U.depthOn; this.uniforms.uAwRes = gfx.U.res; this.uniforms.uAwCam = gfx.U.cam;
    this.offset = new THREE.Vector3();
  }
  static get KINDS() { return AmbientParticles.DEFS; }
  _material(kind) {
    const def = AmbientParticles.DEFS[kind];
    return new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true,
      blending: def.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      defines: { KIND: def.id },
      vertexShader: /* glsl */`
attribute vec4 aSeed;
uniform float uTime, uSize; uniform vec3 uCenter, uBox;
varying vec2 vUv; varying float vFade, vViewZ; varying vec4 vSeed;
void main() {
  vUv = uv; vSeed = aSeed;
  vec3 p = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sz = length(vec3(instanceMatrix[0][0], instanceMatrix[1][0], instanceMatrix[2][0])) * uSize;
  float t = uTime, ph = aSeed.w * 6.2831853;
  #if KIND == 0
    p += vec3(sin(t * 0.5 + ph) * 1.5, sin(t * 0.3 + ph * 2.0) * 0.8 + t * 0.12, cos(t * 0.4 + ph) * 1.5);
  #elif KIND == 1
    p.y += t * (0.5 + aSeed.x * 0.7); p.x += sin(t * 1.5 + ph) * 0.3; p.z += cos(t * 1.1 + ph) * 0.3;
  #elif KIND == 2
    p.y += t * (0.9 + aSeed.x * 0.9); p.xz += vec2(sin(t * 1.2 + ph), cos(t * 0.9 + ph)) * 0.6;
  #elif KIND == 3
    p.y -= t * (0.7 + aSeed.x * 0.6); p.x += sin(t * 0.8 + ph) * 0.8; p.z += cos(t * 0.6 + ph) * 0.5;
  #elif KIND == 4
    p += vec3(sin(t * 0.7 + ph), sin(t * 0.9 + ph * 1.7), cos(t * 0.8 + ph)) * 0.25;
  #else
    p.y -= t * (0.35 + aSeed.x * 0.3); p.x += sin(t * 0.9 + ph) * 1.2; p.z += cos(t * 0.5 + ph) * 0.6;
  #endif
  vec3 rel = p - uCenter;
  rel = mod(rel + uBox, 2.0 * uBox) - uBox;
  p = uCenter + rel;
  vec3 nrel = abs(rel) / uBox;
  vFade = 1.0 - smoothstep(0.75, 1.0, max(nrel.x, max(nrel.y, nrel.z)));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float rot = 0.0;
  #if KIND == 5
    rot = sin(t * 1.3 + ph) * 0.8;
  #elif KIND == 3
    rot = t * 0.5 + ph;
  #endif
  vec2 q = vec2(position.x * cos(rot) - position.y * sin(rot), position.x * sin(rot) + position.y * cos(rot));
  mv.xy += q * sz;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */`
uniform vec3 uColor, uColor2; uniform float uTime, uOpacity;
uniform vec3 fogColor; uniform float fogNear, fogFar;
uniform sampler2D uAwDepth; uniform float uAwDepthOn; uniform vec2 uAwRes, uAwCam;
varying vec2 vUv; varying float vFade, vViewZ; varying vec4 vSeed;
float awDepthDist(float d, float n, float f) { return n * f / (f - (f - n) * d); }
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = 0.0; vec3 col = uColor;
  #if KIND == 0
    a = pow(max(1.0 - r, 0.0), 2.0) * (0.7 + 0.3 * sin(uTime * 3.0 + vSeed.w * 6.28));
    col = mix(uColor, uColor2, r);
  #elif KIND == 1
    float ring = smoothstep(0.55, 0.8, r) * (1.0 - smoothstep(0.85, 1.0, r));
    float hl = pow(max(1.0 - length(p - vec2(-0.35, 0.35)) * 2.2, 0.0), 2.0);
    a = ring * 0.7 + hl * 0.9 + (1.0 - smoothstep(0.0, 0.8, r)) * 0.08;
    col = mix(uColor, vec3(1.0), hl);
  #elif KIND == 2
    float fl = 0.6 + 0.4 * sin(uTime * (6.0 + vSeed.x * 5.0) + vSeed.w * 6.28);
    a = pow(max(1.0 - r, 0.0), 1.6) * fl;
    col = mix(uColor2, uColor, pow(max(1.0 - r, 0.0), 2.0));
  #elif KIND == 3
    a = (1.0 - smoothstep(0.45, 1.0, r)) * 0.9;
  #elif KIND == 4
    float tw = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * (2.0 + vSeed.x * 4.0) + vSeed.w * 6.28), 3.0);
    float star = pow(max(1.0 - (abs(p.x) + abs(p.y)) * 1.1, 0.0), 2.5);
    a = (star + pow(max(1.0 - r, 0.0), 6.0)) * tw;
    col = mix(uColor, uColor2, vSeed.y);
  #else
    vec2 q = vec2(p.x, p.y * 0.4);
    a = (1.0 - smoothstep(0.45, 1.0, length(q) * 1.6)) * 0.9;
    a *= 0.7 + 0.3 * smoothstep(0.0, 0.1, abs(p.y) - 0.02);
    col = mix(uColor, uColor2, vUv.y);
  #endif
  a *= vFade * uOpacity;
  float f = smoothstep(fogNear, fogFar, vViewZ);
  a *= 1.0 - f * 0.9;
  if (uAwDepthOn > 0.5) { float sd = awDepthDist(texture2D(uAwDepth, gl_FragCoord.xy / uAwRes).x, uAwCam.x, uAwCam.y); a *= smoothstep(0.0, 0.35, sd - vViewZ); }
  if (a < 0.003) discard;
  gl_FragColor = vec4(mix(col, fogColor, f * 0.5), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
  }
  // kind: pollen | bubbles | embers | snow | sparkles | feathers | null
  set(kind, density = this.density) {
    this.density = density;
    const def = AmbientParticles.DEFS[kind];
    this._clear();
    this.kind = def ? kind : null;
    if (!def) return;
    const count = Math.max(0, Math.round(def.count * density));
    if (!count) return;
    this.material = this._material(kind);
    const geo = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, this.material, count);
    const r = new RNG(M.hash('particles:' + kind)), seeds = new Float32Array(count * 4);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const box = def.box;
    for (let i = 0; i < count; i++) {
      p.set((r.next() - 0.5) * 2 * box[0], (r.next() - 0.5) * 2 * box[1], (r.next() - 0.5) * 2 * box[2]);
      const size = def.size[0] + r.next() * (def.size[1] - def.size[0]);
      s.setScalar(size); m.compose(p, q, s); mesh.setMatrixAt(i, m);
      seeds[i * 4] = r.next(); seeds[i * 4 + 1] = r.next(); seeds[i * 4 + 2] = r.next(); seeds[i * 4 + 3] = r.next();
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 20; mesh.name = 'particles:' + kind;
    this.uniforms.uBox.value.set(box[0], box[1], box[2]);
    this.uniforms.uColor.value.set(def.color); this.uniforms.uColor2.value.set(def.color2); this.uniforms.uOpacity.value = def.opacity;
    this.offset.set(0, def.yOffset || 0, 0);
    this.mesh = mesh;
    this.gfx.fxGroup.add(mesh);
  }
  setDensity(d) { if (d !== this.density) this.set(this.kind, d); }
  update(time, follow) { this.uniforms.uCenter.value.copy(follow).add(this.offset); }
  _clear() { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh = null; } if (this.material) { this.material.dispose(); this.material = null; } }
  dispose() { this._clear(); }
}
AmbientParticles.DEFS = {
  pollen: { id: 0, count: 420, size: [0.06, 0.16], box: [22, 9, 22], color: 0xfff1a8, color2: 0xffd34d, opacity: 0.9, additive: true, yOffset: 3 },
  bubbles: { id: 1, count: 260, size: [0.08, 0.26], box: [20, 10, 20], color: 0xbfefff, color2: 0xffffff, opacity: 0.85, additive: false, yOffset: 2 },
  embers: { id: 2, count: 320, size: [0.05, 0.14], box: [22, 10, 22], color: 0xffe08a, color2: 0xff4a1a, opacity: 1, additive: true, yOffset: 3 },
  snow: { id: 3, count: 900, size: [0.07, 0.17], box: [24, 12, 24], color: 0xffffff, color2: 0xffffff, opacity: 0.95, additive: false, yOffset: 5 },
  sparkles: { id: 4, count: 300, size: [0.1, 0.22], box: [22, 9, 22], color: 0xffffff, color2: 0xffe9a8, opacity: 1, additive: true, yOffset: 3 },
  feathers: { id: 5, count: 130, size: [0.25, 0.45], box: [22, 12, 22], color: 0xffffff, color2: 0xe6f0ff, opacity: 0.95, additive: false, yOffset: 5 },
};

// ─── GodRays: a few additive light shafts (billboards along the light direction) ───
class GodRays {
  constructor(gfx) {
    this.gfx = gfx; this.count = 7; this.radius = 34;
    this.uniforms = {
      uTime: gfx.U.time, uCenter: { value: new THREE.Vector3() }, uAxis: { value: new THREE.Vector3(0, -1, 0) }, uLength: { value: 42 }, uRadius: { value: this.radius },
      uColor: { value: new THREE.Color(0xfff2d0) }, uIntensity: { value: 0.14 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: /* glsl */`
attribute vec4 aShaft;   // xyz: top offset from the centre, w: width
uniform vec3 uCenter, uAxis; uniform float uLength, uRadius;
varying vec2 vUv; varying float vFade; varying vec3 vWorld;
void main() {
  vUv = uv;
  vec3 top = uCenter + aShaft.xyz;
  vec2 rel = top.xz - uCenter.xz; rel = mod(rel + uRadius, 2.0 * uRadius) - uRadius; top.xz = uCenter.xz + rel;
  vFade = 1.0 - smoothstep(uRadius * 0.55, uRadius, length(rel));
  vec3 axis = normalize(uAxis);
  vec3 toCam = normalize(cameraPosition - top);
  vec3 right = normalize(cross(axis, toCam));
  vec3 wp = top + axis * (0.5 - position.y) * uLength + right * position.x * aShaft.w;
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
      fragmentShader: /* glsl */`
uniform vec3 uColor, uSunDir; uniform float uIntensity, uTime;
varying vec2 vUv; varying float vFade; varying vec3 vWorld;
void main() {
  float x = vUv.x * 2.0 - 1.0; float t = 1.0 - vUv.y;
  float across = pow(max(1.0 - abs(x), 0.0), 2.0);
  float along = smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.4, 1.0, t));
  float bands = 0.6 + 0.4 * sin(x * 9.0 + uTime * 0.7) * sin(x * 4.0 - uTime * 0.4);
  vec3 toCam = normalize(cameraPosition - vWorld);
  float facing = 0.35 + 0.65 * pow(clamp(dot(-toCam, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  float a = across * along * bands * vFade * uIntensity * facing;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    const shafts = new Float32Array(this.count * 4), r = new RNG(4242);
    for (let i = 0; i < this.count; i++) { shafts[i * 4] = (r.next() - 0.5) * 2 * this.radius; shafts[i * 4 + 1] = 22 + r.next() * 8; shafts[i * 4 + 2] = (r.next() - 0.5) * 2 * this.radius; shafts[i * 4 + 3] = 2.5 + r.next() * 4.5; }
    geo.setAttribute('aShaft', new THREE.InstancedBufferAttribute(shafts, 4));
    this.mesh = new THREE.InstancedMesh(geo, this.material, this.count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.count; i++) this.mesh.setMatrixAt(i, m);
    this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 25; this.mesh.name = 'godRays'; this.mesh.visible = false;
    gfx.fxGroup.add(this.mesh);
    this.enabled = false; this.mode = 'sun';
  }
  // mode 'sun' (shafts along the sun light) or 'shafts' (vertical, underwater)
  set(enabled, { color, intensity, mode } = {}) {
    this.enabled = !!enabled; this.mesh.visible = this.enabled;
    if (color !== undefined) this.uniforms.uColor.value.set(color);
    if (intensity !== undefined) this.uniforms.uIntensity.value = intensity;
    if (mode) this.mode = mode;
  }
  update(time, follow, sunDir) {
    if (!this.enabled) return;
    this.uniforms.uCenter.value.copy(follow);
    this.uniforms.uSunDir.value.copy(sunDir);
    if (this.mode === 'shafts') this.uniforms.uAxis.value.set(0, -1, 0); else this.uniforms.uAxis.value.copy(sunDir).negate();
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); }
}

// ─── Caustics: per-material opt-in (global caustics follow the theme / underwater mode) ───
const Caustics = {
  // material gets its own water level / colour / scale instead of the global ones
  attach(material, { level = 0, color = 0x9fe8ff, intensity = 0.8, scale = 0.12, falloff = 0.1 } = {}) {
    const aw = material.userData.aw || (material.userData.aw = {});
    aw.uniforms = aw.uniforms || {};
    aw.uniforms.uAwCau = { value: new THREE.Vector4(level, scale, intensity, falloff) };
    aw.uniforms.uAwCauColor = { value: new THREE.Color(color) };
    aw.caustics = true;
    if (Mat.gfx) Mat.gfx.setupMaterial(material); else Mat.register(material);
    return material;
  },
  detach(material) { const aw = material.userData.aw; if (aw) { aw.caustics = false; if (Mat.gfx) Mat.gfx.setupMaterial(material); } return material; },
  set(material, { level, color, intensity } = {}) {
    const u = material.userData.aw && material.userData.aw.uniforms;
    if (!u || !u.uAwCau) return;
    if (level !== undefined) u.uAwCau.value.x = level;
    if (intensity !== undefined) u.uAwCau.value.z = intensity;
    if (color !== undefined) u.uAwCauColor.value.set(color);
  },
};

// ─── Gfx ───
class Gfx {
  static get LEVELS() { return AW_LEVELS; }
  static defaultTheme() {
    return {
      sky: { kind: 'sun', elevation: 38, azimuth: 160, turbidity: 2.2, rayleigh: 1.8, mie: 0.004, mieG: 0.8, clouds: 0.35, scale: 0.12, top: 0x0b1030, horizon: 0x2a4a8a, bottom: 0x0a0d20, stars: false, nebula: null, glow: 1 },
      sun: { color: 0xfff2d0, intensity: 4.0 },
      hemi: { sky: 0xbfe4ff, ground: 0x6f6a55, intensity: 0.3 },
      rim: { color: 0x9fd8ff, intensity: 1.2 },
      fog: { color: 0xcfe8ff, near: 40, far: 160, height: null, falloff: 0.07, density: 0.003, sun: 0.6 },
      exposure: 1.0, envIntensity: 0.5,
      sea: null,
      bloom: { strength: 0.55, radius: 0.6, threshold: 0.85 },
      grade: { saturation: 1.22, contrast: 1.08, lift: 0, gamma: 1, gain: 1, tint: 0xffffff, vignette: 0.22 },
      ambient: null, underwater: false, ssr: false, caustics: false, clouds: true, godRays: false, wind: [0.25, 0.1],
    };
  }
  static mergeTheme(theme) {
    const out = Gfx.defaultTheme();
    if (!theme) return out;
    for (const k of Object.keys(theme)) {
      const v = theme[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = Object.assign({}, out[k], v);
      else out[k] = v;
    }
    // top-level shortcuts
    if (theme.stars !== undefined) out.sky.stars = theme.stars;
    if (theme.nebula !== undefined) out.sky.nebula = theme.nebula;
    return out;
  }
  static gpuInfo(renderer) {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || 'unknown');
      const software = /SwiftShader|llvmpipe|Basic Render|Microsoft Basic|Software|softpipe|Mesa OffScreen/i.test(name);
      return { name, software };
    } catch (e) { return { name: 'unknown', software: false }; }
  }

  constructor(canvas, opts = {}) {
    if (HEADLESS) console.warn('[gfx] constructed in headless mode');
    this.canvas = canvas; this.opts = opts; this.disposed = false;
    this.time = 0; this.hint = ''; this.theme = null; this.sea = null; this.csm = null; this.underwater = false;
    this.followPos = new THREE.Vector3(); this.playerRadius = 1.6;
    this.sunDir = new THREE.Vector3(0.3, 0.75, 0.55).normalize();     // direction *to* the sun
    this.lightDir = this.sunDir.clone().negate();                      // direction the light travels (CSM)
    this.rimDir = new THREE.Vector3(-0.4, 0.3, -0.8).normalize();
    this.materials = new window.Set();
    this.ssrSelects = [];
    // shared live uniforms (one object each, referenced by every hooked shader)
    this.U = {
      time: { value: 0 }, player: { value: new THREE.Vector4(0, 0, 0, 1.6) }, wind: { value: new THREE.Vector2(0.25, 0.1) },
      fog: { value: new THREE.Vector4(-2, 0.07, 0.003, 0.6) }, fogSun: { value: new THREE.Vector4(0, 1, 0, 0) }, fogSunColor: { value: new THREE.Color(0xffe0b0) },
      cau: { value: new THREE.Vector4(-1e4, 0.12, 0, 0.1) }, cauColor: { value: new THREE.Color(0x9fe8ff) }, cauTex: { value: null },
      depth: { value: null }, depthOn: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, cam: { value: new THREE.Vector2(0.1, 600) },
    };
    // renderer
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false, alpha: false, depth: true });
    } catch (e) { throw new Error('WebGL could not start: ' + (e && e.message || e)); }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = CONFIG.render.exposure;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x0b1030, 1);
    renderer.info.autoReset = true;
    this.renderer = renderer;
    this.gpu = Gfx.gpuInfo(renderer);
    if (opts.forceSoftware) this.gpu.software = true;
    Tex.setRenderer(renderer);
    this.U.cauTex.value = Tex.sprite('caustics');
    // scene graph
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, 0.1, 600);
    this.camera.layers.enable(1);
    this.camera.position.set(0, 6, 14); this.camera.lookAt(0, 1, 0);
    this.worldGroup = new THREE.Group(); this.worldGroup.name = 'world'; this.scene.add(this.worldGroup);
    this.fxGroup = new THREE.Group(); this.fxGroup.name = 'fx'; this.scene.add(this.fxGroup);
    this.scene.fog = new THREE.Fog(0xcfe8ff, 40, 160);
    this._initLights();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envSky = null; this.envProbe = null;
    this.skyMesh = new Sky(); this.skyMesh.scale.setScalar(2000); this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = 900; this.skyMesh.name = 'sky';
    // overall sky radiance scale (the addon's values are tuned for exposure 0.5)
    const sm = this.skyMesh.material;
    sm.uniforms.uAwSkyScale = { value: 1 };
    sm.fragmentShader = 'uniform float uAwSkyScale;\n' + sm.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * uAwSkyScale, 1.0 );');
    sm.needsUpdate = true;
    this.dome = new AwSkyDome();
    this.scene.add(this.skyMesh); this.scene.add(this.dome.mesh);
    this.sky = { kind: 'sun', mesh: this.skyMesh, dome: this.dome };
    this.bakeGround = new THREE.Mesh(new THREE.CircleGeometry(900, 24), new THREE.MeshBasicMaterial({ color: 0x6f6a55 }));
    this.bakeGround.rotation.x = -Math.PI / 2; this.bakeGround.position.y = -4;
    this.clouds = new Clouds(this);
    this.ambientParticles = new AmbientParticles(this);
    this.godRays = new GodRays(this);
    // quality / post chain (HD picks the level and calls back _applyLevel)
    this.hd = new HD(this, opts);
    Mat.flushPending(this);
    this._bindContextEvents();
    this.applyTheme(opts.theme || Gfx.defaultTheme());
    this.resize();
  }

  _initLights() {
    this.sun = new THREE.DirectionalLight(0xfff2d0, 3.2);
    this.sun.name = 'sun'; this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfe4ff, 0x6f6a55, 0.6); this.hemi.name = 'hemi'; this.scene.add(this.hemi);
    this.rim = new THREE.DirectionalLight(0x9fd8ff, 1.2); this.rim.name = 'rim'; this.rim.castShadow = false;
    this.scene.add(this.rim); this.scene.add(this.rim.target);
  }

  _bindContextEvents() {
    try {
      this.canvas.addEventListener('webglcontextlost', (ev) => this.hd.onContextLost(ev), false);
      this.canvas.addEventListener('webglcontextrestored', () => this.hd.onContextRestored(), false);
    } catch (e) { /* ignore */ }
  }

  // ── materials: CSM + fog + feature hooks ──
  setupMaterial(m) {
    if (!m || !m.isMaterial || m.isShaderMaterial || m.isRawShaderMaterial) return m;
    this.materials.add(m);
    this._applyHooks(m);
    return m;
  }
  _applyHooks(m) {
    const aw = m.userData.aw || (m.userData.aw = {});
    aw.uniforms = aw.uniforms || {};
    aw.hooked = true;
    const lit = !!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);
    if (this.csm && lit) this.csm.setupMaterial(m);
    else if (m.defines) { delete m.defines.USE_CSM; delete m.defines.CSM_CASCADES; delete m.defines.CSM_FADE; }
    const csmHook = this.csm && lit ? m.onBeforeCompile : null;
    const self = this;
    m.onBeforeCompile = function (shader, renderer) {
      if (csmHook) csmHook(shader, renderer);
      self._hookGLSL(shader, m, aw, lit);
    };
    const flags = ['sway', 'grass', 'leaf', 'caustics', 'macro'].map(k => (aw[k] ? 1 : 0)).join('');
    const key = `aw|${this.csm && lit ? this.csm.cascades : 0}|${flags}|${aw.key || ''}`;
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true;
  }
  _hookGLSL(shader, m, aw, lit) {
    const U = this.U;
    shader.uniforms.uAwTime = U.time;
    shader.uniforms.uAwFog = U.fog; shader.uniforms.uAwFogSun = U.fogSun; shader.uniforms.uAwFogSunColor = U.fogSunColor;
    let vpars = 'varying vec3 vAwWorldPos;\nuniform float uAwTime;\n', vbegin = '', vnormal = '';
    let fpars = AW_GLSL.noise + '\nvarying vec3 vAwWorldPos;\nuniform float uAwTime;\n' + AW_GLSL.fogPars + '\n', afterMap = '', afterLights = '';
    if (aw.sway) {
      shader.uniforms.uAwPlayer = U.player; shader.uniforms.uAwWind = U.wind; shader.uniforms.uAwSway = aw.uniforms.uAwSway;
      vpars += AW_GLSL.swayPars; vbegin += AW_GLSL.swayVertex(aw.sway.t || 'uv.y'); fpars += 'varying float vAwT;\n';
    }
    if (aw.grass) {
      shader.uniforms.uAwGrass = aw.uniforms.uAwGrass; fpars += 'uniform vec4 uAwGrass;\n'; afterMap += AW_GLSL.grassFrag;
      vnormal += 'objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), 0.7));\n';
    }
    if (aw.macro) {
      aw.uniforms.uAwMacro = aw.uniforms.uAwMacro || { value: +aw.macro || 0.25 };
      shader.uniforms.uAwMacro = aw.uniforms.uAwMacro; fpars += 'uniform float uAwMacro;\n'; afterMap += AW_GLSL.macroFrag;
    }
    if (lit) {
      shader.uniforms.uAwCau = aw.caustics ? aw.uniforms.uAwCau : U.cau;
      shader.uniforms.uAwCauColor = aw.caustics ? aw.uniforms.uAwCauColor : U.cauColor;
      shader.uniforms.uAwCauTex = U.cauTex;
      fpars += AW_GLSL.causticsPars + '\n'; afterLights += AW_GLSL.causticsFrag;
      if (aw.leaf) { shader.uniforms.uAwLeaf = aw.uniforms.uAwLeaf; fpars += 'uniform vec4 uAwLeaf;\n'; afterLights += AW_GLSL.leafFrag; }
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + vpars)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vnormal)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vbegin)
      .replace('#include <project_vertex>', AW_GLSL.worldVertex + '\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + fpars)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + afterMap)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + afterLights)
      .replace('#include <fog_fragment>', AW_GLSL.fogFrag);
    if (aw.hook) aw.hook(shader, m);
  }
  // add wind sway to any registered material: t = GLSL expression 0 (root) .. 1 (tip)
  addSway(m, { t = 'uv.y', amp = 1, freq = 1, push = 1 } = {}) {
    const aw = m.userData.aw || (m.userData.aw = {});
    aw.uniforms = aw.uniforms || {};
    aw.uniforms.uAwSway = { value: new THREE.Vector4(amp, freq, push, 1) };
    aw.sway = { t };
    m.uniforms = Object.assign(m.uniforms || {}, { uTime: this.U.time, uPlayer: this.U.player, uWind: this.U.wind, uSway: aw.uniforms.uAwSway });
    this.setupMaterial(m);
    return m;
  }
  // instanced grass blades: uv.y = 0 at the root, 1 at the tip
  grassMaterial(o = {}) {
    const m = Mat.physical({ color: Mat.color(o.color ?? 0x6fc85a), roughness: 0.75, metalness: 0, side: THREE.DoubleSide, sheen: Mat.fast ? 0 : 0.35, sheenColor: new THREE.Color(0xc8ff9a), sheenRoughness: 0.8, alphaTest: o.alphaTest ?? 0, map: o.map || null, alphaMap: o.alphaMap || null }, false);
    const aw = m.userData.aw;
    aw.uniforms.uAwGrass = { value: new THREE.Vector4(o.root ?? 0.45, 0, 0, 0) };
    aw.grass = true; aw.key = 'grass';
    return this.addSway(m, { t: o.swayT || 'uv.y', amp: o.amp ?? 0.35, freq: o.freq ?? 1, push: o.push ?? 1 });
  }
  // leaves / canopies: backlit translucency + gentle flutter (pass {height} for whole-tree sway by object height)
  leafMaterial(o = {}) {
    const m = Mat.physical({ color: Mat.color(o.color ?? 0x4fa840), roughness: o.rough ?? 0.6, metalness: 0, side: THREE.DoubleSide, map: o.map || null, alphaMap: o.alphaMap || null, alphaTest: o.alphaTest ?? (o.alphaMap ? 0.5 : 0), sheen: Mat.fast ? 0 : 0.2, sheenColor: new THREE.Color(0xd8ffb0) }, o.hero);
    const aw = m.userData.aw;
    aw.uniforms.uAwLeaf = { value: new THREE.Vector4(o.translucency ?? 0.6, 0, 0, 0) };
    aw.leaf = true; aw.key = 'leaf';
    const t = o.swayT || (o.height ? `position.y / ${(+o.height).toFixed(3)}` : '0.35 + 0.65 * uv.y');
    return this.addSway(m, { t, amp: o.amp ?? 0.18, freq: o.freq ?? 0.8, push: o.push ?? 0.5 });
  }
  // soft contact shadow disc (place it on the ground under the player every frame)
  blobShadow(radius = 0.5, opacity = 0.5) {
    const m = new THREE.MeshBasicMaterial({ map: Tex.sprite('blob', 128), transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
    const mesh = new THREE.Mesh(Geo.plane(radius * 2, radius * 2), m);
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 5; mesh.layers.set(1); mesh.name = 'blobShadow';
    return mesh;
  }

  // ── theme ──
  applyTheme(theme) {
    const T = Gfx.mergeTheme(theme);
    this.theme = T;
    this.U.wind.value.set(T.wind[0], T.wind[1]);
    this._applySky(T);
    this._applyLights(T);
    this._applyFog(T);
    this.renderer.toneMappingExposure = T.exposure * CONFIG.render.exposure;
    this.scene.environmentIntensity = T.envIntensity;
    // sea
    if (T.sea && T.sea.kind) { if (this.sea) this.sea.set(T.sea); else this.sea = new Sea(this, T.sea); }
    else if (this.sea) { this.sea.dispose(); this.sea = null; }
    // caustics (global): below the sea level, tinted by the sea colour
    const cauOn = T.caustics && T.sea;
    this.U.cau.value.set(cauOn ? T.sea.level : -1e4, 0.12, cauOn ? 0.8 : 0, 0.12);
    if (cauOn) this.U.cauColor.value.set(T.sea.color ?? 0x9fe8ff).lerp(new THREE.Color(0xffffff), 0.5);
    // sky effects
    const cfg = CONFIG.render[Mat.level] || CONFIG.render.fast;
    this.clouds.setVisible(T.clouds !== false && !T.underwater);
    this.ambientParticles.set(T.underwater ? 'bubbles' : T.ambient, cfg.particles);
    this.godRays.set(T.godRays && Mat.level !== 'fast', { color: new THREE.Color(T.sun.color).lerp(new THREE.Color(0xffffff), 0.3), intensity: 0.14, mode: 'sun' });
    this.hd.applyTheme(T);
    if (T.underwater) this.setUnderwater(true); else if (this.underwater) this.setUnderwater(false);
    this._bakeSkyEnv();
  }
  _applySky(T) {
    const s = T.sky;
    this.sunDir.setFromSphericalCoords(1, M.deg(90 - (s.elevation ?? 38)), M.deg(s.azimuth ?? 160));
    this.lightDir.copy(this.sunDir).negate();
    this.rimDir.setFromSphericalCoords(1, M.deg(70), M.deg((s.azimuth ?? 160) + 180));
    const sunColor = new THREE.Color(T.sun.color);
    if (s.kind === 'gradient') {
      this.sky.kind = 'gradient';
      this.skyMesh.visible = false; this.dome.mesh.visible = true;
      this.dome.set(s, this.sunDir, sunColor);
    } else {
      this.sky.kind = 'sun';
      this.skyMesh.visible = true; this.dome.mesh.visible = false;
      const u = this.skyMesh.material.uniforms;
      u.turbidity.value = s.turbidity ?? 2.2; u.rayleigh.value = s.rayleigh ?? 1.8; u.mieCoefficient.value = s.mie ?? 0.004; u.mieDirectionalG.value = s.mieG ?? 0.8;
      u.sunPosition.value.copy(this.sunDir);
      u.uAwSkyScale.value = s.scale ?? 0.12;
      u.cloudCoverage.value = Mat.level === 'fast' ? Math.min(s.clouds ?? 0.35, 0.3) : (s.clouds ?? 0.35);
      u.cloudDensity.value = 0.5; u.showSunDisc.value = 1;
    }
    this.clouds.setLight(this.sunDir, sunColor.clone().lerp(new THREE.Color(0xffffff), 0.6), new THREE.Color(T.hemi.sky).lerp(new THREE.Color(T.fog.color), 0.5).multiplyScalar(0.75));
  }
  _applyLights(T) {
    this.sun.color.set(T.sun.color); this.sun.intensity = T.sun.intensity;
    if (this.csm) for (const l of this.csm.lights) { l.color.copy(this.sun.color); l.intensity = this.sun.intensity; }
    this.hemi.color.set(T.hemi.sky); this.hemi.groundColor.set(T.hemi.ground); this.hemi.intensity = T.hemi.intensity;
    this.rim.color.set(T.rim.color); this.rim.intensity = T.rim.intensity;
    this.bakeGround.material.color.set(T.hemi.ground);
  }
  _applyFog(T) {
    const f = T.fog;
    this.scene.fog.color.set(f.color); this.scene.fog.near = f.near; this.scene.fog.far = f.far;
    const height = f.height !== null && f.height !== undefined ? f.height : (T.sea ? T.sea.level + 0.5 : -1);
    this.U.fog.value.set(height, f.falloff ?? 0.07, f.density ?? 0.003, f.sun ?? 0.6);
    this.U.fogSun.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0);
    this.U.fogSunColor.value.set(T.sun.color).lerp(new THREE.Color(f.color), 0.35);
  }
  // bake the sky (plus a ground disc for bounce) into a PMREM used as scene.environment
  _bakeSkyEnv() {
    const skyObj = this.sky.kind === 'gradient' ? this.dome.mesh : this.skyMesh;
    const bake = new THREE.Scene();
    const parent = skyObj.parent, pos = skyObj.position.clone();
    bake.add(skyObj); skyObj.position.set(0, 0, 0); bake.add(this.bakeGround);
    const u = this.skyMesh.material.uniforms, disc = u.showSunDisc.value; u.showSunDisc.value = 0;
    let rt = null;
    try { rt = this.pmrem.fromScene(bake, 0.02, 0.1, 2000); } catch (e) { console.warn('[gfx] sky bake failed', e); }
    u.showSunDisc.value = disc;
    bake.remove(this.bakeGround); if (parent) parent.add(skyObj); skyObj.position.copy(pos);
    if (!rt) return;
    if (this.envSky) this.envSky.dispose();
    this.envSky = rt;
    if (this.envProbe) { this.envProbe.dispose(); this.envProbe = null; }
    this.scene.environment = rt.texture;
  }
  // reflection probe: cube render of the world at `pos` → PMREM → scene.environment (returns the texture)
  bakeProbe(pos, o = {}) {
    const size = o.size || (Mat.level === 'ultra' ? 256 : 128);
    const rt = this._renderCube(pos || this.followPos, size, o);
    if (!rt) return null;
    const pm = this.pmrem.fromCubemap(rt.texture);
    rt.dispose();
    if (this.envProbe) this.envProbe.dispose();
    this.envProbe = pm;
    this.scene.environment = pm.texture;
    return pm.texture;
  }
  // local probe for indoor areas: PMREM texture to assign to material.envMap (radius kept in userData)
  makeLocalProbe(pos, radius = 10, o = {}) {
    const rt = this._renderCube(pos, o.size || 128, o);
    if (!rt) return null;
    const pm = this.pmrem.fromCubemap(rt.texture);
    rt.dispose();
    pm.texture.userData.radius = radius; pm.texture.userData.center = pos.clone();
    pm.texture.userData.dispose = () => pm.dispose();
    return pm.texture;
  }
  _renderCube(pos, size, o = {}) {
    const cubeRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cam = new THREE.CubeCamera(0.5, 500, cubeRT);
    for (const c of cam.children) c.layers.enable(1);
    cam.position.copy(pos);
    const hidden = [];
    this.scene.traverse(obj => { if (obj.visible && (obj.userData.noProbe || (o.hide && o.hide.includes(obj)))) { obj.visible = false; hidden.push(obj); } });
    const prevEnv = this.scene.environment; this.scene.environment = this.envSky ? this.envSky.texture : null;
    const depthOn = this.U.depthOn.value; this.U.depthOn.value = 0;
    this.renderer.shadowMap.needsUpdate = true;
    let ok = true;
    try { cam.update(this.renderer, this.scene); } catch (e) { console.warn('[gfx] probe failed', e); ok = false; }
    this.U.depthOn.value = depthOn; this.scene.environment = prevEnv;
    for (const h of hidden) h.visible = true;
    if (!ok) { cubeRT.dispose(); return null; }
    return cubeRT;
  }

  // ── underwater mode ──
  setUnderwater(on, p = {}) {
    this.underwater = !!on;
    const T = this.theme || Gfx.defaultTheme();
    if (on) {
      const col = new THREE.Color(p.color ?? (T.sea && T.sea.deep) ?? 0x1c6ea8);
      this.scene.fog.color.copy(col); this.scene.fog.near = p.near ?? 2; this.scene.fog.far = p.far ?? 48;
      this.U.fog.value.set(1e4, 0.0001, 0, 0.25);
      this.U.fogSunColor.value.copy(col).lerp(new THREE.Color(0xffffff), 0.3);
      this.renderer.toneMappingExposure = T.exposure * CONFIG.render.exposure * (p.exposure ?? 0.9);
      const level = p.level ?? (T.sea ? T.sea.level : 1e4);
      this.U.cau.value.set(level, 0.1, p.caustics ?? 1.1, 0);
      this.U.cauColor.value.set(p.causticColor ?? 0xbfefff);
      this.clouds.setVisible(false);
      this.ambientParticles.set('bubbles', (CONFIG.render[Mat.level] || CONFIG.render.fast).particles);
      this.godRays.set(Mat.level !== 'fast', { color: col.clone().lerp(new THREE.Color(0xffffff), 0.6), intensity: 0.22, mode: 'shafts' });
      this.hd.setGradeOverride({ tint: col.clone().lerp(new THREE.Color(0xffffff), 0.55).getHex(), wobble: p.wobble ?? 1, vignette: 0.45, saturation: 0.95 });
    } else {
      this._applyFog(T);
      this.renderer.toneMappingExposure = T.exposure * CONFIG.render.exposure;
      const cauOn = T.caustics && T.sea;
      this.U.cau.value.set(cauOn ? T.sea.level : -1e4, 0.12, cauOn ? 0.8 : 0, 0.12);
      this.clouds.setVisible(T.clouds !== false);
      this.ambientParticles.set(T.ambient, (CONFIG.render[Mat.level] || CONFIG.render.fast).particles);
      this.godRays.set(T.godRays && Mat.level !== 'fast', { color: new THREE.Color(T.sun.color).lerp(new THREE.Color(0xffffff), 0.3), intensity: 0.14, mode: 'sun' });
      this.hd.setGradeOverride(null);
    }
  }

  // ── per level (called by HD) ──
  _applyLevel(level) {
    const lv = level === 'plain' ? 'fast' : level;
    Mat.level = lv; Tex.level = lv;
    const cfg = CONFIG.render[lv];
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, cfg.pixelRatio);
    this.renderer.setPixelRatio(this.basePixelRatio);
    this._buildShadows(lv);
    this.clouds.build(lv === 'ultra' ? 96 : lv === 'high' ? 64 : 32);
    if (this.theme) {
      this.ambientParticles.set(this.underwater ? 'bubbles' : this.theme.ambient, cfg.particles);
      this.godRays.set((this.theme.godRays || this.underwater) && lv !== 'fast');
      if (this.sea) this.sea.rebuild();
    }
  }
  _buildShadows(lv) {
    const cfg = CONFIG.render[lv];
    if (this.csm) { this.csm.remove(); this.csm.dispose(); this.csm = null; }
    if (cfg.cascades > 1) {
      awCaptureChunks();
      this.csm = new CSM({ camera: this.camera, parent: this.scene, cascades: cfg.cascades, maxFar: lv === 'ultra' ? 150 : 110, mode: 'practical', shadowMapSize: cfg.shadowSize, shadowBias: -0.00012, lightDirection: this.lightDir.clone(), lightIntensity: this.sun.intensity, lightNear: 1, lightFar: 450, lightMargin: 120 });
      awPatchCsmChunks();
      this.csm.fade = true;
      this.csm.lights.forEach((l, i) => { l.color.copy(this.sun.color); l.shadow.normalBias = 0.025 * (i + 1); l.shadow.radius = 2; l.name = 'csm' + i; });
      this.sun.visible = false;
      this.csm.updateFrustums();
    } else {
      this.sun.visible = true; this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      const c = this.sun.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 180; c.updateProjectionMatrix();
    }
    for (const m of this.materials) this._applyHooks(m);
  }

  // ── per frame ──
  follow(pos) { if (pos) this.followPos.copy(pos); }
  render(dt = 1 / 60, opts = {}) {
    if (this.disposed) return;
    dt = M.clamp(+dt || 0, 0, 0.1);
    this.time += dt; this.U.time.value = this.time;
    const cam = this.camera;
    cam.updateMatrixWorld();
    this.U.cam.value.set(cam.near, cam.far);
    this.skyMesh.position.copy(cam.position); this.dome.mesh.position.copy(cam.position);
    if (this.skyMesh.visible) this.skyMesh.material.uniforms.time.value = this.time * 1000;
    this.dome.uniforms.uTime.value = this.time;
    const f = this.followPos;
    this.U.player.value.set(f.x, f.y, f.z, this.playerRadius);
    if (this.csm) { this.csm.lightDirection.copy(this.lightDir); this.csm.update(); }
    else { this.sun.position.copy(f).addScaledVector(this.sunDir, 60); this.sun.target.position.copy(f); this.sun.target.updateMatrixWorld(); }
    this.rim.position.copy(f).addScaledVector(this.rimDir, 50); this.rim.target.position.copy(f); this.rim.target.updateMatrixWorld();
    if (this.sea) this.sea.update(this.time, dt, f);
    this.clouds.update(this.time, f);
    this.ambientParticles.update(this.time, f);
    this.godRays.update(this.time, f, this.sunDir);
    this.hd.render(dt, opts);
  }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth || 1), h = Math.max(1, this.canvas.clientHeight || window.innerHeight || 1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.csm) this.csm.updateFrustums();
    this.hd.resize(w, h);
  }
  info() {
    const sp = this.hd.passes.scene;
    const i = sp && sp.stats ? sp.stats : this.renderer.info.render;
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    return { gpu: this.gpu.name, software: this.gpu.software, quality: this.hd.quality, level: this.hd.level, fps: Math.round(this.hd.fps), scale: this.hd.scale, width: s.x, height: s.y, drawCalls: i.calls, triangles: i.triangles, frameMs: this.hd.frameMs };
  }

  // ── world warm-up ──
  prepare(group) {
    this.ssrSelects = this.ssrSelects.filter(o => o.parent);
    group.traverse(o => {
      if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.isMaterial && !m.isShaderMaterial && !(m.userData.aw && m.userData.aw.hooked)) this.setupMaterial(m);
      if (o.isMesh && o.userData.ssr && !this.ssrSelects.includes(o)) this.ssrSelects.push(o);
    });
  }
  async compile(group) {
    group = group || this.worldGroup;
    this.prepare(group);
    try {
      if (this.renderer.compileAsync) await this.renderer.compileAsync(group, this.camera, this.scene);
      else this.renderer.compile(group, this.camera, this.scene);
    } catch (e) {
      try { this.renderer.compile(group, this.camera, this.scene); } catch (e2) { console.warn('[gfx] compile failed', e2); }
    }
    this.hd.refreshSSR();
  }
  uploadTextures(group) {
    group = group || this.worldGroup;
    const seen = new window.Set();
    group.traverse(o => {
      if (!o.material) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!m) continue;
        for (const k in m) { const t = m[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { this.renderer.initTexture(t); } catch (e) { /* ignore */ } } }
      }
    });
    return seen.size;
  }

  dispose() {
    this.disposed = true;
    try { this.hd.dispose(); } catch (e) { /* ignore */ }
    if (this.csm) { this.csm.remove(); this.csm.dispose(); this.csm = null; }
    if (this.sea) this.sea.dispose();
    this.clouds.dispose(); this.ambientParticles.dispose(); this.godRays.dispose(); this.dome.dispose();
    this.skyMesh.material.dispose(); this.skyMesh.geometry.dispose();
    if (this.envSky) this.envSky.dispose(); if (this.envProbe) this.envProbe.dispose();
    this.pmrem.dispose();
    try { this.renderer.dispose(); } catch (e) { /* ignore */ }
    if (Mat.gfx === this) Mat.gfx = null;
  }
}
