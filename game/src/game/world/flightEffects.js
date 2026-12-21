// What the flight leaves in the air and on the ground. The session calls these three: once to create
// the effects, at the start of each sortie to clear them, and once a drawn frame with the run as it is.
// Effects only read the run; they never change it.
//
// Every mark is a flat-shaded billow from one instanced mesh (one draw call, 150 at most), built the
// way the ash plume is: smoke trailing from a hurt engine, tyre smoke where the wheels meet a paved
// runway, dust behind wheels rolling fast on gravel, grass, sand or basalt, thin streaks off the wing
// tips under load or near the stall, and grit streaming past inside the plume. Each billow lives in the
// air it was left in (it drifts with the wind), grows and thins out; near the camera it fades, so a
// trail streaming back toward the chase view never curtains the aircraft or the runway ahead.
import * as THREE from '../../../vendor/three.module.min.js';
import { KALDERRA_PALETTE } from '../../4-look-and-originality/terrainAndSkyInOneStyle.js';
import { smokeForDamage } from '../../4-look-and-originality/weatherAndDamageYouCanSee.js';

// Pools: each kind of mark recycles its own slice of the instances, oldest first.
const POOLS = { smoke: [0, 56], ground: [56, 96], tip: [96, 126], ash: [126, 150] };
const TOTAL = 150;
const PREWARM_GAP_SEC = 0.75;
const PAVED = new Set(['asphalt']);
const NO_DUST = new Set(['sea', 'lake', 'river', 'lava', 'forest']);

/** Create the effects for a world (their meshes join world.scene). */
export function createFlightEffects(world) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL), 1);
  alpha.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('fxAlpha', alpha);
  // Marks on the ground pass below the chase camera, never through it: they may come closer before fading.
  const nearMul = new Float32Array(TOTAL).fill(1);
  for (let i = POOLS.ground[0]; i < POOLS.ground[1]; i++) nearMul[i] = 0.35;
  for (let i = POOLS.ash[0]; i < POOLS.ash[1]; i++) nearMul[i] = 0.5;
  geometry.setAttribute('fxNearMul', new THREE.InstancedBufferAttribute(nearMul, 1));
  const near = { value: new THREE.Vector2(6, 18) };
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fxNear = near;
    shader.vertexShader = `attribute float fxAlpha;\nattribute float fxNearMul;\nvarying float vFxAlpha;\nuniform vec2 fxNear;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vec4 fxCentre = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vFxAlpha = fxAlpha * smoothstep(fxNear.x * fxNearMul, fxNear.y * fxNearMul, distance(fxCentre.xyz, cameraPosition));`,
    );
    shader.fragmentShader = `varying float vFxAlpha;\n${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vFxAlpha;');
  };
  material.customProgramCacheKey = () => 'kalderra-flight-effects';
  const mesh = new THREE.InstancedMesh(geometry, material, TOTAL);
  mesh.name = 'flight-effects';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 3;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < TOTAL; i++) {
    mesh.setMatrixAt(i, HIDDEN);
    mesh.setColorAt(i, white);
  }
  world.scene.add(mesh);
  const effects = {
    world, mesh, alpha, near,
    parts: Array.from({ length: TOTAL }, () => ({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), drift: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), age: 0, life: 1, r0: 1, r1: 1, a0: 1, relax: 1, streak: 0 })),
    cursor: { smoke: POOLS.smoke[0], ground: POOLS.ground[0], tip: POOLS.tip[0], ash: POOLS.ash[0] },
    acc: { smoke: 0, wheel: 0, tip: 0, ash: 0 },
    rand: seededRandom(0x6b616c64),
    run: null, events: null, lastRunSec: null, lastEmit: null, lastTips: null,
  };
  return effects;
}

/** A new sortie has begun: clear what the last one left. */
export function resetFlightEffects(effects, run, airframe) {
  for (const part of effects.parts) part.alive = false;
  for (let i = 0; i < TOTAL; i++) {
    effects.mesh.setMatrixAt(i, HIDDEN);
    effects.alpha.array[i] = 0;
  }
  effects.mesh.instanceMatrix.needsUpdate = true;
  effects.alpha.needsUpdate = true;
  effects.rand = seededRandom(0x6b616c64);
  Object.assign(effects.acc, { smoke: 0, wheel: 0, tip: 0, ash: 0 });
  effects.run = run;
  effects.events = run ? run.frameEvents : null;
  effects.lastRunSec = null;
  effects.lastEmit = null;
  effects.lastTips = null;
  effects.anchors = run ? anchorsFor(run, airframe) : null;
  if (effects.anchors) effects.near.value.set(effects.anchors.length * 0.55, effects.anchors.length * 1.7);
}

/** Once a drawn frame; dt is 0 while the game is paused. */
export function animateFlightEffects(effects, run, airframe, dt, timeSec) {
  void timeSec;
  if (run && effects.run !== run) resetFlightEffects(effects, run, airframe);
  if (run && run.flight && effects.anchors) {
    // The simulation's own clock says whether the aircraft has moved since the last drawn frame: the
    // hangar, the debrief and a pause leave it still, a screenshot scene jumps it forward undrawn.
    const simDt = effects.lastRunSec === null ? 0 : run.timeSec - effects.lastRunSec;
    const jumped = effects.lastRunSec === null || simDt > PREWARM_GAP_SEC;
    if (!run.crash) {
      if (jumped) prewarm(effects, run);
      else if (simDt > 0) emit(effects, run, Math.min(simDt, 0.1));
      readEvents(effects, run);
    }
    effects.lastRunSec = run.timeSec;
  }
  if (dt > 0) age(effects, run, Math.min(dt, 0.1));
  draw(effects);
}

// ---- Where the marks come from, in the airframe's own axes (nose -z, right wing +x, up +y). ----

function anchorsFor(run, airframe) {
  const aircraft = run.aircraft;
  const specs = aircraft.specs ?? run.spec;
  const build = aircraft.build ?? {};
  const length = specs.lengthM;
  const span = specs.spanM;
  const chord = specs.wingAreaM2 / span;
  const bodyWidth = length * 0.15;
  const bodyHeight = length * 0.17;
  // Exhausts: just behind each cowl, low on its side, as the airframe builder places the stacks.
  const exhausts = [];
  const props = airframe && airframe.userData.parts ? airframe.userData.parts.props : null;
  const engineWidth = bodyWidth * (build.engines === 2 ? 0.62 : 0.94);
  if (props && props.length > 0) {
    for (const engine of props) exhausts.push(engine.group.position.clone().add(new THREE.Vector3(0, -engineWidth * 0.25, length * 0.1)));
  } else {
    exhausts.push(new THREE.Vector3(0, -engineWidth * 0.25, -length * 0.26));
  }
  // Main wheels: where the tyres touch the ground.
  const gearDrop = 1.25 + length * 0.03;
  const mainZ = build.gear === 'taildragger' ? -length * 0.16 : 0;
  const wheels = [-1, 1].map((side) => new THREE.Vector3(side * bodyWidth * 1.25, -gearDrop + length * 0.04 - length * 0.04, mainZ));
  // Wing tips, at the trailing edge, lifted by the panel's dihedral.
  const wingY = build.wing === 'low' ? -bodyHeight * 0.38 : build.wing === 'parasol' ? bodyHeight * 0.95 : bodyHeight * 0.52;
  const dihedral = build.wing === 'low' ? 0.075 : 0.03;
  const tips = [-1, 1].map((side) => new THREE.Vector3(side * span * 0.5, wingY + Math.sin(dihedral) * span * 0.5, -length * 0.1 - chord * 0.08 + chord * 0.3));
  return { length, scale: length / 12, engineWidth, exhausts, wheels, tips };
}

function toWorld(flight, local, out) {
  return out.copy(local).applyQuaternion(flight.quat).add(flight.pos);
}

// ---- What the run says should be in the air right now. ----

function engineSmoke(run) {
  const flight = run.flight;
  const engine = run.damage && run.damage.parts ? run.damage.parts.engine : null;
  const hurt = engine ? 1 - engine.health : 0;
  const burning = flight.engineOn !== false && flight.fuelL > 0;
  const moving = (flight.read.trueKt ?? 0) > 15 || !flight.onGround;
  if (burning && hurt > 0.01) {
    const smoke = smokeForDamage(engine.health, flight.throttle ?? 0.5);
    // Grey, not black: against the island's warm ground a pale billow reads as smoke, a dark one as a stain.
    smoke.color = new THREE.Color('#d6d3cd').lerp(new THREE.Color('#6a696d'), smoke.dark);
    return smoke;
  }
  if (!burning && moving) return { rate: 12, life: 1.5, a0: 0.3, r0: 0.14, r1: 0.8, color: new THREE.Color('#ece9e2'), rise: 0.2 };
  return null;
}

function emitter(effects, run, out) {
  // A twin trails smoke from its left engine; a single from its nose.
  return toWorld(run.flight, effects.anchors.exhausts[0], out);
}

function smokeVelocity(run, out) {
  // The exhaust is carried a little way with the aircraft, then belongs to the wind.
  const wind = run.env.wind;
  return out.copy(run.flight.vel).sub(wind).multiplyScalar(0.18).add(wind);
}

function prewarm(effects, run) {
  // Lay down the trail the aircraft would have left on its present line, so a frame drawn after a
  // fast-forward shows the smoke it was trailing all along.
  const style = engineSmoke(run);
  effects.lastEmit = emitter(effects, run, new THREE.Vector3());
  effects.lastTips = null;
  if (!style) return;
  const flight = run.flight;
  const wind = run.env.wind;
  const count = Math.min(POOLS.smoke[1] - POOLS.smoke[0], Math.floor(style.rate * style.life));
  const v0 = smokeVelocity(run, V1);
  for (let i = 0; i < count; i++) {
    const age = (i + effects.rand()) / style.rate;
    if (age >= style.life) break;
    const part = spawn(effects, 'smoke');
    // Where the exhaust was `age` seconds ago, then where that billow has drifted since.
    const k = 1.5;
    const decay = (1 - Math.exp(-k * age)) / k;
    part.pos.copy(effects.lastEmit).addScaledVector(flight.vel, -age).addScaledVector(wind, age - decay).addScaledVector(v0, decay);
    part.pos.y += style.rise * age;
    setPuff(effects, part, style, age);
    part.vel.copy(wind).addScaledVector(V2.copy(v0).sub(wind), Math.exp(-k * age));
  }
}

function emit(effects, run, dt) {
  const flight = run.flight;
  const S = effects.anchors.scale;
  // Engine smoke, spread along the path the exhaust took this frame so it reads as one trail.
  const style = engineSmoke(run);
  const here = emitter(effects, run, V3);
  const from = effects.lastEmit ?? V4.copy(here);
  if (style) {
    effects.acc.smoke += style.rate * dt;
    while (effects.acc.smoke >= 1) {
      effects.acc.smoke -= 1;
      const f = effects.rand();
      const part = spawn(effects, 'smoke');
      part.pos.lerpVectors(from, here, f);
      setPuff(effects, part, style, (1 - f) * dt);
      smokeVelocity(run, part.vel);
    }
  } else effects.acc.smoke = 0;
  effects.lastEmit = (effects.lastEmit ?? new THREE.Vector3()).copy(here);

  // Dust behind the wheels rolling fast on an unpaved surface; the brakes throw up more.
  const surface = flight.read.surface;
  const groundKt = flight.read.groundKt ?? 0;
  if (flight.onGround && surface && !PAVED.has(surface) && !NO_DUST.has(surface) && groundKt > 12) {
    const brake = run.stick ? run.stick.brake ?? 0 : 0;
    const k = Math.min(1, (groundKt - 12) / 45) * (1 + 0.8 * brake) * (surface === 'grass' || surface === 'meadow' ? 0.6 : 1);
    effects.acc.wheel += 22 * k * dt;
    while (effects.acc.wheel >= 1) {
      effects.acc.wheel -= 1;
      const wheel = effects.anchors.wheels[effects.rand() < 0.5 ? 0 : 1];
      const part = spawn(effects, 'ground');
      toWorld(flight, wheel, part.pos);
      part.pos.y += 0.2 * S;
      const size = 0.7 + 0.8 * Math.min(1.4, k);
      Object.assign(part, { age: 0, life: 1.3 + 0.6 * k, r0: 0.35 * S, r1: (1.6 + 1.2 * size) * S, a0: 0.65 + 0.25 * Math.min(1, k), relax: 2.2, streak: 0 });
      part.vel.copy(flight.vel).multiplyScalar(0.2);
      part.vel.x += (effects.rand() - 0.5) * 2.5;
      part.vel.z += (effects.rand() - 0.5) * 2.5;
      part.vel.y = 1.2 + effects.rand() * 1.2;
      part.drift.copy(run.env.wind).setY(0.5);
      colorPart(effects, part, dustColor(surface), 0.08);
    }
  } else effects.acc.wheel = 0;

  // Wing-tip streaks: hard pulls and high angles of attack wring the vapour out of the tip vortices.
  const read = flight.read;
  const alphaStallDeg = flight.aero ? (flight.aero.alphaStall * 180) / Math.PI : 14;
  const load = Math.max(clamp01((read.g - 1.45) / 1.0), clamp01((read.aoaDeg - (alphaStallDeg - 4.5)) / 4));
  const tips = effects.anchors.tips.map((tip, i) => toWorld(flight, tip, TIPS[i]));
  if (!flight.onGround && load > 0.02 && (read.trueKt ?? 0) > 30 && effects.lastTips) {
    effects.acc.tip += 26 * dt;
    while (effects.acc.tip >= 1) {
      effects.acc.tip -= 1;
      for (let i = 0; i < 2; i++) {
        const part = spawn(effects, 'tip');
        const prev = effects.lastTips[i];
        V5.copy(tips[i]).sub(prev);
        const lengthM = Math.max(0.5, V5.length() / Math.max(1, dt * 26)) * 1.6;
        part.dir.copy(V5).normalize();
        if (part.dir.lengthSq() < 0.5) part.dir.set(0, 0, 1);
        part.pos.copy(tips[i]).addScaledVector(part.dir, -lengthM * 0.5);
        Object.assign(part, { age: 0, life: 0.55 + 0.3 * load, r0: 0.13 * S, r1: 0.3 * S, a0: 0.35 + 0.5 * load, relax: 4, streak: lengthM });
        part.vel.copy(run.env.wind);
        part.drift.copy(run.env.wind);
        colorPart(effects, part, TIP_WHITE, 0);
      }
    }
  } else effects.acc.tip = 0;
  effects.lastTips = (effects.lastTips ?? [new THREE.Vector3(), new THREE.Vector3()]).map((v, i) => v.copy(tips[i]));

  // Grit inside the plume: standing in the air ahead, it streams past the aircraft as it flies through.
  const ash = run.ash;
  if (ash && (ash.inside || ash.density > 0.05)) {
    const L = effects.anchors.length;
    effects.acc.ash += (18 + 40 * Math.min(1, ash.density)) * dt;
    FORWARD.set(0, 0, -1).applyQuaternion(flight.quat);
    RIGHT.set(1, 0, 0).applyQuaternion(flight.quat);
    UP.set(0, 1, 0).applyQuaternion(flight.quat);
    V5.copy(flight.vel).sub(run.env.wind);
    const airSpeed = V5.length();
    while (effects.acc.ash >= 1) {
      effects.acc.ash -= 1;
      const part = spawn(effects, 'ash');
      part.pos.copy(flight.pos).addScaledVector(FORWARD, L * (0.4 + 1.8 * effects.rand())).addScaledVector(RIGHT, L * (effects.rand() - 0.5) * 2.2).addScaledVector(UP, L * (effects.rand() - 0.35) * 0.9);
      part.dir.copy(V5).normalize();
      if (part.dir.lengthSq() < 0.5) part.dir.copy(FORWARD);
      Object.assign(part, { age: 0, life: 1.1, r0: 0.07 * S, r1: 0.08 * S, a0: 0.8, relax: 4, streak: Math.min(3 * S, 0.045 * airSpeed + 0.4) });
      part.vel.copy(run.env.wind);
      part.drift.copy(run.env.wind).setY(-0.6);
      colorPart(effects, part, ASH_GREY, 0.15);
    }
  } else effects.acc.ash = 0;
}

function readEvents(effects, run) {
  // A frame's events are read once: the runner hands over a new array each simulated frame.
  const events = run.frameEvents;
  if (!events || events === effects.events) return;
  effects.events = events;
  const flight = run.flight;
  const S = effects.anchors.scale;
  for (const event of events) {
    if (event.type !== 'touchdown' && event.type !== 'bounce') continue;
    const surface = event.surface ?? flight.read.surface;
    if (surface && NO_DUST.has(surface)) continue;
    const paved = surface ? PAVED.has(surface) : Boolean(flight.read.runwayId);
    const kt = event.kt ?? flight.read.groundKt ?? 60;
    const k = Math.max(0.45, Math.min(1.6, 0.25 + (event.sinkFpm ?? 0) / 650 + kt / 110));
    const color = paved ? TYRE_SMOKE : dustColor(surface);
    for (const wheel of effects.anchors.wheels) {
      const count = Math.round(3 + 3 * k);
      for (let i = 0; i < count; i++) {
        const part = spawn(effects, 'ground');
        toWorld(flight, wheel, part.pos);
        // The tyre spins up along a short stretch of the runway: spread the puffs back along the roll.
        part.pos.addScaledVector(flight.vel, -i * 0.012);
        part.pos.y += 0.15 * S;
        Object.assign(part, { age: 0, life: 1.8 + 0.8 * k, r0: 0.3 * S, r1: (1.2 + 1.4 * k) * S, a0: paved ? 0.85 : 0.75, relax: 1.3, streak: 0 });
        part.vel.copy(flight.vel).multiplyScalar(0.55);
        part.vel.x += (effects.rand() - 0.5) * 2;
        part.vel.z += (effects.rand() - 0.5) * 2;
        part.vel.y = 0.6 + effects.rand() * 1.0;
        part.drift.copy(run.env.wind).setY(0.35);
        colorPart(effects, part, color, 0.05);
      }
    }
  }
}

// ---- The billows themselves. ----

function spawn(effects, pool) {
  const [lo, hi] = POOLS[pool];
  const index = effects.cursor[pool];
  effects.cursor[pool] = index + 1 >= hi ? lo : index + 1;
  const part = effects.parts[index];
  part.alive = true;
  part.index = index;
  part.streak = 0;
  return part;
}

function setPuff(effects, part, style, age) {
  const S = effects.anchors.scale;
  Object.assign(part, { age, life: style.life, r0: style.r0 * S, r1: style.r1 * S * (0.8 + 0.4 * effects.rand()), a0: style.a0, relax: 1.5, streak: 0 });
  part.drift.copy(effects.run.env.wind);
  part.drift.y += style.rise;
  part.pos.x += (effects.rand() - 0.5) * 0.3 * S;
  part.pos.y += (effects.rand() - 0.5) * 0.3 * S;
  part.pos.z += (effects.rand() - 0.5) * 0.3 * S;
  colorPart(effects, part, style.color, 0.1);
}

function colorPart(effects, part, color, jitter) {
  const shade = 1 + (effects.rand() - 0.5) * 2 * jitter;
  C1.copy(color).multiplyScalar(shade);
  effects.mesh.setColorAt(part.index, C1);
  effects.colorsDirty = true;
}

function age(effects, run, dt) {
  for (const part of effects.parts) {
    if (!part.alive) continue;
    part.age += dt;
    if (part.age >= part.life) {
      part.alive = false;
      continue;
    }
    // Each billow eases from the speed it was thrown at to the air's own drift.
    const blend = 1 - Math.exp(-part.relax * dt);
    part.vel.lerp(part.drift, blend);
    part.pos.addScaledVector(part.vel, dt);
    if (run && run.world && part.index >= POOLS.ground[0] && part.index < POOLS.ground[1]) {
      const floor = run.world.groundAt(part.pos.x, part.pos.z).heightM + radiusOf(part) * 0.45;
      if (part.pos.y < floor) part.pos.y = floor;
    }
  }
}

function radiusOf(part) {
  const t = Math.min(1, part.age / part.life);
  return part.r0 + (part.r1 - part.r0) * Math.sqrt(t);
}

function draw(effects) {
  const { mesh, alpha } = effects;
  for (let i = 0; i < TOTAL; i++) {
    const part = effects.parts[i];
    if (!part.alive) {
      if (alpha.array[i] !== 0) {
        alpha.array[i] = 0;
        mesh.setMatrixAt(i, HIDDEN);
      }
      continue;
    }
    const t = Math.min(1, part.age / part.life);
    const fadeIn = Math.min(1, part.age / 0.08 + 0.25);
    alpha.array[i] = part.a0 * fadeIn * Math.pow(1 - t, 1.4);
    const r = radiusOf(part);
    if (part.streak > 0) {
      Q1.setFromUnitVectors(Z_AXIS, part.dir);
      SCALE.set(r, r, part.streak * 0.5);
    } else {
      // A little turn per billow so neighbouring facets do not line up.
      Q1.setFromAxisAngle(SPIN_AXIS, i * 1.7);
      SCALE.set(r, r * 0.92, r);
    }
    M1.compose(part.pos, Q1, SCALE);
    mesh.setMatrixAt(i, M1);
  }
  mesh.instanceMatrix.needsUpdate = true;
  alpha.needsUpdate = true;
  if (effects.colorsDirty && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
    effects.colorsDirty = false;
  }
}

function dustColor(surface) {
  const palette = KALDERRA_PALETTE;
  const base = palette.runway[surface] ?? palette.ground[surface] ?? '#b8a888';
  // Dust is the ground made pale by the air it hangs in.
  return new THREE.Color(base).lerp(DUST_PALE, surface === 'basalt' ? 0.3 : 0.45);
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const TYRE_SMOKE = new THREE.Color('#f4f1ea');
const TIP_WHITE = new THREE.Color('#ffffff');
const ASH_GREY = new THREE.Color('#4f4842');
const DUST_PALE = new THREE.Color('#e9dcc0');
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const SPIN_AXIS = new THREE.Vector3(0.3, 1, 0.2).normalize();
const FORWARD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const UP = new THREE.Vector3();
const TIPS = [new THREE.Vector3(), new THREE.Vector3()];
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const V4 = new THREE.Vector3();
const V5 = new THREE.Vector3();
const Q1 = new THREE.Quaternion();
const SCALE = new THREE.Vector3();
const M1 = new THREE.Matrix4();
const C1 = new THREE.Color();
