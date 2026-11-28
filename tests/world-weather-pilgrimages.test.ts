import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DISTRICTS, STANDING_DISTRICTS } from "../src/witchcraft/districts";
import {
  CONSTELLATION_BY_ID,
  NPC_BY_ID,
  PILGRIMAGE_BY_ID,
  PILGRIMAGE_STOP_TOTAL,
  PILGRIMAGE_TOTAL,
  PILGRIMAGES,
  WEATHER_BY_DISTRICT,
  WEATHER_BY_ID,
  WEATHER_STATES,
  WEATHER_TOTAL,
} from "../src/witchcraft/lore";
import {
  ATMOSPHERE_CANOPY_BY_ID,
  ATMOSPHERE_CANOPY_MASSING,
  ATMOSPHERE_PARTICLE_TOTAL,
  PILGRIMAGE_BEACON_TOTAL,
  PILGRIMAGE_ROUTE_BY_ID,
  PILGRIMAGE_ROUTE_MASSING,
  atmosphereCanopyFor,
  massingFor,
  pilgrimageRouteFor,
} from "../src/witchcraft/massing";
import {
  atmosphereAt,
  buildChimeCue,
  nextPilgrimageStop,
  pilgrimageFor,
  pilgrimageLine,
  pilgrimageProgress,
  pilgrimageStopKey,
  weatherLine,
  weatherProgress,
  weatherStateFor,
} from "../src/witchcraft/world-life";

test("Slice 15 — eight district weather and tide states (WTH-01..WTH-08) cover all 8 districts and 4 elevation-keyed phenomena with 162 canopy motes", () => {
  assert.equal(WEATHER_TOTAL, 8);
  assert.equal(WEATHER_STATES.length, 8);
  assert.equal(ATMOSPHERE_CANOPY_MASSING.length, 8);
  assert.equal(ATMOSPHERE_PARTICLE_TOTAL, 162);

  assert.deepEqual(
    WEATHER_STATES.map((w) => w.code),
    ["WTH-01", "WTH-02", "WTH-03", "WTH-04", "WTH-05", "WTH-06", "WTH-07", "WTH-08"],
  );

  const allDistrictIds = new Set([
    ...STANDING_DISTRICTS.map((d) => d.id),
    ...DISTRICTS.map((d) => d.id),
  ]);
  const coveredDistricts = new Set<string>();
  const phenomena = new Set<string>();

  for (const w of WEATHER_STATES) {
    assert.equal(WEATHER_BY_ID.get(w.id), w);
    assert.equal(WEATHER_BY_DISTRICT.get(w.district), w);
    assert.equal(weatherStateFor(w.id), w);
    assert.equal(weatherStateFor(w.code), w);
    assert.equal(weatherStateFor(w.district), w);
    assert.equal(allDistrictIds.has(w.district), true);
    assert.equal(NPC_BY_ID.has(w.keeper), true);
    coveredDistricts.add(w.district);
    phenomena.add(w.phenomenon);

    const dy = massingFor(w.district)?.elevation ?? 0;
    assert.equal(w.elevation, dy);
    assert.ok(w.canopyY >= dy + 14 && w.canopyY <= dy + 22);
    assert.ok(w.fogDensity >= 0.004 && w.fogDensity <= 0.01);

    const cm = atmosphereCanopyFor(w.id);
    assert.ok(cm);
    assert.equal(ATMOSPHERE_CANOPY_BY_ID.get(w.id), cm);
    assert.equal(atmosphereCanopyFor(w.district), cm);
    assert.equal(atmosphereCanopyFor(w.code), cm);
    assert.equal(cm.particles.length, w.particleCount);
  }

  assert.equal(coveredDistricts.size, 8);
  assert.deepEqual(
    [...phenomena].sort(),
    ["chasm-mist", "eclipse-corona", "obsidian-rain", "silver-aurora"],
  );
});

test("Slice 15 — atmosphereAt, weatherProgress, weatherLine, and buildChimeCue(weather) track district tide shifts", () => {
  const atGate = atmosphereAt({ x: 0, z: 10 });
  assert.equal(atGate.weather.code, "WTH-01");
  assert.equal(atGate.phenomenon, "obsidian-rain");

  const overridden = atmosphereAt({ x: 0, z: 10 }, "WTH-08");
  assert.equal(overridden.weather.code, "WTH-08");
  assert.equal(overridden.weather.district, "grimoire");
  assert.equal(overridden.phenomenon, "silver-aurora");

  const wp0 = weatherProgress([]);
  assert.equal(wp0.witnessed, 0);
  assert.equal(wp0.total, 8);
  assert.equal(wp0.complete, false);
  assert.match(weatherLine(0), /0 \/ 8 witnessed/);

  const wp3 = weatherProgress(["weather-threshold", "weather-crossroads", "weather-anima"]);
  assert.equal(wp3.witnessed, 3);
  assert.match(weatherLine(3), /3 of 8 district weather and tide states/);

  const wp7 = weatherProgress(WEATHER_STATES.slice(0, 7).map((w) => w.id));
  assert.equal(wp7.witnessed, 7);
  assert.match(weatherLine(7), /Only 1 district phenomenon state remain/);

  const wp8 = weatherProgress(WEATHER_STATES.map((w) => w.id));
  assert.equal(wp8.witnessed, 8);
  assert.equal(wp8.complete, true);
  assert.match(weatherLine(8), /All 8 district weather and tide states of Aphelion have been witnessed/);

  const cue = buildChimeCue({ kind: "weather", districtId: "grimoire", elevation: 8.0 });
  assert.equal(cue.notes.length, 4);
  assert.match(cue.label, /GRIMOIRE · ATMOSPHERE TIDE SHIFT/);
});

test("Slice 15 — four guided multi-stop pilgrimage itineraries (PLG-01..PLG-04, 16 stops) traverse all 8 districts with 3D route beacons", () => {
  assert.equal(PILGRIMAGE_TOTAL, 4);
  assert.equal(PILGRIMAGES.length, 4);
  assert.equal(PILGRIMAGE_STOP_TOTAL, 16);
  assert.equal(PILGRIMAGE_ROUTE_MASSING.length, 4);
  assert.equal(PILGRIMAGE_BEACON_TOTAL, 16);

  const visitedDistricts = new Set<string>();
  for (const p of PILGRIMAGES) {
    assert.equal(PILGRIMAGE_BY_ID.get(p.id), p);
    assert.equal(pilgrimageFor(p.id), p);
    assert.equal(pilgrimageFor(p.code), p);
    assert.equal(NPC_BY_ID.has(p.guide), true);
    assert.equal(p.stops.length, 4);

    const rm = pilgrimageRouteFor(p.id);
    assert.ok(rm);
    assert.equal(PILGRIMAGE_ROUTE_BY_ID.get(p.id), rm);
    assert.equal(pilgrimageRouteFor(p.code), rm);
    assert.equal(rm.beacons.length, 4);
    assert.equal(rm.segments.length, 3);

    for (const s of p.stops) {
      visitedDistricts.add(s.district);
      assert.equal(NPC_BY_ID.has(s.keeper), true);
      assert.equal(WEATHER_BY_ID.has(s.weatherId), true);
      assert.equal(CONSTELLATION_BY_ID.has(s.constellationId), true);
    }
  }
  assert.equal(visitedDistricts.size, 8);

  const n0 = nextPilgrimageStop("PLG-01", []);
  assert.ok(n0);
  assert.equal(n0.stop.order, 1);
  assert.equal(n0.allStopsCompleted, false);

  const k1 = pilgrimageStopKey("PLG-01", 1);
  const n1 = nextPilgrimageStop("PLG-01", [k1]);
  assert.ok(n1);
  assert.equal(n1.stop.order, 2);

  const allKeys = PILGRIMAGES.flatMap((p) => p.stops.map((s) => pilgrimageStopKey(p.id, s.id)));
  const ppAll = pilgrimageProgress(allKeys);
  assert.equal(ppAll.completedStops, 16);
  assert.equal(ppAll.completedItineraries, 4);
  assert.equal(ppAll.complete, true);
  assert.match(pilgrimageLine(0, 0), /0 \/ 16 stops across 4 itineraries/);
  assert.match(pilgrimageLine(5, 1), /5 of 16 pilgrimage stops \(1 of 4 complete itineraries\)/);
  assert.match(pilgrimageLine(16, 4), /All 4 guided pilgrimages across Aphelion \(16 \/ 16 stops\) have been walked/);

  const pCue = buildChimeCue({ kind: "pilgrimage", districtId: "eidolon", elevation: 4.0 });
  assert.equal(pCue.notes.length, 5);
  assert.match(pCue.label, /EIDOLON · PILGRIMAGE WAYPOINT/);
});

test("Slice 15 — world.tsx wires 3D atmosphere canopy motes, pilgrimage beacons, Tide & Weather Almanac modal, and Guided Pilgrimages modal", () => {
  const src = fs.readFileSync("src/witchcraft/world.tsx", "utf8");
  assert.ok(src.includes("ATMOSPHERE_CANOPY_MASSING"));
  assert.ok(src.includes("PILGRIMAGE_ROUTE_MASSING"));
  assert.ok(src.includes("dataset.weatherStates=String(ATMOSPHERE_CANOPY_MASSING.length)"));
  assert.ok(src.includes("dataset.atmosphereParticles=String(ATMOSPHERE_PARTICLE_TOTAL)"));
  assert.ok(src.includes("dataset.pilgrimages=String(PILGRIMAGE_ROUTE_MASSING.length)"));
  assert.ok(src.includes("dataset.pilgrimageStops=String(PILGRIMAGE_BEACON_TOTAL)"));
  assert.ok(src.includes("world-walk-weather"));
  assert.ok(src.includes("world-walk-pilgrimages"));
  assert.ok(src.includes("world-weather-modal"));
  assert.ok(src.includes("world-pilgrimage-modal"));
  assert.ok(src.includes("CAST ATMOSPHERE TRACE IN WORKBENCH"));
  assert.ok(src.includes("CAST PILGRIMAGE TRACE IN WORKBENCH"));
});
