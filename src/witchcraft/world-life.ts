/* The world's motion and its proximity rules — pure functions over lore.ts.

   Nothing here imports three.js or touches the DOM, which is the point: the
   patrol maths, the "who is close enough to speak" rule and the rumour ledger
   are the parts that can be wrong in ways a screenshot never shows, so they are
   unit-tested instead of eyeballed.

   Every function is deterministic: the same (npc, seconds, position) always
   yields the same answer, so the scene builder can call them once per rendered
   frame and a test can call them at t = 0, 7.5, 600 without a renderer. */

import {
  CONSTELLATION_BY_DISTRICT,
  CONSTELLATION_BY_ID,
  CONSTELLATION_TOTAL,
  CONSTELLATIONS,
  COURIER_RELAY_BY_ID,
  COURIER_RELAYS,
  COURIER_TOTAL,
  DISTRICT_LORE_BY_ID,
  NPC_BY_ID,
  NPCS,
  RUMOUR_TOTAL,
  PILGRIMAGE_BY_ID,
  PILGRIMAGE_STOP_TOTAL,
  PILGRIMAGE_TOTAL,
  PILGRIMAGES,
  GUILD_COMMISSION_BY_DISTRICT,
  GUILD_COMMISSION_BY_ID,
  GUILD_COMMISSION_TOTAL,
  GUILD_COMMISSIONS,
  GUILD_STAGE_TOTAL,
  RESONANCE_BY_DISTRICT,
  RESONANCE_BY_ID,
  RESONANCE_CHAMBERS,
  RESONANCE_TOTAL,
  WEATHER_BY_DISTRICT,
  WEATHER_BY_ID,
  WEATHER_STATES,
  WEATHER_TOTAL,
  WORKS_TOTAL,
  type AcousticVaultMode,
  type ArtisanGuildCommission,
  type AtmospherePhenomenon,
  type CourierRelay,
  type DistrictResonanceChamber,
  type DistrictWeatherState,
  type GuildCommissionStage,
  type PilgrimageItinerary,
  type PilgrimageStop,
  type DistrictConstellation,
  type Npc,
  type Pt,
  type ResidentCraft,
} from "./lore";

export type Pose = { x: number; z: number; yaw: number };

/** Total walked distance of one closed patrol loop. 0 for a standing resident. */
export function pathLength(path: readonly Pt[]): number {
  if (path.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!;
    const b = path[(i + 1) % path.length]!;
    total += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return total;
}

/** The point `distance` units along a closed loop, plus the heading there.
    Distances wrap, so a negative or huge value is well defined. */
export function pointOnPath(path: readonly Pt[], distance: number): Pose {
  const first = path[0] ?? { x: 0, z: 0 };
  const total = pathLength(path);
  if (total <= 0) return { x: first.x, z: first.z, yaw: 0 };
  let d = distance % total;
  if (d < 0) d += total;
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!;
    const b = path[(i + 1) % path.length]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segment = Math.hypot(dx, dz);
    if (segment <= 0) continue;
    if (d <= segment) {
      const t = d / segment;
      return { x: a.x + dx * t, z: a.z + dz * t, yaw: Math.atan2(dx, dz) };
    }
    d -= segment;
  }
  return { x: first.x, z: first.z, yaw: 0 };
}

/** Where a resident is `seconds` into its patrol. A negative clock (a paused or
    reset frame timer) parks the resident at the start of its patrol rather than
    rewinding it around the plate. */
export function npcPose(npc: Npc, seconds: number): Pose {
  return pointOnPath(npc.path, npc.speed * Math.max(0, seconds));
}

export type Near = { npc: Npc; distance: number; x: number; z: number };

/** The closest resident within `radius` of `pos` at `seconds`, or null.
    Ties resolve to whichever comes first in NPCS, so the answer is stable. */
export function nearestNpc(
  npcs: readonly Npc[],
  pos: Pt,
  seconds: number,
  radius: number,
): Near | null {
  let best: Near | null = null;
  for (const npc of npcs) {
    const pose = npcPose(npc, seconds);
    const distance = Math.hypot(pose.x - pos.x, pose.z - pos.z);
    const reach = Math.min(radius, npc.radius);
    if (distance <= reach && (best === null || distance < best.distance)) {
      best = { npc, distance, x: pose.x, z: pose.z };
    }
  }
  return best;
}

/* --- WORLD SLICE 9: RESIDENT ROUTINES, VISITOR REACTION & BOOK OF WORKS --- */

export type RoutinePhase = "walking" | "working" | "attentive";

export type RoutineState = {
  x: number;
  z: number;
  yaw: number;
  phase: RoutinePhase;
  stopIndex: number;
  destination: string;
  work: string;
  reaction: string | null;
  progress: number;
};

/** Total duration (in seconds) of one complete resident routine lap: every
    waypoint's work pause plus the walking time between consecutive waypoints. */
export function routineCycleDuration(npc: Npc): number {
  const stops = npc.routine;
  const totalPause = stops.reduce((sum, s) => sum + Math.max(0, s.pause), 0);
  if (npc.speed <= 0 || npc.path.length < 2) {
    return totalPause > 0 ? totalPause : 1;
  }
  const walkSeconds = pathLength(npc.path) / npc.speed;
  return totalPause + walkSeconds;
}

/** Deterministic resident routine state at `seconds`.
    - At each waypoint `i`, the resident pauses for `routine[i].pause` seconds
      (`phase: "working"`), facing `routine[i].focus` while performing `routine[i].work`
      at `routine[i].destination`.
    - Between pauses, the resident walks along segment `i -> (i+1)%n` at `npc.speed`
      (`phase: "walking"`), facing down the segment toward the next destination.
    - When `visitor` is within `npc.radius`, the resident halts and turns to face
      the visitor (`phase: "attentive"`), surfacing `npc.greeting` on a first
      encounter or `npc.familiarGreeting` once `knownIds` contains `npc.id`. */
export function routineAt(
  npc: Npc,
  seconds: number,
  visitor?: Pt | null,
  knownIds?: readonly string[],
): RoutineState {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const cycle = routineCycleDuration(npc);
  const firstPt = npc.path[0] ?? { x: 0, z: 0 };
  const firstStop = npc.routine[0] ?? {
    waypoint: 0,
    destination: placeOf(npc),
    work: "Keeping watch",
    pause: 1,
    focus: { x: 0, z: 0 },
  };

  let x = firstPt.x;
  let z = firstPt.z;
  let yaw = Math.atan2(firstStop.focus.x - firstPt.x, firstStop.focus.z - firstPt.z);
  let phase: RoutinePhase = "working";
  let stopIndex = 0;
  let destination = firstStop.destination;
  let work = firstStop.work;
  let progress = 0;

  if (npc.speed <= 0 || npc.path.length < 2) {
    progress = cycle > 0 ? (clamped % cycle) / cycle : 0;
  } else {
    let rem = clamped % cycle;
    const n = npc.path.length;
    for (let i = 0; i < n; i++) {
      const a = npc.path[i]!;
      const b = npc.path[(i + 1) % n]!;
      const stop = npc.routine[i] ?? firstStop;
      const nextStop = npc.routine[(i + 1) % n] ?? firstStop;
      const pause = Math.max(0, stop.pause);
      if (rem < pause) {
        x = a.x;
        z = a.z;
        yaw = Math.atan2(stop.focus.x - a.x, stop.focus.z - a.z);
        phase = "working";
        stopIndex = i;
        destination = stop.destination;
        work = stop.work;
        progress = pause > 0 ? rem / pause : 1;
        break;
      }
      rem -= pause;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const segLen = Math.hypot(dx, dz);
      const walkTime = segLen / npc.speed;
      if (rem <= walkTime || i === n - 1) {
        const u = walkTime > 0 ? Math.max(0, Math.min(1, rem / walkTime)) : 0;
        x = a.x + dx * u;
        z = a.z + dz * u;
        yaw = Math.atan2(dx, dz);
        phase = "walking";
        stopIndex = (i + 1) % n;
        destination = nextStop.destination;
        work = nextStop.work;
        progress = u;
        break;
      }
      rem -= walkTime;
    }
  }

  let reaction: string | null = null;
  if (visitor && Number.isFinite(visitor.x) && Number.isFinite(visitor.z)) {
    const dist = Math.hypot(visitor.x - x, visitor.z - z);
    if (dist <= npc.radius) {
      phase = "attentive";
      if (dist > 1e-6) {
        yaw = Math.atan2(visitor.x - x, visitor.z - z);
      }
      const isKnown = knownIds ? knownIds.includes(npc.id) : false;
      reaction = isKnown ? npc.familiarGreeting : npc.greeting;
    }
  }

  return {
    x,
    z,
    yaw,
    phase,
    stopIndex,
    destination,
    work,
    reaction,
    progress,
  };
}

/** Closest resident to `pos` at `seconds` using the routine-paused position,
    together with that resident's live `RoutineState`. */
export function nearestRoutineNpc(
  npcs: readonly Npc[],
  pos: Pt,
  seconds: number,
  radius: number,
  knownIds?: readonly string[],
): (Near & { routine: RoutineState }) | null {
  let best: (Near & { routine: RoutineState }) | null = null;
  for (const npc of npcs) {
    const routine = routineAt(npc, seconds, pos, knownIds);
    const distance = Math.hypot(routine.x - pos.x, routine.z - pos.z);
    const reach = Math.min(radius, npc.radius);
    if (distance <= reach && (best === null || distance < best.distance)) {
      best = { npc, distance, x: routine.x, z: routine.z, routine };
    }
  }
  return best;
}

export type Works = { witnessed: number; total: number; complete: boolean };

/** How many of the six district keepers' routines/crafts the visitor has witnessed.
    Non-keepers, duplicates, and unknown ids cannot inflate the count. */
export function worksProgress(witnessed: readonly string[]): Works {
  const seen = new Set<string>();
  for (const id of witnessed) {
    const npc = NPC_BY_ID.get(id);
    const entry = npc ? DISTRICT_LORE_BY_ID.get(npc.district) : undefined;
    if (npc && entry && entry.keeper === npc.id) seen.add(id);
  }
  const count = Math.min(seen.size, WORKS_TOTAL);
  return { witnessed: count, total: WORKS_TOTAL, complete: count >= WORKS_TOTAL };
}

/** Vesper and Wren's line for the Book of Works long-arc progression. */
export function workLine(witnessed: number): string {
  if (witnessed <= 0) {
    return '"Six crafts keep the six districts lit. Stand beside a keeper at work to witness how their instrument is made."';
  }
  if (witnessed >= WORKS_TOTAL) {
    return '"All six crafts witnessed. Every instrument in Aphelion now answers to a hand that knows its routine."';
  }
  return `"${witnessed} of ${WORKS_TOTAL} district works witnessed. Keep walking the plateaus to study the remaining crafts."`;
}

/** The resident's signature craft record, or null for an unknown id. */
export function craftFor(id: string | null | undefined): ResidentCraft | null {
  return (id ? NPC_BY_ID.get(id)?.craft : undefined) ?? null;
}

/** The resident's current line — indices wrap, so this never returns nothing. */
export function lineAt(npc: Npc, index: number): string {
  const safe = npc.lines.length ? ((index % npc.lines.length) + npc.lines.length) % npc.lines.length : 0;
  return npc.lines[safe] ?? "";
}

/** Advancing past the last line wraps to the first — a resident has no ending. */
export function nextLineIndex(npc: Npc, index: number): number {
  return npc.lines.length ? (index + 1) % npc.lines.length : 0;
}

/** The district canon for a district id, or null for the two standing places. */
export function loreFor(id: string | null | undefined) {
  return (id ? DISTRICT_LORE_BY_ID.get(id) : undefined) ?? null;
}

/** Where a resident belongs, as it is written on them: the district they keep,
    or one of the two standing places that are not districts. This is what the
    residents rail prints under a name, so a visitor can tell BROTHER CINDER of
    Eidolon from HALDEN VEY of Aevum without walking to both. */
export function placeOf(npc: Npc): string {
  if (npc.place) return npc.place.toUpperCase();
  const district = DISTRICT_LORE_BY_ID.get(npc.district);
  if (district) return district.name.toUpperCase();
  if (npc.district === "crossroads") return "THE CROSSROADS";
  if (npc.district === "threshold") return "THE THRESHOLD";
  return npc.district.toUpperCase();
}

/** The resident who keeps a district. */
export function keeperOf(id: string): Npc | null {
  const entry = DISTRICT_LORE_BY_ID.get(id);
  return entry ? NPC_BY_ID.get(entry.keeper) ?? null : null;
}

export type Rumours = { met: number; total: number; complete: boolean };

/** How much of Wren's ledger the visitor has collected. Unknown ids are not
    counted, so a stale list from an older build can never inflate the total. */
export function rumourProgress(met: readonly string[]): Rumours {
  const seen = new Set<string>();
  for (const id of met) {
    const npc = NPC_BY_ID.get(id);
    const entry = npc ? DISTRICT_LORE_BY_ID.get(npc.district) : undefined;
    if (npc && entry && entry.keeper === npc.id) seen.add(id);
  }
  const count = Math.min(seen.size, RUMOUR_TOTAL);
  return { met: count, total: RUMOUR_TOTAL, complete: count >= RUMOUR_TOTAL };
}

/** Wren's line changes with the ledger — the reason to keep walking. */
export function rumourLine(met: number): string {
  if (met <= 0) return '"Six keepers, six districts. Start with whoever is nearest — they do not come to you."';
  if (met >= RUMOUR_TOTAL) return '"All six. So here is the last one, and it is free: this city only exists while somebody is looking."';
  return `"${met} of ${RUMOUR_TOTAL} collected. The rest of them are still working. Go and interrupt."`;
}

/** The full resident list the scene draws. */
export function residents(): readonly Npc[] {
  return NPCS;
}

/* --- WORLD SLICE 10: GRIMOIRE LIVING ARCHIVE SURFACE --- */

import {
  ARCHIVE_SHELVES,
  DISTRICT_LORE,
  GRIMOIRE_FOLIOS,
  type ArchiveFolio,
  type ArchiveShelf,
  type DistrictLore,
} from "./lore";

export type ArchiveFilter = {
  shelf?: string;
  district?: string;
  query?: string;
};

export type ArchiveDossier = {
  district: DistrictLore;
  keeper: Npc;
  rumourCollected: boolean;
  workWitnessed: boolean;
  folios: readonly ArchiveFolio[];
};

/** Deterministic filter over Grimoire's shelved folios by stack (`shelf`),
    `district`, and free-text `query` (matching accession, title, promptTrace,
    keeperNote, district, or keeper name). */
export function archiveFolios(filter?: ArchiveFilter): readonly ArchiveFolio[] {
  const shelf = filter?.shelf?.trim() ?? "";
  const district = filter?.district?.trim().toLowerCase() ?? "";
  const q = filter?.query?.trim().toLowerCase() ?? "";

  return GRIMOIRE_FOLIOS.filter((f) => {
    if (shelf && shelf.toLowerCase() !== "all" && f.shelf !== shelf) return false;
    if (district && district !== "all" && f.district.toLowerCase() !== district) return false;
    if (!q) return true;
    const keeperName = NPC_BY_ID.get(f.keeper)?.name.toLowerCase() ?? "";
    const haystack = [
      f.accession,
      f.shelf,
      f.district,
      f.keeper,
      keeperName,
      f.title,
      f.status,
      f.promptTrace,
      f.keeperNote,
      f.modelId,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Deterministic count of shelved folios on each of Vesper's four archive stacks. */
export function archiveShelfCounts(): Record<ArchiveShelf, number> {
  const counts: Record<ArchiveShelf, number> = {
    "EAST WARM STACKS": 0,
    "SOUTH DEPOSIT DESK": 0,
    "WEST NEAR-MISS FOLIOS": 0,
    "NORTH INDEX ROTUNDA": 0,
  };
  for (const s of ARCHIVE_SHELVES) {
    counts[s] = GRIMOIRE_FOLIOS.filter((f) => f.shelf === s).length;
  }
  return counts;
}

/** Look up a single Grimoire folio by accession code (case-insensitive). */
export function archiveFolioByAccession(accession: string | null | undefined): ArchiveFolio | null {
  if (!accession) return null;
  const norm = accession.trim().toUpperCase();
  return GRIMOIRE_FOLIOS.find((f) => f.accession.toUpperCase() === norm) ?? null;
}

/** Compile a district's complete archive dossier (canon, law, keeper, whether
    its rumour has been collected and its craft witnessed, plus its shelved folios). */
export function archiveDossierFor(
  districtId: string | null | undefined,
  metIds: readonly string[],
  witnessedIds: readonly string[],
): ArchiveDossier | null {
  if (!districtId) return null;
  const district = DISTRICT_LORE_BY_ID.get(districtId);
  if (!district) return null;
  const keeper = NPC_BY_ID.get(district.keeper);
  if (!keeper) return null;
  return {
    district,
    keeper,
    rumourCollected: metIds.includes(keeper.id),
    workWitnessed: witnessedIds.includes(keeper.id),
    folios: GRIMOIRE_FOLIOS.filter((f) => f.district === district.id),
  };
}

/** All six district dossiers in canonical order for the Grimoire archive index. */
export function archiveDossiers(
  metIds: readonly string[],
  witnessedIds: readonly string[],
): readonly ArchiveDossier[] {
  const out: ArchiveDossier[] = [];
  for (const d of DISTRICT_LORE) {
    const dossier = archiveDossierFor(d.id, metIds, witnessedIds);
    if (dossier) out.push(dossier);
  }
  return out;
}

/* --- WORLD SLICE 11: STANDING-PLACE DISTRICTS & SECOND-CIRCLE RESIDENTS --- */

import {
  ALL_DISTRICT_LORE,
  STANDING_DISTRICT_LORE_BY_ID,
} from "./lore";

/** District canon for one of the two standing places (`threshold` or `crossroads`), or null. */
export function standingLoreFor(id: string | null | undefined): DistrictLore | null {
  return (id ? STANDING_DISTRICT_LORE_BY_ID.get(id) : undefined) ?? null;
}

/** District canon for any of the eight districts (six tool districts + two standing places). */
export function anyDistrictLoreFor(id: string | null | undefined): DistrictLore | null {
  return loreFor(id) ?? standingLoreFor(id);
}

/** The resident who keeps one of the two standing-place districts (`hollow` or `wren`). */
export function standingKeeperOf(id: string | null | undefined): Npc | null {
  const entry = standingLoreFor(id);
  return entry ? NPC_BY_ID.get(entry.keeper) ?? null : null;
}

/** The primary keeper of any of the eight districts (tool or standing place). */
export function anyKeeperOf(id: string | null | undefined): Npc | null {
  return keeperOf(id ?? "") ?? standingKeeperOf(id);
}

/** All residents belonging to a district or standing place, ordered with the primary keeper first. */
export function residentsOf(districtId: string | null | undefined): readonly Npc[] {
  if (!districtId) return [];
  const keeper = anyKeeperOf(districtId);
  const matches = NPCS.filter((n) => n.district === districtId);
  if (!keeper) return matches;
  return [
    ...matches.filter((n) => n.id === keeper.id),
    ...matches.filter((n) => n.id !== keeper.id),
  ];
}

/** All eight district canon records (six tool districts + two standing places). */
export function allDistrictLore(): readonly DistrictLore[] {
  return ALL_DISTRICT_LORE;
}

/* --- WORLD SLICE 12: THE WALK (FIELD WAYSTONES, COMPASS WAYFINDER & WALK ATTUNEMENT) --- */

import {
  WAYSTONES,
  WAYSTONE_BY_ID,
  type Waystone,
} from "./lore";

type WalkPoint = { x: number; z: number };
export const WAYSTONE_REACH = 11;

/** Look up a field waystone by its `id` or `code` (`WST-01`..`WST-08`). */
export function waystoneFor(idOrCode: string | null | undefined): Waystone | null {
  if (!idOrCode) return null;
  const direct = WAYSTONE_BY_ID.get(idOrCode);
  if (direct) return direct;
  const norm = idOrCode.trim().toUpperCase();
  return WAYSTONES.find((w) => w.code.toUpperCase() === norm) ?? null;
}

/** 8-wind cardinal/ordinal compass label from `from` toward `to` (where -z is North, +x is East). */
export function compassBearingLabel(from: WalkPoint, to: WalkPoint): string {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.hypot(dx, dz) < 1e-6) return "HERE";
  // Angle clockwise from North (0 = North = -z, 90 = East = +x)
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  const winds = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
  return winds[Math.round(deg / 45) % 8];
}

/** Nearest field waystone within `reach` units of the walker, or null. */
export function nearestWaystone(
  waystones: readonly Waystone[],
  viewer: WalkPoint,
  reach = WAYSTONE_REACH,
): { waystone: Waystone; distance: number } | null {
  let best: { waystone: Waystone; distance: number } | null = null;
  for (const w of waystones) {
    const d = Math.hypot(w.x - viewer.x, w.z - viewer.z);
    if (d <= reach && (!best || d < best.distance)) {
      best = { waystone: w, distance: d };
    }
  }
  return best;
}

/** Nearest unattuned field waystone from `viewer` with its distance and 8-wind compass bearing. */
export function nextUnattunedWaystone(
  attunedIds: readonly string[],
  viewer: WalkPoint,
  waystones: readonly Waystone[] = WAYSTONES,
): { waystone: Waystone; distance: number; bearingLabel: string } | null {
  const seen = new Set(attunedIds);
  let best: { waystone: Waystone; distance: number; bearingLabel: string } | null = null;
  for (const w of waystones) {
    if (seen.has(w.id)) continue;
    const d = Math.hypot(w.x - viewer.x, w.z - viewer.z);
    if (!best || d < best.distance) {
      best = {
        waystone: w,
        distance: Math.round(d * 10) / 10,
        bearingLabel: compassBearingLabel(viewer, w),
      };
    }
  }
  return best;
}

/** Progress across the 8 field waystones of Aphelion (`THE WALK 0..8 / 8`) plus total distance walked. */
export function walkProgress(
  attunedIds: readonly string[],
  distanceMetres = 0,
): {
  attuned: number;
  total: number;
  complete: boolean;
  missing: readonly Waystone[];
  distanceMetres: number;
} {
  const seen = new Set(attunedIds);
  const missing = WAYSTONES.filter((w) => !seen.has(w.id));
  const attuned = WAYSTONES.length - missing.length;
  return {
    attuned,
    total: WAYSTONES.length,
    complete: missing.length === 0,
    missing,
    distanceMetres: Math.max(0, Math.round(distanceMetres)),
  };
}

/** Spoken by Hollow, Soren, and Wren as the visitor walks the corridors and attunes field waystones. */
export function waystoneLine(attunedCount: number, distanceMetres = 0): string {
  const n = Math.max(0, Math.min(WAYSTONES.length, Math.floor(attunedCount)));
  const m = Math.max(0, Math.round(distanceMetres));
  if (n === 0) {
    return `Eight field waystones mark the causeways between the Threshold and Grimoire (${m}m walked). Step out with W A S D or follow the wayfinder compass and press F at a stone.`;
  }
  if (n < 4) {
    return `You have attuned ${n} of ${WAYSTONES.length} field waystones across ${m}m on foot — the lower causeways remember your stride, but the upper overlooks still wait.`;
  }
  if (n < WAYSTONES.length) {
    return `${n} of ${WAYSTONES.length} waystones answer your step (${m}m walked). Only ${WAYSTONES.length - n} stone${WAYSTONES.length - n === 1 ? "" : "s"} remain unattuned along the high ramps.`;
  }
  return `All ${WAYSTONES.length} field waystones from the Threshold Gatehouse to the Grimoire Ascent are attuned (${m}m walked) — you have walked the whole spine of Aphelion on foot.`;
}

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 13 — INTER-DISTRICT COURIER / PROCESSION HANDOFFS BETWEEN THE 16 RESIDENTS.
 *
 * Each of the 8 relays (`COURIER_RELAYS`) cycles deterministically over `relay.periodSeconds`:
 *  - `0.00 .. 0.42` (`"outbound"`): the sender travels from their primary district post to
 *    `relay.rendezvous`.
 *  - `0.42 .. 0.58` (`"handoff"`): sender and receiver meet at `relay.rendezvous` (`handoffActive: true`)
 *    and exchange `relay.artifact`.
 *  - `0.58 .. 1.00` (`"return"`): the receiver carries the artifact from `relay.rendezvous` into
 *    the destination district's primary post.
 * ------------------------------------------------------------------------------------------- */

export const COURIER_REACH = 12;

export type CourierPhase = "outbound" | "handoff" | "return";

export type CourierState = {
  relay: CourierRelay;
  phase: CourierPhase;
  progress: number;
  x: number;
  z: number;
  yaw: number;
  activeCarrierId: string;
  senderPos: Pt;
  receiverPos: Pt;
  handoffActive: boolean;
};

/** Lookup a courier relay by its `id` (`"threshold-to-anima"`) or `code` (`"CRL-01"`). */
export function courierRelayFor(idOrCode: string | null | undefined): CourierRelay | null {
  if (!idOrCode) return null;
  const direct = COURIER_RELAY_BY_ID.get(idOrCode);
  if (direct) return direct;
  const upper = idOrCode.trim().toUpperCase();
  return COURIER_RELAYS.find((r) => r.code.toUpperCase() === upper) ?? null;
}

/** Deterministic courier procession state for `relay` at `elapsedSeconds >= 0`. */
export function courierStateAt(relay: CourierRelay, elapsedSeconds: number): CourierState {
  const senderNpc = NPC_BY_ID.get(relay.sender);
  const receiverNpc = NPC_BY_ID.get(relay.receiver);
  const senderHome: Pt = senderNpc?.path[0] ?? relay.rendezvous;
  const receiverHome: Pt = receiverNpc?.path[0] ?? relay.rendezvous;
  const period = Math.max(10, relay.periodSeconds);
  const t = (((Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0) % period) + period) % period;
  const u = t / period;

  if (u < 0.42) {
    const p = u / 0.42;
    const x = senderHome.x + (relay.rendezvous.x - senderHome.x) * p;
    const z = senderHome.z + (relay.rendezvous.z - senderHome.z) * p;
    const yaw = Math.atan2(relay.rendezvous.x - senderHome.x, relay.rendezvous.z - senderHome.z);
    return {
      relay,
      phase: "outbound",
      progress: Math.round(u * 100) / 100,
      x,
      z,
      yaw,
      activeCarrierId: relay.sender,
      senderPos: { x, z },
      receiverPos: receiverHome,
      handoffActive: false,
    };
  }
  if (u <= 0.58) {
    const yaw = Math.atan2(receiverHome.x - senderHome.x, receiverHome.z - senderHome.z);
    return {
      relay,
      phase: "handoff",
      progress: Math.round(u * 100) / 100,
      x: relay.rendezvous.x,
      z: relay.rendezvous.z,
      yaw,
      activeCarrierId: u < 0.5 ? relay.sender : relay.receiver,
      senderPos: { x: relay.rendezvous.x - 0.9, z: relay.rendezvous.z },
      receiverPos: { x: relay.rendezvous.x + 0.9, z: relay.rendezvous.z },
      handoffActive: true,
    };
  }
  const p = (u - 0.58) / 0.42;
  const x = relay.rendezvous.x + (receiverHome.x - relay.rendezvous.x) * p;
  const z = relay.rendezvous.z + (receiverHome.z - relay.rendezvous.z) * p;
  const yaw = Math.atan2(receiverHome.x - relay.rendezvous.x, receiverHome.z - relay.rendezvous.z);
  return {
    relay,
    phase: "return",
    progress: Math.round(u * 100) / 100,
    x,
    z,
    yaw,
    activeCarrierId: relay.receiver,
    senderPos: senderHome,
    receiverPos: { x, z },
    handoffActive: false,
  };
}

/** All 8 inter-district courier relay states at `elapsedSeconds`. */
export function activeCourierHandoffs(
  elapsedSeconds: number,
  relays: readonly CourierRelay[] = COURIER_RELAYS,
): readonly CourierState[] {
  return relays.map((r) => courierStateAt(r, elapsedSeconds));
}

/** Nearest courier relay within `reach` of `viewer` (measuring to either its rendezvous pyre or live carrier). */
export function nearestCourierRelay(
  viewer: WalkPoint,
  elapsedSeconds = 0,
  reach = COURIER_REACH,
  relays: readonly CourierRelay[] = COURIER_RELAYS,
): { relay: CourierRelay; state: CourierState; distance: number } | null {
  let best: { relay: CourierRelay; state: CourierState; distance: number } | null = null;
  for (const r of relays) {
    const st = courierStateAt(r, elapsedSeconds);
    const dPyre = Math.hypot(r.rendezvous.x - viewer.x, r.rendezvous.z - viewer.z);
    const dCarrier = Math.hypot(st.x - viewer.x, st.z - viewer.z);
    const d = Math.min(dPyre, dCarrier);
    if (d <= reach && (!best || d < best.distance)) {
      best = { relay: r, state: st, distance: Math.round(d * 10) / 10 };
    }
  }
  return best;
}

/** Nearest unwitnessed courier relay from `viewer` with its distance and 8-wind compass bearing. */
export function nextUnwitnessedCourier(
  witnessedIds: readonly string[],
  viewer: WalkPoint,
  relays: readonly CourierRelay[] = COURIER_RELAYS,
): { relay: CourierRelay; distance: number; bearingLabel: string } | null {
  const seen = new Set(witnessedIds);
  let best: { relay: CourierRelay; distance: number; bearingLabel: string } | null = null;
  for (const r of relays) {
    if (seen.has(r.id)) continue;
    const d = Math.hypot(r.rendezvous.x - viewer.x, r.rendezvous.z - viewer.z);
    if (!best || d < best.distance) {
      best = {
        relay: r,
        distance: Math.round(d * 10) / 10,
        bearingLabel: compassBearingLabel(viewer, r.rendezvous),
      };
    }
  }
  return best;
}

/** Progress across the 8 inter-district courier relays (`THE PROCESSIONS 0..8 / 8`). */
export function courierProgress(witnessedIds: readonly string[]): {
  witnessed: number;
  total: number;
  complete: boolean;
  missing: readonly CourierRelay[];
} {
  const seen = new Set(witnessedIds);
  const missing = COURIER_RELAYS.filter((r) => !seen.has(r.id));
  const witnessed = COURIER_TOTAL - missing.length;
  return {
    witnessed,
    total: COURIER_TOTAL,
    complete: missing.length === 0,
    missing,
  };
}

/** Spoken by Wren, Cassia, Nyx, and Vesper as the visitor witnesses courier handoffs across Aphelion. */
export function courierLine(witnessedCount: number): string {
  const n = Math.max(0, Math.min(COURIER_TOTAL, Math.floor(witnessedCount)));
  if (n === 0) {
    return `Eight courier processions link all sixteen residents across the causeways (0 / ${COURIER_TOTAL} witnessed). Approach a relay pyre or press R to witness an artifact handoff.`;
  }
  if (n < 4) {
    return `You have witnessed ${n} of ${COURIER_TOTAL} inter-district courier handoffs — the lower causeways carry lantern glass and workprints, while the high archive relays still march.`;
  }
  if (n < COURIER_TOTAL) {
    return `${n} of ${COURIER_TOTAL} courier relays are recorded in your margin. Only ${COURIER_TOTAL - n} procession handoff${COURIER_TOTAL - n === 1 ? "" : "s"} remain unwitnessed.`;
  }
  return `All ${COURIER_TOTAL} inter-district courier processions from Threshold to Grimoire have been witnessed — every resident's handoff is sealed in the archive.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// WORLD SLICE 14 — THE FIRMAMENT & PROCEDURAL WEBAUDIO CHIME SYNTHESIZER
// ─────────────────────────────────────────────────────────────────────────────

/** Resolve a constellation by `id` (`"constellation-threshold"`), `code` (`"CST-01"`), or `district` (`"threshold"`). */
export function constellationFor(
  idOrCodeOrDistrict: string | null | undefined,
): DistrictConstellation | null {
  if (!idOrCodeOrDistrict) return null;
  const direct = CONSTELLATION_BY_ID.get(idOrCodeOrDistrict);
  if (direct) return direct;
  const byDistrict = CONSTELLATION_BY_DISTRICT.get(idOrCodeOrDistrict.toLowerCase());
  if (byDistrict) return byDistrict;
  const upper = idOrCodeOrDistrict.toUpperCase();
  return CONSTELLATIONS.find((c) => c.code === upper) ?? null;
}

/** Nearest constellation zenith horizontally from `viewer`, with distance and 8-wind compass bearing. */
export function nearestConstellation(
  viewer: WalkPoint,
  constellations: readonly DistrictConstellation[] = CONSTELLATIONS,
): { constellation: DistrictConstellation; horizontalDistance: number; bearingLabel: string } {
  let best: {
    constellation: DistrictConstellation;
    horizontalDistance: number;
    bearingLabel: string;
  } | null = null;
  for (const c of constellations) {
    const d = Math.hypot(c.zenith.x - viewer.x, c.zenith.z - viewer.z);
    if (!best || d < best.horizontalDistance) {
      best = {
        constellation: c,
        horizontalDistance: Math.round(d * 10) / 10,
        bearingLabel: compassBearingLabel(viewer, { x: c.zenith.x, z: c.zenith.z }),
      };
    }
  }
  return best!;
}

/** Next uncharted constellation horizontally nearest `viewer`, or `null` when all 8 are charted. */
export function nextUnchartedConstellation(
  chartedIds: readonly string[],
  viewer: WalkPoint,
  constellations: readonly DistrictConstellation[] = CONSTELLATIONS,
): {
  constellation: DistrictConstellation;
  horizontalDistance: number;
  bearingLabel: string;
} | null {
  const seen = new Set(chartedIds);
  let best: {
    constellation: DistrictConstellation;
    horizontalDistance: number;
    bearingLabel: string;
  } | null = null;
  for (const c of constellations) {
    if (seen.has(c.id)) continue;
    const d = Math.hypot(c.zenith.x - viewer.x, c.zenith.z - viewer.z);
    if (!best || d < best.horizontalDistance) {
      best = {
        constellation: c,
        horizontalDistance: Math.round(d * 10) / 10,
        bearingLabel: compassBearingLabel(viewer, { x: c.zenith.x, z: c.zenith.z }),
      };
    }
  }
  return best;
}

/** Progress across the 8 district constellations (`THE FIRMAMENT 0..8 / 8`). */
export function constellationProgress(chartedIds: readonly string[]): {
  charted: number;
  total: number;
  complete: boolean;
  missing: readonly DistrictConstellation[];
} {
  const seen = new Set(chartedIds);
  const missing = CONSTELLATIONS.filter((c) => !seen.has(c.id));
  const charted = CONSTELLATION_TOTAL - missing.length;
  return {
    charted,
    total: CONSTELLATION_TOTAL,
    complete: missing.length === 0,
    missing,
  };
}

/** Spoken by Orin, Halden, Vesper, and Wren as the visitor charts Aphelion's 8 constellations. */
export function constellationLine(chartedCount: number): string {
  const n = Math.max(0, Math.min(CONSTELLATION_TOTAL, Math.floor(chartedCount)));
  if (n === 0) {
    return `Eight constellations crown the night vault from Threshold to Grimoire (0 / ${CONSTELLATION_TOTAL} charted). Press M to open the Sky Map or C to sight the nearest zenith.`;
  }
  if (n < 4) {
    return `You have charted ${n} of ${CONSTELLATION_TOTAL} constellations in Aphelion's firmament — the southern meridian stars are fixed, while the high northern vault awaits your sighting.`;
  }
  if (n < CONSTELLATION_TOTAL) {
    return `${n} of ${CONSTELLATION_TOTAL} constellations are plotted on your astrolabe. Only ${CONSTELLATION_TOTAL - n} celestial figure${CONSTELLATION_TOTAL - n === 1 ? "" : "s"} remain uncharted.`;
  }
  return `All ${CONSTELLATION_TOTAL} constellations of the Firmament are charted — from the Gatekeeper's Key to the Open Folio, the night vault is yours to navigate.`;
}

export type ChimeEventKind =
  | "district"
  | "waystone"
  | "courier"
  | "constellation"
  | "weather"
  | "pilgrimage"
  | "resonance"
  | "commission";

export type ChimeNote = {
  hz: number;
  delayMs: number;
  durationMs: number;
  gain: number;
  waveform: "sine" | "triangle";
};

export type ChimeCue = {
  kind: ChimeEventKind;
  districtId: string;
  label: string;
  elevation: number;
  baseHz: number;
  filterCutoffHz: number;
  notes: readonly ChimeNote[];
  summary: string;
};

/**
 * Pure deterministic synthesis spec for Aphelion's procedural WebAudio chime synthesizer.
 * Keys harmonic pitches and lowpass filter brightness to:
 *  - the district's fundamental frequency (`rootHz`: 220 Hz at Threshold up to 440 Hz at Grimoire),
 *  - ground elevation (`0..8.0` m lifts harmonic pitch slightly and opens the lowpass filter from 900 Hz to 2180 Hz),
 *  - and the interaction kind (`district`, `waystone`, `courier`, `constellation`).
 */
export function buildChimeCue(params: {
  kind: ChimeEventKind;
  districtId?: string | null;
  elevation?: number;
}): ChimeCue {
  const rawDistrict = (params.districtId ?? "threshold").toLowerCase();
  const cst = CONSTELLATION_BY_DISTRICT.get(rawDistrict) ?? CONSTELLATIONS[0]!;
  const elev = Math.max(-4, Math.min(12, Number(params.elevation) || 0));
  const elevMultiplier = 1 + Math.max(0, elev) * 0.015;
  const baseHz = Math.round(cst.rootHz * elevMultiplier * 100) / 100;
  const filterCutoffHz = Math.round(900 + Math.max(0, elev) * 160);

  const ratios: readonly number[] =
    params.kind === "waystone"
      ? [1, 1.1892, 1.4983, 2.0]
      : params.kind === "courier"
        ? [1, 1.25, 1.5]
        : params.kind === "constellation"
          ? [1, 1.5, 2.0, 2.5]
          : params.kind === "weather"
            ? [1, 1.3348, 1.5874, 2.0]
            : params.kind === "pilgrimage"
              ? [1, 1.25, 1.4983, 1.875, 2.0]
              : params.kind === "resonance"
                ? [1, 1.25, 1.5, 1.875, 2.0]
                : params.kind === "commission"
                  ? [1, 1.2, 1.5, 1.8, 2.25]
                  : [1, 1.5, 2.0];

  const waveform: "sine" | "triangle" =
    params.kind === "courier" || params.kind === "commission" ? "triangle" : "sine";
  const stepDelay = params.kind === "constellation" ? 95 : params.kind === "waystone" ? 80 : 110;
  const durationMs = params.kind === "constellation" ? 620 : 480;

  const notes: ChimeNote[] = ratios.map((r, i) => ({
    hz: Math.round(baseHz * r * 100) / 100,
    delayMs: i * stepDelay,
    durationMs: durationMs + i * 60,
    gain: Math.round((0.14 / (1 + i * 0.22)) * 1000) / 1000,
    waveform,
  }));

  const kindLabel =
    params.kind === "waystone"
      ? "WAYSTONE ATTUNEMENT"
      : params.kind === "courier"
        ? "COURIER HANDOFF"
        : params.kind === "constellation"
          ? "CONSTELLATION SIGHTING"
          : params.kind === "weather"
            ? "ATMOSPHERE TIDE SHIFT"
            : params.kind === "pilgrimage"
              ? "PILGRIMAGE WAYPOINT"
              : params.kind === "resonance"
                ? "ECHO VAULT RESONANCE"
                : params.kind === "commission"
                  ? "GUILD COMMISSION SEAL"
                  : "DISTRICT RESONANCE";

  return {
    kind: params.kind,
    districtId: cst.district,
    label: `${cst.district.toUpperCase()} · ${kindLabel}`,
    elevation: Math.round(elev * 10) / 10,
    baseHz,
    filterCutoffHz,
    notes,
    summary: `${cst.district.toUpperCase()} · ${Math.round(baseHz)}HZ · ${filterCutoffHz}HZ LP`,
  };
}


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 15 — ATMOSPHERE TIDES (`WTH-01`..`WTH-08`) & GUIDED PILGRIMAGES (`PLG-01`..`PLG-04`).
 * ------------------------------------------------------------------------------------------- */

/** Look up a district weather state by id (`weather-threshold`), code (`WTH-01`), district (`threshold`), or phenomenon (`obsidian-rain`). */
export function weatherStateFor(
  idOrCodeOrDistrict: string | null | undefined,
): DistrictWeatherState | null {
  if (!idOrCodeOrDistrict) return null;
  const direct = WEATHER_BY_ID.get(idOrCodeOrDistrict);
  if (direct) return direct;
  const lower = idOrCodeOrDistrict.toLowerCase();
  const byDistrict = WEATHER_BY_DISTRICT.get(lower);
  if (byDistrict) return byDistrict;
  const upper = idOrCodeOrDistrict.toUpperCase();
  return (
    WEATHER_STATES.find(
      (w) => w.code === upper || w.phenomenon === lower,
    ) ?? null
  );
}

/**
 * Resolve the active district weather and tide atmosphere state at `viewer` (or an explicit
 * attuned override `overrideWeatherId`).
 */
export function atmosphereAt(
  viewer: Pt,
  overrideWeatherId?: string | null,
): {
  weather: DistrictWeatherState;
  phenomenon: AtmospherePhenomenon;
  elevation: number;
  tideOffsetM: number;
  effectiveFogDensity: number;
  summary: string;
} {
  const override = weatherStateFor(overrideWeatherId);
  const nearest = nearestConstellation(viewer);
  const weather =
    override ??
    WEATHER_BY_DISTRICT.get(nearest.constellation.district) ??
    WEATHER_STATES[0]!;
  return {
    weather,
    phenomenon: weather.phenomenon,
    elevation: weather.elevation,
    tideOffsetM: weather.tideOffsetM,
    effectiveFogDensity: weather.fogDensity,
    summary: `${weather.code} · ${weather.title} (${weather.tidePhase})`,
  };
}

/** Progress across the 8 district weather and tide states (`THE TIDES 0..8 / 8`). */
export function weatherProgress(witnessedIds: readonly string[]): {
  witnessed: number;
  total: number;
  complete: boolean;
  missing: readonly DistrictWeatherState[];
} {
  const seen = new Set(witnessedIds);
  const missing = WEATHER_STATES.filter((w) => !seen.has(w.id));
  const witnessed = WEATHER_TOTAL - missing.length;
  return {
    witnessed,
    total: WEATHER_TOTAL,
    complete: missing.length === 0,
    missing,
  };
}

/** Spoken by Mara, Nyx, Iris, Vesper, and Wren as the visitor attunes Aphelion's 8 atmosphere tides. */
export function weatherLine(witnessedCount: number): string {
  const n = Math.max(0, Math.min(WEATHER_TOTAL, Math.floor(witnessedCount)));
  if (n === 0) {
    return `Eight atmosphere and tide states govern Aphelion from Gatefall Obsidian Rain to Crown Archive Halide Aurora (0 / ${WEATHER_TOTAL} witnessed). Press T to open the Tide & Weather Almanac.`;
  }
  if (n < 4) {
    return `You have witnessed ${n} of ${WEATHER_TOTAL} district weather and tide states — the southern rain and rotunda mist are recorded, while the upper eclipse corona and halide aurora await.`;
  }
  if (n < WEATHER_TOTAL) {
    return `${n} of ${WEATHER_TOTAL} atmosphere tides are logged in your weather almanac. Only ${WEATHER_TOTAL - n} district phenomenon state${WEATHER_TOTAL - n === 1 ? "" : "s"} remain unwitnessed.`;
  }
  return `All ${WEATHER_TOTAL} district weather and tide states of Aphelion have been witnessed — from Threshold obsidian rain to Grimoire silver-halide aurora.`;
}

/** Look up a guided pilgrimage itinerary by id (`pilgrimage-lantern-threshold`) or code (`PLG-01`). */
export function pilgrimageFor(
  idOrCode: string | null | undefined,
): PilgrimageItinerary | null {
  if (!idOrCode) return null;
  const direct = PILGRIMAGE_BY_ID.get(idOrCode);
  if (direct) return direct;
  const upper = idOrCode.toUpperCase();
  return PILGRIMAGES.find((p) => p.code === upper) ?? null;
}

/** Canonical ledger key for a completed pilgrimage stop (`<pilgrimageId>:<stopId>`). */
export function pilgrimageStopKey(
  pilgrimageIdOrCode: string,
  stopOrderOrId: number | string,
): string {
  const p = pilgrimageFor(pilgrimageIdOrCode) ?? PILGRIMAGES[0]!;
  const stop =
    typeof stopOrderOrId === "number"
      ? (p.stops.find((s) => s.order === stopOrderOrId) ?? p.stops[0]!)
      : (p.stops.find((s) => s.id === stopOrderOrId) ?? p.stops[0]!);
  return `${p.id}:${stop.id}`;
}

/**
 * Next unvisited stop in a guided pilgrimage itinerary (cycles back to Stop 1 once all 4 stops
 * in that itinerary have been walked).
 */
export function nextPilgrimageStop(
  pilgrimageIdOrCode: string,
  completedKeys: readonly string[],
): {
  itinerary: PilgrimageItinerary;
  stop: PilgrimageStop;
  stopIndex: number;
  stopKey: string;
  allStopsCompleted: boolean;
} | null {
  const itinerary = pilgrimageFor(pilgrimageIdOrCode);
  if (!itinerary) return null;
  const seen = new Set(completedKeys);
  const unvisitedIdx = itinerary.stops.findIndex(
    (s) => !seen.has(`${itinerary.id}:${s.id}`),
  );
  const allStopsCompleted = unvisitedIdx === -1;
  const stopIndex = allStopsCompleted ? 0 : unvisitedIdx;
  const stop = itinerary.stops[stopIndex]!;
  return {
    itinerary,
    stop,
    stopIndex,
    stopKey: `${itinerary.id}:${stop.id}`,
    allStopsCompleted,
  };
}

/** Progress across all 4 guided pilgrimage itineraries (`0..4` itineraries, `0..16` stops). */
export function pilgrimageProgress(completedKeys: readonly string[]): {
  completedStops: number;
  totalStops: number;
  completedItineraries: number;
  totalItineraries: number;
  complete: boolean;
  byItinerary: Record<string, number>;
} {
  const seen = new Set(completedKeys);
  let completedStops = 0;
  let completedItineraries = 0;
  const byItinerary: Record<string, number> = {};
  for (const p of PILGRIMAGES) {
    let count = 0;
    for (const s of p.stops) {
      if (seen.has(`${p.id}:${s.id}`)) count++;
    }
    byItinerary[p.id] = count;
    completedStops += count;
    if (count === p.stops.length) completedItineraries++;
  }
  return {
    completedStops,
    totalStops: PILGRIMAGE_STOP_TOTAL,
    completedItineraries,
    totalItineraries: PILGRIMAGE_TOTAL,
    complete: completedStops === PILGRIMAGE_STOP_TOTAL,
    byItinerary,
  };
}

/** Spoken by Mara, Cinder, Halden, Vesper, and Wren as the visitor walks Aphelion's 4 pilgrimages. */
export function pilgrimageLine(
  completedStopsCount: number,
  completedItinerariesCount = 0,
): string {
  const n = Math.max(0, Math.min(PILGRIMAGE_STOP_TOTAL, Math.floor(completedStopsCount)));
  const cItin = Math.max(
    0,
    Math.min(PILGRIMAGE_TOTAL, Math.floor(completedItinerariesCount)),
  );
  if (n === 0) {
    return `Four guided pilgrimages (0 / ${PILGRIMAGE_STOP_TOTAL} stops across ${PILGRIMAGE_TOTAL} itineraries) trace Aphelion's elevation tiers. Press I to open the Pilgrimage Itineraries or P to walk the next stop.`;
  }
  if (n < PILGRIMAGE_STOP_TOTAL) {
    return `You have walked ${n} of ${PILGRIMAGE_STOP_TOTAL} pilgrimage stops (${cItin} of ${PILGRIMAGE_TOTAL} complete itineraries) across Aphelion's terraces and escarpments.`;
  }
  return `All ${PILGRIMAGE_TOTAL} guided pilgrimages across Aphelion (${PILGRIMAGE_STOP_TOTAL} / ${PILGRIMAGE_STOP_TOTAL} stops) have been walked — from the Horn-Gate Rain Lintel to the Grimoire Colophon Lectern.`;
}


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 16 — HARMONIC RESONANCE CHAMBERS / ACOUSTIC ECHO VAULTS (`RES-01`..`RES-08`)
 * & NOCTURNAL ARTISAN GUILD COMMISSIONS (`GLD-01`..`GLD-08`, 24 STAGES).
 * ------------------------------------------------------------------------------------------- */

/** Look up a district resonance chamber by id (`resonance-threshold`), code (`RES-01`), district (`threshold`), or acoustic mode (`sub-bass-cistern`). */
export function resonanceChamberFor(
  idOrCodeOrDistrict: string | null | undefined,
): DistrictResonanceChamber | null {
  if (!idOrCodeOrDistrict) return null;
  const direct = RESONANCE_BY_ID.get(idOrCodeOrDistrict);
  if (direct) return direct;
  const lower = idOrCodeOrDistrict.toLowerCase();
  const byDistrict = RESONANCE_BY_DISTRICT.get(lower);
  if (byDistrict) return byDistrict;
  const upper = idOrCodeOrDistrict.toUpperCase();
  return (
    RESONANCE_CHAMBERS.find(
      (r) => r.code === upper || r.acousticMode === lower,
    ) ?? null
  );
}

/**
 * Resolve the active district harmonic resonance chamber and acoustic echo state at `viewer`
 * (or an explicit sounded override `overrideResonanceId`).
 */
export function resonanceAt(
  viewer: Pt,
  overrideResonanceId?: string | null,
): {
  chamber: DistrictResonanceChamber;
  acousticMode: AcousticVaultMode;
  fundamentalHz: number;
  harmonicHz: number;
  reverbDecaySec: number;
  echoOrder: number;
  elevation: number;
  summary: string;
} {
  const override = resonanceChamberFor(overrideResonanceId);
  const nearest = nearestConstellation(viewer);
  const chamber =
    override ??
    RESONANCE_BY_DISTRICT.get(nearest.constellation.district) ??
    RESONANCE_CHAMBERS[0]!;
  const harmonicHz =
    Math.round(chamber.fundamentalHz * chamber.overtoneRatio * 100) / 100;
  return {
    chamber,
    acousticMode: chamber.acousticMode,
    fundamentalHz: chamber.fundamentalHz,
    harmonicHz,
    reverbDecaySec: chamber.reverbDecaySec,
    echoOrder: chamber.echoOrder,
    elevation: chamber.elevation,
    summary: `${chamber.code} · ${chamber.title} (${chamber.fundamentalHz}Hz → ${harmonicHz}Hz · ${chamber.reverbDecaySec.toFixed(1)}s DECAY)`,
  };
}

/** Progress across the 8 district harmonic resonance chambers (`THE ECHO VAULTS 0..8 / 8`). */
export function resonanceProgress(soundedIds: readonly string[]): {
  sounded: number;
  total: number;
  complete: boolean;
  missing: readonly DistrictResonanceChamber[];
} {
  const seen = new Set(soundedIds);
  const missing = RESONANCE_CHAMBERS.filter((r) => !seen.has(r.id));
  const sounded = RESONANCE_TOTAL - missing.length;
  return {
    sounded,
    total: RESONANCE_TOTAL,
    complete: missing.length === 0,
    missing,
  };
}

/** Spoken by Hollow, Moth, Cinder, Halden, Vesper, and Wren as the visitor sounds Aphelion's 8 echo vaults. */
export function resonanceLine(soundedCount: number): string {
  const n = Math.max(0, Math.min(RESONANCE_TOTAL, Math.floor(soundedCount)));
  if (n === 0) {
    return `Eight harmonic resonance chambers and acoustic echo vaults (` +
      `0 / ${RESONANCE_TOTAL} sounded) tune Aphelion from the 220 Hz Horn-Gate Cistern to the 440 Hz Folio Whispering Gallery. Press V to open the Echo Vaults.`;
  }
  if (n < 4) {
    return `You have sounded ${n} of ${RESONANCE_TOTAL} district echo vaults — the lower sub-bass cisterns and whispering rotundas are resonating while the upper parabolic mirrors and belfries await.`;
  }
  if (n < RESONANCE_TOTAL) {
    return `${n} of ${RESONANCE_TOTAL} harmonic resonance chambers are recorded in your acoustic ledger. Only ${RESONANCE_TOTAL - n} echo vault${RESONANCE_TOTAL - n === 1 ? "" : "s"} remain unsounded.`;
  }
  return `All ${RESONANCE_TOTAL} harmonic resonance chambers across Aphelion (220 Hz to 440 Hz) have been sounded and locked in standing-wave phase.`;
}

/** Look up a nocturnal artisan guild commission by id (`commission-threshold`), code (`GLD-01`), or district (`threshold`). */
export function guildCommissionFor(
  idOrCodeOrDistrict: string | null | undefined,
): ArtisanGuildCommission | null {
  if (!idOrCodeOrDistrict) return null;
  const direct = GUILD_COMMISSION_BY_ID.get(idOrCodeOrDistrict);
  if (direct) return direct;
  const lower = idOrCodeOrDistrict.toLowerCase();
  const byDistrict = GUILD_COMMISSION_BY_DISTRICT.get(lower);
  if (byDistrict) return byDistrict;
  const upper = idOrCodeOrDistrict.toUpperCase();
  return GUILD_COMMISSIONS.find((g) => g.code === upper) ?? null;
}

/** Canonical ledger key for a completed guild commission stage (`<commissionId>:<stageId>`). */
export function guildStageKey(
  commissionIdOrCode: string,
  stageOrderOrId: number | string,
): string {
  const g = guildCommissionFor(commissionIdOrCode) ?? GUILD_COMMISSIONS[0]!;
  const stage =
    typeof stageOrderOrId === "number"
      ? (g.stages.find((s) => s.order === stageOrderOrId) ?? g.stages[0]!)
      : (g.stages.find((s) => s.id === stageOrderOrId) ?? g.stages[0]!);
  return `${g.id}:${stage.id}`;
}

/**
 * Next uncompleted craft stage in a nocturnal artisan guild commission (cycles back to Stage 1
 * once all 3 stages in that commission have been sealed).
 */
export function nextGuildCommissionStage(
  commissionIdOrCode: string,
  completedKeys: readonly string[],
): {
  commission: ArtisanGuildCommission;
  stage: GuildCommissionStage;
  stageIndex: number;
  stageKey: string;
  allStagesCompleted: boolean;
} | null {
  const commission = guildCommissionFor(commissionIdOrCode);
  if (!commission) return null;
  const seen = new Set(completedKeys);
  const unvisitedIdx = commission.stages.findIndex(
    (s) => !seen.has(`${commission.id}:${s.id}`),
  );
  const allStagesCompleted = unvisitedIdx === -1;
  const stageIndex = allStagesCompleted ? 0 : unvisitedIdx;
  const stage = commission.stages[stageIndex]!;
  return {
    commission,
    stage,
    stageIndex,
    stageKey: `${commission.id}:${stage.id}`,
    allStagesCompleted,
  };
}

/** Progress across all 8 nocturnal artisan guild commissions (`0..8` commissions, `0..24` craft stages). */
export function guildCommissionProgress(completedKeys: readonly string[]): {
  completedStages: number;
  totalStages: number;
  completedCommissions: number;
  totalCommissions: number;
  complete: boolean;
  byCommission: Record<string, number>;
} {
  const seen = new Set(completedKeys);
  let completedStages = 0;
  let completedCommissions = 0;
  const byCommission: Record<string, number> = {};
  for (const g of GUILD_COMMISSIONS) {
    let count = 0;
    for (const s of g.stages) {
      if (seen.has(`${g.id}:${s.id}`)) count++;
    }
    byCommission[g.id] = count;
    completedStages += count;
    if (count === g.stages.length) completedCommissions++;
  }
  return {
    completedStages,
    totalStages: GUILD_STAGE_TOTAL,
    completedCommissions,
    totalCommissions: GUILD_COMMISSION_TOTAL,
    complete: completedStages === GUILD_STAGE_TOTAL,
    byCommission,
  };
}

/** Spoken by Sable, Lyra, Iris, Halden, Vesper, and Wren as the visitor completes Aphelion's 8 guild commissions. */
export function guildCommissionLine(
  completedStagesCount: number,
  completedCommissionsCount = 0,
): string {
  const n = Math.max(0, Math.min(GUILD_STAGE_TOTAL, Math.floor(completedStagesCount)));
  const cComm = Math.max(
    0,
    Math.min(GUILD_COMMISSION_TOTAL, Math.floor(completedCommissionsCount)),
  );
  if (n === 0) {
    return `Eight nocturnal artisan guild commissions (0 / ${GUILD_STAGE_TOTAL} craft stages across ${GUILD_COMMISSION_TOTAL} guilds) pair all sixteen residents across Aphelion. Press U to open Guild Commissions or K to advance the active craft stage.`;
  }
  if (n < GUILD_STAGE_TOTAL) {
    return `You have forged ${n} of ${GUILD_STAGE_TOTAL} artisan guild stages (${cComm} of ${GUILD_COMMISSION_TOTAL} commissions sealed) across Aphelion's workshops.`;
  }
  return `All ${GUILD_COMMISSION_TOTAL} nocturnal artisan guild commissions across Aphelion (${GUILD_STAGE_TOTAL} / ${GUILD_STAGE_TOTAL} craft stages) have been forged and sealed in the echo vaults.`;
}
