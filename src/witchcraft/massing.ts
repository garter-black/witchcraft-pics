import { DISTRICTS, STATIONS } from "./districts";

/**
 * WORLD SLICE 3 — verticality and interiors.
 *
 * Slice 1 and 2 gave Aphelion eight residents and a rail to reach them, but every district was
 * still a 2-unit plinth: a plate with pickers standing on it. This module is the pure, testable
 * description of what each district IS as a volume — its terrace risers, its enclosing wall, and
 * the height of its crown — so the renderer builds geometry from data and the tests can assert
 * the shape of the city without a GPU.
 *
 * Conventions (these are asserted in tests/world-massing.test.ts, do not change one without the
 * other):
 *  - A district's ENTRANCE faces the crossroads. In three.js `CylinderGeometry` the first vertex of
 *    `thetaStart = 0` sits on +Z, and increasing theta sweeps toward +X, so a bearing computed as
 *    `atan2(dx, dz)` maps directly onto cylinder theta. `entranceOf` therefore returns the bearing
 *    to the crossroads and the wall ring is drawn starting just past the gap.
 *  - Terrace risers never come inside `STATION_RADIUS + 2`, so no model station is ever buried in
 *    a step, and the wall ring never comes inside the risers.
 */

/** The city's threshold — the plaza the spine of Aphelion runs to. Kept for the world's geography. */
export const CROSSROADS: Readonly<{ x: number; z: number }> = { x: 0, z: -48 };

/**
 * The bearing every doorway faces: the offset the world camera arrives from when a district is
 * entered (`travel()` in world.tsx flies to `centre + APPROACH`, looking at `centre`). The first
 * draft faced the doorways at the crossroads instead, and the rendered proof showed why that is
 * wrong — the camera arrives from the south-east, so it was looking at a blank 12–18 unit wall with
 * the door round the far side. The doorway faces the way you walk in.
 */
export const APPROACH: Readonly<{ x: number; z: number }> = { x: 24, z: 36 };

/** Stations sit on a circle of radius 13 around a district centre (see districts.ts). */
export const STATION_RADIUS = 13;

/** Minimum clearance between the outermost riser and a station circle. */
export const TERRACE_CLEARANCE = 2;

export type Riser = { radius: number; height: number };

export type Massing = {
  id: string;
  /** Stepped terrace, outermost and lowest first, innermost and highest last. */
  risers: readonly Riser[];
  /** Radius of the enclosing wall ring. */
  wallRadius: number;
  /** Height of that wall above the plinth. */
  wallHeight: number;
  /** Half-width of the entrance gap, in radians. */
  entranceHalfWidth: number;
  /** Inner radius of the annular gallery roof (the central sky oculus). */
  oculusRadius: number;
  /** Four radial partition wall bearings (radians, atan2(dx, dz)) dividing the gallery into chambers. */
  partitions: readonly [number, number, number, number];
  /** Height of the crown element above the plinth — the district's silhouette. */
  crown: number;
  elevation: number;
};

/**
 * One entry per district in `DISTRICTS`. Written out rather than generated: the crown heights are
 * the city's skyline and are a deliberate choice (the archive at Grimoire is the tallest thing in
 * Aphelion; the transmutation lab is the lowest and widest), not a random field. Every crown is
 * distinct and every one is taller than the old 2-unit plinth by more than an order of magnitude.
 */
export const MASSING: readonly Massing[] = [
  {
    id: "anima",
    risers: [
      { radius: 19.5, height: 0.9 },
      { radius: 18.2, height: 1.6 },
    ],
    wallRadius: 19.8,
    wallHeight: 8,
    entranceHalfWidth: 0.34,
    oculusRadius: 8.5,
    partitions: [1.3963, 2.7925, -1.7453, -0.3491],
    crown: 34,
    elevation: 0,
  },
  {
    id: "nocturne",
    risers: [
      { radius: 19.5, height: 0.8 },
      { radius: 18.2, height: 1.4 },
    ],
    wallRadius: 19.8,
    wallHeight: 7,
    entranceHalfWidth: 0.4,
    oculusRadius: 7.0,
    partitions: [1.3517, 2.8129, -1.863, -0.2557],
    crown: 30,
    elevation: 1.8,
  },
  {
    id: "eidolon",
    risers: [
      { radius: 19.5, height: 1.1 },
      { radius: 18.2, height: 2.1 },
    ],
    wallRadius: 19.8,
    wallHeight: 9,
    entranceHalfWidth: 0.44,
    oculusRadius: 9.5,
    partitions: [1.25, 2.65, -2.05, -0.55],
    crown: 38,
    elevation: 2.8,
  },
  {
    id: "phantasm",
    risers: [
      { radius: 19.5, height: 0.7 },
      { radius: 18.2, height: 1.2 },
    ],
    wallRadius: 19.8,
    wallHeight: 6.5,
    entranceHalfWidth: 0.3,
    oculusRadius: 8.0,
    partitions: [1.2, 2.68, -1.65, -0.15],
    crown: 26,
    elevation: 4.4,
  },
  {
    id: "aevum",
    risers: [
      { radius: 19.5, height: 1.3 },
      { radius: 18.2, height: 2.4 },
    ],
    wallRadius: 19.8,
    wallHeight: 9.5,
    entranceHalfWidth: 0.48,
    oculusRadius: 9.0,
    partitions: [1.2, 2.75, -1.8, -0.3],
    crown: 42,
    elevation: 6.0,
  },
  {
    id: "grimoire",
    risers: [
      { radius: 19.5, height: 1.5 },
      { radius: 18.2, height: 2.8 },
    ],
    wallRadius: 19.8,
    wallHeight: 10,
    entranceHalfWidth: 0.52,
    oculusRadius: 7.5,
    partitions: [1.35, 2.8, -1.85, -0.25],
    crown: 46,
    elevation: 8.0,
  },
];

export const MASSING_BY_ID = new Map(MASSING.map((m) => [m.id, m]));

export function massingFor(id: string): Massing | undefined {
  return MASSING_BY_ID.get(id);
}

export type Entrance = { yaw: number; halfWidth: number };

/** Bearing from a district centre toward the crossroads, in the cylinder-theta convention. */
export function entranceOf(centre: Readonly<{ x: number; z: number; id?: string }>): Entrance {
  const m = massingFor(centre.id ?? "");
  const yaw = Math.atan2(APPROACH.x, APPROACH.z);
  return { yaw, halfWidth: m ? m.entranceHalfWidth : 0.4 };
}

/**
 * The arc of the wall ring that actually stands: it begins just past the entrance gap and runs
 * the solid fraction of the circle. Returned in cylinder-theta coordinates.
 */
export function wallArc(id: string, centre: Readonly<{ x: number; z: number }>): {
  thetaStart: number;
  thetaLength: number;
} {
  const { yaw, halfWidth } = entranceOf(centre);
  // The doorway is centred on the bearing to the crossroads, so the standing arc runs from just
  // past it all the way round to just short of it on the other side. (An earlier draft carried a
  // separate `wallFraction`; it could disagree with the doorway width, which is a wall you cannot
  // walk through, so it was removed — tests/world-massing.test.ts caught it.)
  void id;
  return { thetaStart: yaw + halfWidth, thetaLength: Math.PI * 2 - halfWidth * 2 };
}

/** Fraction of the ring that stands — the complement of the doorway. */
export function solidFraction(id: string): number {
  const m = massingFor(id);
  return 1 - (m ? m.entranceHalfWidth : 0.4) / Math.PI;
}

/** Total height of the tallest point of a district above the plinth top (y = 0). */
export function skyline(id: string): number {
  const m = massingFor(id);
  if (!m) return 0;
  const tallestRiser = m.risers.reduce((h, r) => Math.max(h, r.height), 0);
  return Math.max(tallestRiser, m.wallHeight, m.crown);
}

/** District ids in the order the renderer draws them (same order as DISTRICTS). */
export function massingInCityOrder(): readonly Massing[] {
  return DISTRICTS.map((d) => massingFor(d.id)).filter((m): m is Massing => Boolean(m));
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 4 — THE WALL IS SOLID, THE DOORWAY IS NOT.
 *
 * Slice 3 gave every district an enclosing wall with an entrance gap, but nothing consulted that
 * geometry while walking: `tick()` in world.tsx clamped the camera to the outer bounds of the map
 * and let every other step through. The walls were scenery, so a district's interior was not a
 * place you could be let into or kept out of — you strolled through six feet of stone.
 *
 * `resolveWalk` is the pure rule the renderer applies to each movement step, which makes the
 * property testable without a GPU: a step may not cross a standing arc of a wall ring, and it may
 * cross a doorway. The camera is a disc of `WALK_RADIUS`, not a point, so it stops short of the
 * stone instead of clipping into it.
 *
 * Deliberately NOT here: riser collision (stepping onto the terraces) and roofs. Those change the
 * shape of the city and belong to their own increment; this one only makes the wall mean something.
 * ------------------------------------------------------------------------------------------- */

/** Half-width of the camera's footprint, in world units. */
export const WALK_RADIUS = 0.5;

/** A position on the ground plane. `y` is never part of walking. */
export type Walk = { x: number; z: number };

/** The bearing a district's doorway faces, in the cylinder-theta convention used by the renderer. */
export function doorwayBearing(): number {
  return Math.atan2(APPROACH.x, APPROACH.z);
}

/** Shortest signed angle from `a`, in (-PI, PI]. */
function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * True when a bearing from a district's centre points at standing wall rather than at the gap.
 * `entranceOf` keys the gap off the approach vector, so the bearing is the same for every
 * district; the width of the gap is per-district.
 */
export function isStandingWall(id: string, bearing: number): boolean {
  const m = massingFor(id);
  if (!m) return false;
  return Math.abs(wrapAngle(bearing - doorwayBearing())) > m.entranceHalfWidth;
}

/** Where a point sits on a ring of radius `radius` around a centre, at a given bearing. */
export function onRing(centre: Walk, radius: number, bearing: number): Walk {
  return { x: centre.x + Math.sin(bearing) * radius, z: centre.z + Math.cos(bearing) * radius };
}

/** Segment/circle intersections as parameters t in [0, 1], nearest first. */
function circleCrossings(from: Walk, to: Walk, centre: Walk, radius: number): number[] {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const a = dx * dx + dz * dz;
  if (a === 0) return [];
  const fx = from.x - centre.x;
  const fz = from.z - centre.z;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return [];
  const root = Math.sqrt(disc);
  return [(-b - root) / (2 * a), (-b + root) / (2 * a)].filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q);
}

/**
 * The first parameter along `from -> to` at which the step would cross standing wall, or null.
 * From outside the ring the camera stops at `wallRadius + WALK_RADIUS`; from inside, at
 * `wallRadius - WALK_RADIUS`. The radius is chosen from the side the step starts on so that a
 * step that begins inside is never trapping itself against the outer face.
 */
function wallHit(from: Walk, to: Walk, centre: Walk, m: Massing): number | null {
  const startedInside =
    Math.hypot(from.x - centre.x, from.z - centre.z) < m.wallRadius;
  const radius = startedInside
    ? Math.max(m.wallRadius - WALK_RADIUS, WALK_RADIUS)
    : m.wallRadius + WALK_RADIUS;
  for (const t of circleCrossings(from, to, centre, radius)) {
    const px = from.x + (to.x - from.x) * t;
    const pz = from.z + (to.z - from.z) * t;
    const bearing = Math.atan2(px - centre.x, pz - centre.z);
    if (isStandingWall(m.id, bearing)) return t;
  }
  return null;
}

/** Smallest allowed step from `from` toward `to`: the whole step, or short of the first wall. */
export function resolveWalk(from: Walk, to: Walk): Walk {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length === 0) return { x: to.x, z: to.z };

  let limit = 1;
  for (const d of DISTRICTS) {
    const m = massingFor(d.id);
    if (!m) continue;
    const centre = { x: d.x, z: d.z };
    const hit = wallHit(from, to, centre, m);
    if (hit !== null && hit < limit) limit = hit;
    const pHit = partitionHit(from, to, centre, m);
    if (pHit !== null && pHit < limit) limit = pHit;
  }
  for (const b of GEOGRAPHY_BASINS) {
    const bHit = basinHit(from, to, b);
    if (bHit !== null && bHit < limit) limit = bHit;
  }
  if (limit === 1) return { x: to.x, z: to.z };

  // Back off a fixed 5 cm of travel so repeated blocked steps cannot creep through the stone.
  const stop = Math.max(0, limit - 0.05 / length);
  return { x: from.x + dx * stop, z: from.z + dz * stop };
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 5 — THE GROUND YOU STAND ON (terrain height, and the riser as a stair).
 *
 * Slices 3 and 4 taught the stone to stop you, but the city still had no ground: `Walk` was a
 * point on a single plane and `tick()` held the camera at whatever height it had, so stepping onto
 * a 2.8-unit terrace left the eye 1.7 units above the plaza — you walked up a step and stayed
 * level, sunk to the waist in the riser. The ledger carried it as "riser/terrace collision is still
 * open too — you can walk up a step".
 *
 * This slice makes a terrace a place you stand ON. `groundHeightAt` is the height of the surface
 * under a point: the plinth at 0, then each district's risers stacked the way `massingFor`
 * declares them (outermost lowest, innermost highest). The surface is exactly the geometry — a
 * riser is a vertical face — and the eye is what moves smoothly: `blendEye` is the same rule the
 * renderer steps each frame, so climbing a 1.5-unit riser reads as a big stride up rather than a
 * teleport through stone. Earlier draft ramped the SURFACE across each face; with risers only 1.3
 * units apart the ramps overlapped each other and the middle terrace vanished, which the tests
 * caught. The terrain stays exact and the camera does the smoothing.
 *
 * Deliberately NOT here: roofs, floor plans, and lifting the six districts off their shared plane.
 * Those change the shape of the city and belong to their own increment.
 * ------------------------------------------------------------------------------------------- */

/** Height of the visitor's eye above the ground under their feet, in world units. */
export const EYE_HEIGHT = 1.7;

/** Time constant of the eye's climb, in seconds. ~0.12 s settles a step in about 0.3 s. */
export const EYE_RISE_TAU = 0.12;

/**
 * The height of the walkable surface at `p`.
 *
 * 0 on the plinth, and a district's riser height when the point is inside that riser — the
 * highest covering riser wins, which is what makes the terraces a stair. Exact, not smoothed: the
 * surface IS the geometry, so a test can assert it equals the massing the renderer draws.
 */
export function groundHeightAt(p: Walk): number {
  let best = 0;
  for (const d of DISTRICTS) {
    const m = massingFor(d.id);
    if (!m) continue;
    const t = Math.hypot(p.x - d.x, p.z - d.z);
    for (const r of m.risers) if (t <= r.radius && r.height > best) best = r.height;
  }
  return best;
}

/** Where the visitor's eye sits when standing on the surface at `p`. */
export function eyeAt(p: Walk): number {
  return groundHeightAt(p) + EYE_HEIGHT;
}

/**
 * One frame of the eye climbing toward `target` from `current` — frame-rate independent, and it
 * never overshoots. The renderer applies this to the camera AND its look-target so the pitch does
 * not swing while the eye rises.
 */
export function blendEye(current: number, target: number, dt: number): number {
  if (!(dt > 0) || current === target) return target;
  return current + (target - current) * (1 - Math.exp(-dt / EYE_RISE_TAU));
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 6 — ROOFS AND THE OCULUS GALLERY.
 *
 * Slices 3–5 gave every district a stepped terrace, a solid enclosing wall with a doorway, and a
 * walkable ground height, but looking up inside any district still showed nothing between the wall
 * top and the crown halo 26–46 units above (`no roofs` in TODO 5). A full flat lid would bury the
 * central mast and floating core sculpture (`r <= 4`), so each district is roofed as an annular
 * gallery canopy from `oculusRadius` out to `wallRadius` at `wallHeight`:
 *  - Every model station (`STATION_RADIUS = 13`) and the inner terrace walkway stand under the
 *    gallery roof (`oculusRadius <= 11 < 13 < 19.8`).
 *  - The central court (`r < oculusRadius`, with `oculusRadius >= OCULUS_MIN_RADIUS = 6`) opens as
 *    a sky oculus around the mast and floating sculpture.
 *  - Across the doorway the roof continues at `wallHeight`, forming a lintel above the threshold.
 * ------------------------------------------------------------------------------------------- */

/** Minimum radius of the central oculus so the mast and floating sculpture (r <= 4) clear the roof. */
export const OCULUS_MIN_RADIUS = 6;

/** Minimum radial margin by which the inner oculus edge stays inside the model station ring (r = 13). */
export const ROOF_STATION_MARGIN = 2;

/** Minimum vertical clearance between the visitor's eye on the top terrace and the roof soffit. */
export const MIN_HEADROOM = 3;

export type RoofSpan = {
  innerRadius: number;
  outerRadius: number;
  height: number;
};

/** Radial span and height of a district's annular gallery roof, or null for an unknown id. */
export function roofSpan(id: string): RoofSpan | null {
  const m = massingFor(id);
  if (!m) return null;
  return {
    innerRadius: m.oculusRadius,
    outerRadius: m.wallRadius,
    height: m.wallHeight,
  };
}

/**
 * The ceiling height directly overhead at `p`, or `null` when under open sky.
 *
 * A point is sheltered when it lies inside the annular gallery (`oculusRadius <= r <= wallRadius`)
 * of a district. Outside `wallRadius` and inside the central oculus (`r < oculusRadius`) the sky
 * is open (`null`).
 */
export function ceilingAt(p: Walk): number | null {
  const EPS = 1e-9;
  for (const d of DISTRICTS) {
    const m = massingFor(d.id);
    if (!m) continue;
    const r = Math.hypot(p.x - d.x, p.z - d.z);
    if (r >= m.oculusRadius - EPS && r <= m.wallRadius + EPS) return m.wallHeight;
  }
  return null;
}

/**
 * Vertical clearance between the visitor's eye (`eyeAt(p)`) and the gallery roof at `p`, or `null`
 * when `p` is under open sky.
 */
export function headroomAt(p: Walk): number | null {
  const ceiling = ceilingAt(p);
  if (ceiling === null) return null;
  return ceiling - eyeAt(p);
}


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 7 -- INTERIOR FLOOR PLANS (RADIAL PARTITION WALLS, CHAMBERS, AND CENTRAL ROTUNDA).
 *
 * Slices 3-6 built each district's stepped terraces, solid outer wall with doorway, walkable
 * terrace height, and annular gallery roof with central sky oculus, but left the entire interior
 * undivided ("no floor plans" in TODO 5 bullet 1): the gallery was one continuous ring with no
 * rooms or internal walls.
 *
 * Each district's interior (`r <= wallRadius`) is now organised around its open central sky court
 * (`rotunda`, `r < oculusRadius`) and divided across the roofed gallery (`oculusRadius <= r <=
 * wallRadius`) by four solid radial stone partition walls (`partitions`) into four named chambers:
 *  - `vestibule`: the entrance hall directly inside the doorway (`doorwayBearing()`), leading
 *    straight into the central rotunda;
 *  - `east-wing`: the counter-clockwise gallery chamber;
 *  - `sanctum`: the apse chamber directly across the rotunda from the doorway (`doorwayBearing() + PI`);
 *  - `west-wing`: the clockwise gallery chamber.
 *
 * Every chamber opens onto the central rotunda (`r < oculusRadius`), while walking tangentially
 * between chambers inside the gallery (`oculusRadius <= r <= wallRadius`) is stopped by the solid
 * radial partition walls via `partitionHit` in `resolveWalk`.
 * ------------------------------------------------------------------------------------------- */

/** Thickness of each radial interior partition wall, in world units. */
export const PARTITION_THICKNESS = 0.36;

/** Half-thickness plus walker footprint clearance from a radial partition wall centreline. */
export const PARTITION_CLEARANCE = WALK_RADIUS + PARTITION_THICKNESS / 2;

/** Minimum clearance between any model station pedestal centre (r = 13) and any partition wall. */
export const PARTITION_STATION_CLEARANCE = 0.85;

/** Ordered names of the four annular gallery chambers around each district's central rotunda. */
export const CHAMBER_NAMES = ["vestibule", "east-wing", "sanctum", "west-wing"] as const;

export type ChamberName = (typeof CHAMBER_NAMES)[number];
export type RoomKind = "rotunda" | ChamberName;

export type PartitionWall = {
  bearing: number;
  innerRadius: number;
  outerRadius: number;
  height: number;
  thickness: number;
};

export type ChamberSpan = {
  name: ChamberName;
  startBearing: number;
  endBearing: number;
  innerRadius: number;
  outerRadius: number;
};

export type FloorPlan = {
  id: string;
  rotundaRadius: number;
  wallRadius: number;
  wallHeight: number;
  partitions: readonly PartitionWall[];
  chambers: readonly ChamberSpan[];
};

/** Positive counter-clockwise angle from `fromBearing` to `toBearing` in [0, 2*PI). */
export function ccwAngleDelta(fromBearing: number, toBearing: number): number {
  const twoPi = Math.PI * 2;
  return ((toBearing - fromBearing) % twoPi + twoPi) % twoPi;
}

/** True when `bearing` lies inside the counter-clockwise arc from `startBearing` to `endBearing`. */
export function isInChamberArc(bearing: number, startBearing: number, endBearing: number): boolean {
  return ccwAngleDelta(startBearing, bearing) <= ccwAngleDelta(startBearing, endBearing) + 1e-9;
}

/** Pure architectural floor plan for district `id`, or `null` when unknown. */
export function floorPlanFor(id: string): FloorPlan | null {
  const m = massingFor(id);
  if (!m) return null;
  const [p0, p1, p2, p3] = m.partitions;
  const partitions: PartitionWall[] = m.partitions.map((bearing) => ({
    bearing,
    innerRadius: m.oculusRadius,
    outerRadius: m.wallRadius,
    height: m.wallHeight,
    thickness: PARTITION_THICKNESS,
  }));
  const pairs: [ChamberName, number, number][] = [
    ["vestibule", p3, p0],
    ["east-wing", p0, p1],
    ["sanctum", p1, p2],
    ["west-wing", p2, p3],
  ];
  const chambers: ChamberSpan[] = pairs.map(([name, startBearing, endBearing]) => ({
    name,
    startBearing,
    endBearing,
    innerRadius: m.oculusRadius,
    outerRadius: m.wallRadius,
  }));
  return {
    id: m.id,
    rotundaRadius: m.oculusRadius,
    wallRadius: m.wallRadius,
    wallHeight: m.wallHeight,
    partitions,
    chambers,
  };
}

/**
 * Shortest distance in the ground plane from point `p` to a radial partition segment running from
 * `innerRadius` to `outerRadius` along `bearing` out of `centre`.
 */
export function distanceToPartition(
  p: Walk,
  centre: Walk,
  bearing: number,
  innerRadius: number,
  outerRadius: number,
): number {
  const ux = Math.sin(bearing);
  const uz = Math.cos(bearing);
  const dx = p.x - centre.x;
  const dz = p.z - centre.z;
  const proj = Math.max(innerRadius, Math.min(outerRadius, dx * ux + dz * uz));
  const cx = centre.x + ux * proj;
  const cz = centre.z + uz * proj;
  return Math.hypot(p.x - cx, p.z - cz);
}

/**
 * First parameter `t` in [0, 1] along `from -> to` at which the walker collides with any of a
 * district's radial partition walls, or `null` if clear.
 */
function partitionHit(from: Walk, to: Walk, centre: Walk, m: Massing): number | null {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (dx === 0 && dz === 0) return null;

  let earliest: number | null = null;
  const rMin = m.oculusRadius;
  const rMax = m.wallRadius;
  const pad = PARTITION_CLEARANCE;

  for (const theta of m.partitions) {
    const ux = Math.sin(theta);
    const uz = Math.cos(theta);
    const nx = Math.cos(theta);
    const nz = -Math.sin(theta);

    const fx = from.x - centre.x;
    const fz = from.z - centre.z;
    const tx = to.x - centre.x;
    const tz = to.z - centre.z;

    const d0 = fx * nx + fz * nz;
    const d1 = tx * nx + tz * nz;

    // 1) Crossing the lateral face of the radial wall (|d| = pad, rMin <= s <= rMax).
    const side = d0 >= 0 ? 1 : -1;
    const face = side * pad;
    if (Math.abs(d0) >= pad - 1e-9 && (d1 - face) * side < 0) {
      const t = (face - d0) / (d1 - d0);
      if (t >= 0 && t <= 1) {
        const sx = fx + (tx - fx) * t;
        const sz = fz + (tz - fz) * t;
        const s = sx * ux + sz * uz;
        if (s >= rMin && s <= rMax && (earliest === null || t < earliest)) {
          earliest = t;
        }
      }
    }

    // 2) Approaching the inner pier end cap at r = rMin from the rotunda side.
    const tip = { x: centre.x + ux * rMin, z: centre.z + uz * rMin };
    if (Math.hypot(from.x - tip.x, from.z - tip.z) >= pad - 1e-9) {
      for (const t of circleCrossings(from, to, tip, pad)) {
        if (earliest === null || t < earliest) earliest = t;
      }
    }
  }
  return earliest;
}

/**
 * Named interior room at ground point `p` (`"<districtId>:rotunda"` or `"<districtId>:<chamber>"`),
 * or `null` when `p` is outside every district on the open plaza.
 */
export function roomAt(p: Walk): string | null {
  const EPS = 1e-9;
  for (const d of DISTRICTS) {
    const m = massingFor(d.id);
    if (!m) continue;
    const dx = p.x - d.x;
    const dz = p.z - d.z;
    const r = Math.hypot(dx, dz);
    if (r > m.wallRadius + EPS) continue;
    if (r < m.oculusRadius - EPS) return `${d.id}:rotunda`;
    const bearing = Math.atan2(dx, dz);
    const plan = floorPlanFor(d.id)!;
    for (const c of plan.chambers) {
      if (isInChamberArc(bearing, c.startBearing, c.endBearing)) {
        return `${d.id}:${c.name}`;
      }
    }
    return `${d.id}:vestibule`;
  }
  return null;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 8 â€” TOPOGRAPHY: DISTRICT PLATEAU ELEVATIONS, SLOPED CAUSEWAYS & GEOGRAPHY BASINS.
 *
 * Slices 3â€“7 gave each district stepped terrace risers, an enclosing wall with a doorway, walkable
 * terrace ground, an annular oculus roof, and a 4-chamber interior floor plan, but all six
 * districts still sat on a single flat plane (y = 0) and the paths between them bent across empty
 * floor with no landform behind their shape ("the districts still sit on one plane so the paths
 * still have no geography behind their shape" in TODO 5).
 *
 * Slice 8 lifts the city into progressive stepped plateaus ascending from the threshold sanctum at
 * Anima (elevation 0) through Nocturne (1.8), Eidolon (2.8), Phantasm (4.4), and Aevum (6.0) up to
 * the Living Archive at Grimoire (8.0):
 *  - Every district has a distinct `elevation` on its `Massing` entry (`districtElevation(id)`).
 *  - Each district's octagonal stone plateau (`PLINTH_RADIUS = 21.5`) is joined to the city floor
 *    by a sloped stone causeway ramp (`CAUSEWAYS`, `causewayFor(id)`) aligned with the arrival
 *    approach (`doorwayBearing()`) from `CAUSEWAY_OUTER_RADIUS = 32` (at y = 0) up to
 *    `PLINTH_RADIUS = 21.5` (at `y = m.elevation`).
 *  - Four sunken obsidian basins (`GEOGRAPHY_BASINS`, `basinAt(p)`) occupy the inter-district
 *    chasms; `resolveWalk` stops at `BASIN_CLEARANCE` outside every basin rim, and every resident
 *    patrol loop in `lore.ts` bends around the district walls and basins rather than cutting across
 *    them.
 *  - `groundHeightAt(p)` remains the district-local terrace step height above the plinth (preserving
 *    all Slice 5â€“7 invariants), while `topographyAt(p)` returns the plateau/causeway base elevation
 *    and `worldSurfaceAt(p) = topographyAt(p) + groundHeightAt(p)` drives the 3D scene and camera.
 * ------------------------------------------------------------------------------------------- */

/** Walkable plateau radius of each district's octagonal plinth (enclosing wallRadius = 19.8). */
export const PLINTH_RADIUS = 20.2;

/** Outer radius from a district centre where its sloped approach causeway meets the city floor (y = 0). */
export const CAUSEWAY_OUTER_RADIUS = 25.2;

/** Half-width of each sloped approach causeway ramp, in world units. */
export const CAUSEWAY_HALF_WIDTH = 3.5;

/** Stop margin outside a sunken obsidian basin rim. */
export const BASIN_CLEARANCE = WALK_RADIUS + 0.35;

export type Causeway = {
  id: string;
  start: Walk;
  end: Walk;
  bearing: number;
  length: number;
  halfWidth: number;
  startElevation: number;
  endElevation: number;
};

export type GeographyBasin = {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  depth: number;
};

/** Four sunken obsidian basins in the inter-district voids that shape the city's routes. */
export const GEOGRAPHY_BASINS: readonly GeographyBasin[] = [
  { id: "spine-well", name: "The Spine Well", x: 0, z: -90, radius: 9.0, depth: 2.6 },
  { id: "east-chasm", name: "The East Escarpment Chasm", x: 92, z: -81, radius: 8.5, depth: 2.4 },
  { id: "west-chasm", name: "The West Escarpment Chasm", x: -92, z: -81, radius: 8.5, depth: 2.4 },
  { id: "north-abyss", name: "The Far Turn Abyss", x: 0, z: -178, radius: 10.0, depth: 3.2 },
];

/** Six approach causeways connecting the city floor (y = 0) to each district's plateau along doorwayBearing(). */
export const CAUSEWAYS: readonly Causeway[] = DISTRICTS.map((d) => {
  const m = massingFor(d.id)!;
  const bearing = doorwayBearing();
  const start = onRing(d, CAUSEWAY_OUTER_RADIUS, bearing);
  const end = onRing(d, PLINTH_RADIUS, bearing);
  return {
    id: d.id,
    start,
    end,
    bearing,
    length: CAUSEWAY_OUTER_RADIUS - PLINTH_RADIUS,
    halfWidth: CAUSEWAY_HALF_WIDTH,
    startElevation: 0,
    endElevation: m.elevation,
  };
});

export function causewayFor(id: string): Causeway | null {
  return CAUSEWAYS.find((c) => c.id === id) ?? null;
}

export function districtElevation(id: string): number | null {
  const m = massingFor(id);
  return m ? m.elevation : null;
}

export function worldSkyline(id: string): number {
  const m = massingFor(id);
  return m ? m.elevation + skyline(id) : 0;
}

export function basinAt(p: Walk): GeographyBasin | null {
  for (const b of GEOGRAPHY_BASINS) {
    if (Math.hypot(p.x - b.x, p.z - b.z) <= b.radius + 1e-9) return b;
  }
  return null;
}

function basinHit(from: Walk, to: Walk, b: GeographyBasin): number | null {
  const rStop = b.radius + BASIN_CLEARANCE;
  const dFrom = Math.hypot(from.x - b.x, from.z - b.z);
  const dTo = Math.hypot(to.x - b.x, to.z - b.z);
  if (dFrom < rStop && dTo < dFrom) return 0;
  const ts = circleCrossings(from, to, b, rStop);
  let best: number | null = null;
  for (const t of ts) {
    if (dFrom >= rStop - 1e-6 && dTo < rStop) {
      if (best === null || t < best) best = t;
    }
  }
  return best;
}

/**
 * Base plateau or causeway elevation at `p` above the threshold datum (y = 0):
 *  - `m.elevation` when `p` stands on a district's plateau (`r <= PLINTH_RADIUS`),
 *  - linearly interpolated along a district's sloped approach causeway (`PLINTH_RADIUS <= s <= CAUSEWAY_OUTER_RADIUS`,
 *    `|perp| <= CAUSEWAY_HALF_WIDTH`),
 *  - `0` on the open city floor.
 */
export function topographyAt(p: Walk): number {
  const bearing = doorwayBearing();
  const ux = Math.sin(bearing);
  const uz = Math.cos(bearing);
  let best = 0;
  for (const d of DISTRICTS) {
    const m = massingFor(d.id);
    if (!m || m.elevation <= 0) continue;
    const dx = p.x - d.x;
    const dz = p.z - d.z;
    const r = Math.hypot(dx, dz);
    if (r <= PLINTH_RADIUS + 1e-9) {
      if (m.elevation > best) best = m.elevation;
      continue;
    }
    const s = dx * ux + dz * uz;
    const perp = Math.abs(dx * uz - dz * ux);
    if (s >= PLINTH_RADIUS && s <= CAUSEWAY_OUTER_RADIUS && perp <= CAUSEWAY_HALF_WIDTH + 1e-9) {
      const t = (CAUSEWAY_OUTER_RADIUS - s) / (CAUSEWAY_OUTER_RADIUS - PLINTH_RADIUS);
      const h = m.elevation * Math.max(0, Math.min(1, t));
      if (h > best) best = h;
    }
  }
  return best;
}

/** True 3D walkable surface elevation at `p` (district plateau/causeway + terrace riser height). */
export function worldSurfaceAt(p: Walk): number {
  return topographyAt(p) + groundHeightAt(p);
}

/** Visitor eye height in 3D world space when standing at `p`. */
export function worldEyeAt(p: Walk): number {
  return worldSurfaceAt(p) + EYE_HEIGHT;
}

/** Gallery roof ceiling height in 3D world space at `p`, or null under open sky. */
export function worldCeilingAt(p: Walk): number | null {
  const c = ceilingAt(p);
  return c === null ? null : topographyAt(p) + c;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 11 — DISTRICTS FOR THE TWO STANDING PLACES (Threshold & Crossroads).
 *
 * The six tool districts sit on elevated plateaus with walled interiors and gallery roofs, while
 * the two civic standing places — The Threshold (Obsidian Gatehouse at (16, -14)) and The
 * Crossroads (Compass Rotunda at (0, -48)) — anchor the open city floor (elevation 0).
 *
 * `STANDING_MASSING` describes each standing place's open-sky colonnade ring, twin/cardinal
 * pylons, lintel arch, and crown halo so `world.tsx` builds their 3D architecture from pure data
 * and unit tests can verify their geometry without changing `MASSING`, `groundHeightAt`,
 * `roomAt`, `headroomAt`, or `resolveWalk`.
 * ------------------------------------------------------------------------------------------- */

export type StandingMassing = {
  id: "threshold" | "crossroads";
  name: string;
  centre: Walk;
  ringRadius: number;
  pylonSpan: number;
  pylonHeight: number;
  lintelHeight: number;
  crown: number;
  elevation: number;
};

export const STANDING_MASSING: readonly StandingMassing[] = [
  {
    id: "threshold",
    name: "Threshold",
    centre: { x: 16, z: -14 },
    ringRadius: 11.5,
    pylonSpan: 8.5,
    pylonHeight: 16,
    lintelHeight: 17.5,
    crown: 22,
    elevation: 0,
  },
  {
    id: "crossroads",
    name: "Crossroads",
    centre: { x: 0, z: -48 },
    ringRadius: 14.0,
    pylonSpan: 10.5,
    pylonHeight: 14,
    lintelHeight: 15.5,
    crown: 24,
    elevation: 0,
  },
] as const;

export const STANDING_MASSING_BY_ID = new Map(
  STANDING_MASSING.map((m) => [m.id, m]),
);

export function standingMassingFor(id: string | null | undefined): StandingMassing | null {
  if (!id) return null;
  return STANDING_MASSING_BY_ID.get(id as "threshold" | "crossroads") ?? null;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 12 — THE WALK: 3D WAYSTONE OBELISK & LANTERN RING MASSING.
 *
 * Each of the 8 field waystones (`WAYSTONES` in `lore.ts`) stands on walkable ground outside
 * standing walls and sunken basins, with its base anchored to `worldSurfaceAt({ x, z })` so
 * causeway waystones rise with the sloped stone ramps.
 * ------------------------------------------------------------------------------------------- */

import { CONSTELLATIONS,
  PILGRIMAGES,
  WEATHER_STATES,
  type AtmospherePhenomenon, COURIER_RELAYS, WAYSTONES } from "./lore";

export type WaystoneMassing = {
  id: string;
  code: string;
  title: string;
  centre: Walk;
  surfaceElevation: number;
  plinthRadius: number;
  obeliskHeight: number;
  haloRadius: number;
  tint: number;
};

export const WAYSTONE_MASSING: readonly WaystoneMassing[] = WAYSTONES.map((w) => {
  const centre = { x: w.x, z: w.z };
  return {
    id: w.id,
    code: w.code,
    title: w.title,
    centre,
    surfaceElevation: worldSurfaceAt(centre),
    plinthRadius: 1.35,
    obeliskHeight: 4.4,
    haloRadius: 0.95,
    tint: w.tint,
  };
});

export const WAYSTONE_MASSING_BY_ID = new Map(
  WAYSTONE_MASSING.map((m) => [m.id, m]),
);

export function waystoneMassingFor(id: string | null | undefined): WaystoneMassing | null {
  if (!id) return null;
  return WAYSTONE_MASSING_BY_ID.get(id) ?? null;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 13 — INTER-DISTRICT COURIER PYRES & 3D STATION PREVIEW PLATES ON APPROACH.
 *
 * 1. Each of the 8 courier relays (`COURIER_RELAYS`) places a twin-pillar brass handoff pyre on
 *    walkable ground at `relay.rendezvous`, anchored to `worldSurfaceAt(rendezvous)`.
 * 2. Each of the 38 model stations (`STATIONS`) mounts a 3D floating preview plate oriented
 *    inward toward its parent district centre (`yaw = atan2(d.x - s.x, d.z - s.z)`), plus a
 *    deterministic approach test (`nearestApproachStation`, `STATION_APPROACH_REACH = 9.5`) so
 *    walking up to any station on foot surfaces its holographic spec plate and workbench action.
 * ------------------------------------------------------------------------------------------- */

export type CourierRelayMassing = {
  id: string;
  code: string;
  title: string;
  fromDistrict: string;
  toDistrict: string;
  sender: string;
  receiver: string;
  centre: Walk;
  surfaceElevation: number;
  plinthRadius: number;
  pillarHeight: number;
  haloRadius: number;
  tint: number;
};

export const COURIER_RELAY_MASSING: readonly CourierRelayMassing[] = COURIER_RELAYS.map((r) => {
  const centre = { x: r.rendezvous.x, z: r.rendezvous.z };
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    fromDistrict: r.fromDistrict,
    toDistrict: r.toDistrict,
    sender: r.sender,
    receiver: r.receiver,
    centre,
    surfaceElevation: worldSurfaceAt(centre),
    plinthRadius: 1.15,
    pillarHeight: 3.4,
    haloRadius: 0.85,
    tint: r.tint,
  };
});

export const COURIER_RELAY_MASSING_BY_ID = new Map(
  COURIER_RELAY_MASSING.map((m) => [m.id, m]),
);

export function courierRelayMassingFor(id: string | null | undefined): CourierRelayMassing | null {
  if (!id) return null;
  return COURIER_RELAY_MASSING_BY_ID.get(id) ?? null;
}

export const STATION_APPROACH_REACH = 9.5;

const DISTRICT_TINTS: Record<string, number> = {
  anima: 0xe6cfa8,
  nocturne: 0xc9a882,
  eidolon: 0x9ec5d6,
  phantasm: 0xd99bb8,
  aevum: 0x8fd1b8,
  grimoire: 0xd4b483,
};

export type StationPlateMassing = {
  id: string;
  label: string;
  district: number;
  districtId: string;
  districtName: string;
  surface: "image" | "video";
  tier: string;
  provider: string;
  blurb: string;
  centre: Walk;
  surfaceElevation: number;
  plateWidth: number;
  plateHeight: number;
  plateCenterY: number;
  yaw: number;
  tint: number;
};

export const STATION_PLATE_MASSING: readonly StationPlateMassing[] = STATIONS.map((s) => {
  const d = DISTRICTS[s.district]!;
  const dy = massingFor(d.id)?.elevation ?? 0;
  const yaw = Math.atan2(d.x - s.x, d.z - s.z);
  const provider = s.model.provider ?? "higgsfield";
  const roleNames = Object.keys(s.model.roles);
  const inputs = roleNames.length ? `${roleNames.join(" + ")} + text` : "text prompt";
  return {
    id: s.model.id,
    label: s.model.label,
    district: s.district,
    districtId: d.id,
    districtName: d.name,
    surface: s.model.surface,
    tier: provider === "local" ? "LOCAL GPU" : "CLOUD STUDIO",
    provider,
    blurb: `${d.description} Accepts ${inputs} inside ${d.name} (${d.subtitle}).`,
    centre: { x: s.x, z: s.z },
    surfaceElevation: dy,
    plateWidth: 2.3,
    plateHeight: 1.42,
    plateCenterY: dy + 4.05,
    yaw,
    tint: DISTRICT_TINTS[d.id] ?? 0xe6cfa8,
  };
});

export const STATION_PLATE_BY_ID = new Map(
  STATION_PLATE_MASSING.map((p) => [p.id, p]),
);

export function stationPlateFor(modelId: string | null | undefined): StationPlateMassing | null {
  if (!modelId) return null;
  return STATION_PLATE_BY_ID.get(modelId) ?? null;
}

/**
 * Nearest 3D station preview plate within `reach` of `viewer`, or `null`.
 */
export function nearestApproachStation(
  viewer: Walk,
  reach = STATION_APPROACH_REACH,
  stations: readonly StationPlateMassing[] = STATION_PLATE_MASSING,
): { station: StationPlateMassing; distance: number } | null {
  let best: { station: StationPlateMassing; distance: number } | null = null;
  for (const st of stations) {
    const d = Math.hypot(st.centre.x - viewer.x, st.centre.z - viewer.z);
    if (d <= reach && (!best || d < best.distance)) {
      best = { station: st, distance: Math.round(d * 10) / 10 };
    }
  }
  return best;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 14 — THE FIRMAMENT: 3D CELESTIAL VAULT CONSTELLATIONS (`y = 39..52`).
 *
 * Each of the 8 district constellations (`CONSTELLATIONS` in `lore.ts`) projects 4–5 named star
 * nodes around its celestial `zenith` high above its parent district, linked by 3D constellation
 * line segments so visitors can sight the firmament from the ground or navigate via the Sky Map.
 * ------------------------------------------------------------------------------------------- */

export type ConstellationStarNode = {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
};

export type ConstellationVaultSegment = {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
};

export type ConstellationVaultMassing = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  zenith: { x: number; y: number; z: number };
  worldStars: readonly ConstellationStarNode[];
  segments: readonly ConstellationVaultSegment[];
  tint: number;
  rootHz: number;
};

export const CONSTELLATION_VAULT_MASSING: readonly ConstellationVaultMassing[] =
  CONSTELLATIONS.map((c) => {
    const worldStars: ConstellationStarNode[] = c.stars.map((s) => ({
      id: s.id,
      name: s.name,
      x: Math.round((c.zenith.x + s.dx) * 100) / 100,
      y: Math.round((c.zenith.y + s.dy) * 100) / 100,
      z: Math.round((c.zenith.z + s.dz) * 100) / 100,
      radius: Math.round(0.32 * s.magnitude * 100) / 100,
    }));
    const segments: ConstellationVaultSegment[] = c.edges.map(([i, j]) => {
      const a = worldStars[i]!;
      const b = worldStars[j]!;
      return {
        from: { x: a.x, y: a.y, z: a.z },
        to: { x: b.x, y: b.y, z: b.z },
      };
    });
    return {
      id: c.id,
      code: c.code,
      title: c.title,
      district: c.district,
      keeper: c.keeper,
      zenith: c.zenith,
      worldStars,
      segments,
      tint: c.tint,
      rootHz: c.rootHz,
    };
  });

export const CONSTELLATION_VAULT_BY_ID = new Map(
  CONSTELLATION_VAULT_MASSING.map((m) => [m.id, m]),
);

export const CONSTELLATION_STAR_TOTAL = CONSTELLATION_VAULT_MASSING.reduce(
  (sum, m) => sum + m.worldStars.length,
  0,
);

export function constellationVaultFor(
  idOrDistrict: string | null | undefined,
): ConstellationVaultMassing | null {
  if (!idOrDistrict) return null;
  const direct = CONSTELLATION_VAULT_BY_ID.get(idOrDistrict);
  if (direct) return direct;
  const lower = idOrDistrict.toLowerCase();
  return CONSTELLATION_VAULT_MASSING.find((m) => m.district === lower) ?? null;
}


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 15 — 3D ATMOSPHERE TIDE CANOPIES (`y = 14..27`) & PILGRIMAGE ROUTE BEACONS.
 *
 * Each of the 8 district weather states (`WEATHER_STATES` in `lore.ts`) projects a 3D canopy ring
 * and `particleCount` atmospheric motes (`162` total across the 8 districts) above its district.
 * Each of the 4 guided pilgrimages (`PILGRIMAGES` in `lore.ts`) places 4 terrain-following stop
 * beacons (`16` total) connected by 3D route segments across Aphelion's elevation tiers.
 * ------------------------------------------------------------------------------------------- */

export type AtmosphereCanopyNode = {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  phaseOffset: number;
};

export type AtmosphereCanopyMassing = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  phenomenon: AtmospherePhenomenon;
  centre: { x: number; z: number };
  surfaceElevation: number;
  canopyY: number;
  canopyRadius: number;
  fogDensity: number;
  tidePhase: string;
  tideOffsetM: number;
  particles: readonly AtmosphereCanopyNode[];
  tint: number;
};

export const ATMOSPHERE_CANOPY_MASSING: readonly AtmosphereCanopyMassing[] =
  WEATHER_STATES.map((w) => {
    const cst = CONSTELLATIONS.find((c) => c.district === w.district) ?? CONSTELLATIONS[0]!;
    const cx = cst.zenith.x;
    const cz = cst.zenith.z;
    const surfaceElevation = massingFor(w.district)?.elevation ?? 0;
    const canopyRadius = w.district === "threshold" || w.district === "crossroads" ? 13.5 : 15.0;
    const particles: AtmosphereCanopyNode[] = Array.from({ length: w.particleCount }, (_, i) => {
      const angle = (i / w.particleCount) * Math.PI * 2;
      const ringR = canopyRadius - 2.5 + (i % 3) * 2.2;
      const dy = ((i % 4) - 1.5) * 0.85;
      const radius =
        w.phenomenon === "obsidian-rain"
          ? 0.22
          : w.phenomenon === "chasm-mist"
            ? 0.36
            : w.phenomenon === "eclipse-corona"
              ? 0.3
              : 0.28;
      return {
        id: `${w.id}-mote-${i + 1}`,
        x: Math.round((cx + Math.cos(angle) * ringR) * 100) / 100,
        y: Math.round((w.canopyY + dy) * 100) / 100,
        z: Math.round((cz + Math.sin(angle) * ringR) * 100) / 100,
        radius,
        phaseOffset: Math.round((i * 0.45) * 100) / 100,
      };
    });
    return {
      id: w.id,
      code: w.code,
      title: w.title,
      district: w.district,
      keeper: w.keeper,
      phenomenon: w.phenomenon,
      centre: { x: cx, z: cz },
      surfaceElevation,
      canopyY: w.canopyY,
      canopyRadius,
      fogDensity: w.fogDensity,
      tidePhase: w.tidePhase,
      tideOffsetM: w.tideOffsetM,
      particles,
      tint: w.tint,
    };
  });

export const ATMOSPHERE_CANOPY_BY_ID = new Map(
  ATMOSPHERE_CANOPY_MASSING.map((m) => [m.id, m]),
);

export const ATMOSPHERE_PARTICLE_TOTAL = ATMOSPHERE_CANOPY_MASSING.reduce(
  (sum, m) => sum + m.particles.length,
  0,
);

export function atmosphereCanopyFor(
  idOrDistrict: string | null | undefined,
): AtmosphereCanopyMassing | null {
  if (!idOrDistrict) return null;
  const direct = ATMOSPHERE_CANOPY_BY_ID.get(idOrDistrict);
  if (direct) return direct;
  const lower = idOrDistrict.toLowerCase();
  const upper = idOrDistrict.toUpperCase();
  return (
    ATMOSPHERE_CANOPY_MASSING.find(
      (m) => m.district === lower || m.code === upper,
    ) ?? null
  );
}

export type PilgrimageBeaconNode = {
  id: string;
  order: number;
  title: string;
  district: string;
  keeper: string;
  weatherId: string;
  constellationId: string;
  x: number;
  z: number;
  surfaceElevation: number;
  beaconY: number;
};

export type PilgrimageRouteSegment = {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
};

export type PilgrimageRouteMassing = {
  id: string;
  code: string;
  title: string;
  guide: string;
  phenomenon: AtmospherePhenomenon;
  beacons: readonly PilgrimageBeaconNode[];
  segments: readonly PilgrimageRouteSegment[];
  tint: number;
};

export const PILGRIMAGE_ROUTE_MASSING: readonly PilgrimageRouteMassing[] =
  PILGRIMAGES.map((p) => {
    const beacons: PilgrimageBeaconNode[] = p.stops.map((s) => {
      const surfaceElevation = Math.round(worldSurfaceAt({ x: s.x, z: s.z }) * 100) / 100;
      return {
        id: s.id,
        order: s.order,
        title: s.title,
        district: s.district,
        keeper: s.keeper,
        weatherId: s.weatherId,
        constellationId: s.constellationId,
        x: s.x,
        z: s.z,
        surfaceElevation,
        beaconY: Math.round((surfaceElevation + 2.6) * 100) / 100,
      };
    });
    const segments: PilgrimageRouteSegment[] = [];
    for (let i = 0; i < beacons.length - 1; i++) {
      const a = beacons[i]!;
      const b = beacons[i + 1]!;
      segments.push({
        from: { x: a.x, y: Math.round((a.surfaceElevation + 1.35) * 100) / 100, z: a.z },
        to: { x: b.x, y: Math.round((b.surfaceElevation + 1.35) * 100) / 100, z: b.z },
      });
    }
    return {
      id: p.id,
      code: p.code,
      title: p.title,
      guide: p.guide,
      phenomenon: p.phenomenon,
      beacons,
      segments,
      tint: p.tint,
    };
  });

export const PILGRIMAGE_ROUTE_BY_ID = new Map(
  PILGRIMAGE_ROUTE_MASSING.map((m) => [m.id, m]),
);

export const PILGRIMAGE_BEACON_TOTAL = PILGRIMAGE_ROUTE_MASSING.reduce(
  (sum, m) => sum + m.beacons.length,
  0,
);

export function pilgrimageRouteFor(
  idOrCode: string | null | undefined,
): PilgrimageRouteMassing | null {
  if (!idOrCode) return null;
  const direct = PILGRIMAGE_ROUTE_BY_ID.get(idOrCode);
  if (direct) return direct;
  const upper = idOrCode.toUpperCase();
  return PILGRIMAGE_ROUTE_MASSING.find((m) => m.code === upper) ?? null;
}


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 16 — 3D HARMONIC RESONANCE CHAMBERS / ACOUSTIC ECHO VAULTS (`RES-01`..`RES-08`)
 * & NOCTURNAL ARTISAN GUILD COMMISSION PLINTHS AND STAGE MARKERS (`GLD-01`..`GLD-08`).
 * ------------------------------------------------------------------------------------------- */

import { GUILD_COMMISSIONS, RESONANCE_CHAMBERS, type AcousticVaultMode } from "./lore";

export type ResonanceEchoRingNode = {
  id: string;
  order: number;
  radius: number;
  y: number;
  harmonicHz: number;
  phaseOffset: number;
};

export type ResonanceVaultMassing = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  acousticMode: AcousticVaultMode;
  chamberRoom: string;
  centre: { x: number; z: number };
  surfaceElevation: number;
  vaultY: number;
  chamberRadius: number;
  fundamentalHz: number;
  overtoneRatio: number;
  reverbDecaySec: number;
  echoOrder: number;
  echoRings: readonly ResonanceEchoRingNode[];
  tint: number;
};

export const RESONANCE_VAULT_MASSING: readonly ResonanceVaultMassing[] =
  RESONANCE_CHAMBERS.map((r) => {
    const cst = CONSTELLATIONS.find((c) => c.district === r.district) ?? CONSTELLATIONS[0]!;
    const cx = cst.zenith.x;
    const cz = cst.zenith.z;
    const surfaceElevation = massingFor(r.district)?.elevation ?? 0;
    const vaultY = Math.round((surfaceElevation + 4.8) * 100) / 100;
    const chamberRadius = r.district === "threshold" || r.district === "crossroads" ? 6.2 : 6.8;
    const echoRings: ResonanceEchoRingNode[] = Array.from({ length: r.echoOrder }, (_, i) => {
      const order = i + 1;
      const radius = Math.round((1.6 + i * 1.15) * 100) / 100;
      const y = Math.round((vaultY + (i - (r.echoOrder - 1) / 2) * 0.55) * 100) / 100;
      const harmonicHz =
        Math.round(r.fundamentalHz * Math.pow(r.overtoneRatio, i * 0.5) * 100) / 100;
      return {
        id: `${r.id}-ring-${order}`,
        order,
        radius,
        y,
        harmonicHz,
        phaseOffset: Math.round(i * 0.62 * 100) / 100,
      };
    });
    return {
      id: r.id,
      code: r.code,
      title: r.title,
      district: r.district,
      keeper: r.keeper,
      acousticMode: r.acousticMode,
      chamberRoom: r.chamberRoom,
      centre: { x: cx, z: cz },
      surfaceElevation,
      vaultY,
      chamberRadius,
      fundamentalHz: r.fundamentalHz,
      overtoneRatio: r.overtoneRatio,
      reverbDecaySec: r.reverbDecaySec,
      echoOrder: r.echoOrder,
      echoRings,
      tint: r.tint,
    };
  });

export const RESONANCE_VAULT_BY_ID = new Map(
  RESONANCE_VAULT_MASSING.map((m) => [m.id, m]),
);

export const RESONANCE_RING_TOTAL = RESONANCE_VAULT_MASSING.reduce(
  (sum, m) => sum + m.echoRings.length,
  0,
);

export function resonanceVaultFor(
  idOrDistrictOrCode: string | null | undefined,
): ResonanceVaultMassing | null {
  if (!idOrDistrictOrCode) return null;
  const direct = RESONANCE_VAULT_BY_ID.get(idOrDistrictOrCode);
  if (direct) return direct;
  const lower = idOrDistrictOrCode.toLowerCase();
  const upper = idOrDistrictOrCode.toUpperCase();
  return (
    RESONANCE_VAULT_MASSING.find(
      (m) => m.district === lower || m.code === upper,
    ) ?? null
  );
}

export type GuildStageMarkerNode = {
  id: string;
  order: 1 | 2 | 3;
  title: string;
  district: string;
  actor: string;
  stationId: string;
  x: number;
  z: number;
  surfaceElevation: number;
  markerY: number;
};

export type GuildCommissionSegment = {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
};

export type GuildCommissionMassing = {
  id: string;
  code: string;
  title: string;
  guild: string;
  district: string;
  patron: string;
  artisan: string;
  resonanceId: string;
  plinth: { x: number; y: number; z: number; surfaceElevation: number };
  stageMarkers: readonly GuildStageMarkerNode[];
  segments: readonly GuildCommissionSegment[];
  tint: number;
};

export const GUILD_COMMISSION_MASSING: readonly GuildCommissionMassing[] =
  GUILD_COMMISSIONS.map((g) => {
    const cst = CONSTELLATIONS.find((c) => c.district === g.district) ?? CONSTELLATIONS[0]!;
    const px = Math.round((cst.zenith.x + 2.4) * 100) / 100;
    const pz = Math.round((cst.zenith.z - 2.4) * 100) / 100;
    const pElev = Math.round(worldSurfaceAt({ x: px, z: pz }) * 100) / 100;
    const stageMarkers: GuildStageMarkerNode[] = g.stages.map((s) => {
      const surfaceElevation = Math.round(worldSurfaceAt({ x: s.x, z: s.z }) * 100) / 100;
      return {
        id: s.id,
        order: s.order,
        title: s.title,
        district: s.district,
        actor: s.actor,
        stationId: s.stationId,
        x: s.x,
        z: s.z,
        surfaceElevation,
        markerY: Math.round((surfaceElevation + 2.15) * 100) / 100,
      };
    });
    const segments: GuildCommissionSegment[] = [];
    for (let i = 0; i < stageMarkers.length - 1; i++) {
      const a = stageMarkers[i]!;
      const b = stageMarkers[i + 1]!;
      segments.push({
        from: { x: a.x, y: Math.round((a.surfaceElevation + 1.15) * 100) / 100, z: a.z },
        to: { x: b.x, y: Math.round((b.surfaceElevation + 1.15) * 100) / 100, z: b.z },
      });
    }
    return {
      id: g.id,
      code: g.code,
      title: g.title,
      guild: g.guild,
      district: g.district,
      patron: g.patron,
      artisan: g.artisan,
      resonanceId: g.resonanceId,
      plinth: {
        x: px,
        y: Math.round((pElev + 1.1) * 100) / 100,
        z: pz,
        surfaceElevation: pElev,
      },
      stageMarkers,
      segments,
      tint: g.tint,
    };
  });

export const GUILD_COMMISSION_MASSING_BY_ID = new Map(
  GUILD_COMMISSION_MASSING.map((m) => [m.id, m]),
);

export const GUILD_PLINTH_TOTAL = GUILD_COMMISSION_MASSING.length;
export const GUILD_STAGE_MARKER_TOTAL = GUILD_COMMISSION_MASSING.reduce(
  (sum, m) => sum + m.stageMarkers.length,
  0,
);

export function guildCommissionMassingFor(
  idOrDistrictOrCode: string | null | undefined,
): GuildCommissionMassing | null {
  if (!idOrDistrictOrCode) return null;
  const direct = GUILD_COMMISSION_MASSING_BY_ID.get(idOrDistrictOrCode);
  if (direct) return direct;
  const lower = idOrDistrictOrCode.toLowerCase();
  const upper = idOrDistrictOrCode.toUpperCase();
  return (
    GUILD_COMMISSION_MASSING.find(
      (m) => m.district === lower || m.code === upper,
    ) ?? null
  );
}
