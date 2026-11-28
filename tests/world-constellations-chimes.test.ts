import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DISTRICTS, STANDING_DISTRICTS } from "../src/witchcraft/districts";
import {
  CONSTELLATION_BY_DISTRICT,
  CONSTELLATION_BY_ID,
  CONSTELLATION_TOTAL,
  CONSTELLATIONS,
  NPC_BY_ID,
} from "../src/witchcraft/lore";
import {
  CONSTELLATION_STAR_TOTAL,
  CONSTELLATION_VAULT_BY_ID,
  CONSTELLATION_VAULT_MASSING,
  constellationVaultFor,
  massingFor,
} from "../src/witchcraft/massing";
import {
  buildChimeCue,
  constellationFor,
  constellationLine,
  constellationProgress,
  nearestConstellation,
  nextUnchartedConstellation,
} from "../src/witchcraft/world-life";

test("Slice 14 — eight district constellations (CST-01..CST-08) crown all 8 districts high in the night vault with 35 named stars", () => {
  assert.equal(CONSTELLATION_TOTAL, 8);
  assert.equal(CONSTELLATIONS.length, 8);
  assert.equal(CONSTELLATION_VAULT_MASSING.length, 8);
  assert.equal(CONSTELLATION_STAR_TOTAL, 35);

  const codes = CONSTELLATIONS.map((c) => c.code);
  assert.deepEqual(codes, [
    "CST-01",
    "CST-02",
    "CST-03",
    "CST-04",
    "CST-05",
    "CST-06",
    "CST-07",
    "CST-08",
  ]);

  const allDistrictIds = new Set([
    ...STANDING_DISTRICTS.map((d) => d.id),
    ...DISTRICTS.map((d) => d.id),
  ]);
  const coveredDistricts = new Set<string>();

  for (const c of CONSTELLATIONS) {
    assert.equal(CONSTELLATION_BY_ID.get(c.id), c);
    assert.equal(CONSTELLATION_BY_DISTRICT.get(c.district), c);
    assert.equal(constellationFor(c.id), c);
    assert.equal(constellationFor(c.code), c);
    assert.equal(constellationFor(c.district), c);
    assert.equal(allDistrictIds.has(c.district), true, `${c.code} must belong to a valid district`);
    assert.equal(NPC_BY_ID.has(c.keeper), true, `${c.code} must reference a valid keeper`);
    coveredDistricts.add(c.district);

    const dy = massingFor(c.district)?.elevation ?? 0;
    assert.ok(c.zenith.y >= dy + 35, `${c.code} zenith must sit high in the night vault above its district`);
    assert.ok(c.stars.length >= 4, `${c.code} must have at least 4 named stars`);
    assert.ok(c.edges.length >= 3, `${c.code} must have at least 3 constellation edges`);
    assert.ok(c.rootHz >= 220 && c.rootHz <= 440, `${c.code} rootHz must be within 220..440 Hz`);

    const vm = constellationVaultFor(c.id);
    assert.ok(vm);
    assert.equal(CONSTELLATION_VAULT_BY_ID.get(c.id), vm);
    assert.equal(constellationVaultFor(c.district), vm);
    assert.equal(vm.worldStars.length, c.stars.length);
    assert.equal(vm.segments.length, c.edges.length);
  }

  assert.equal(coveredDistricts.size, 8);
});

test("Slice 14 — nearestConstellation, nextUnchartedConstellation, constellationProgress, and constellationLine track firmament sightings", () => {
  const nearThreshold = nearestConstellation({ x: 12, z: 10.2 });
  assert.equal(nearThreshold.constellation.code, "CST-01");
  assert.equal(nearThreshold.constellation.district, "threshold");

  const next0 = nextUnchartedConstellation([], { x: 12, z: 10.2 });
  assert.ok(next0);
  assert.equal(next0.constellation.code, "CST-01");

  const p0 = constellationProgress([]);
  assert.equal(p0.charted, 0);
  assert.equal(p0.total, 8);
  assert.equal(p0.complete, false);
  assert.match(constellationLine(0), /0 \/ 8 charted/);

  const p3 = constellationProgress([
    "constellation-threshold",
    "constellation-crossroads",
    "constellation-anima",
  ]);
  assert.equal(p3.charted, 3);
  assert.equal(p3.complete, false);
  assert.match(constellationLine(3), /3 of 8 constellations/);

  const p7 = constellationProgress(CONSTELLATIONS.slice(0, 7).map((c) => c.id));
  assert.equal(p7.charted, 7);
  assert.match(constellationLine(7), /Only 1 celestial figure remain/);

  const allIds = CONSTELLATIONS.map((c) => c.id);
  const p8 = constellationProgress(allIds);
  assert.equal(p8.charted, 8);
  assert.equal(p8.complete, true);
  assert.equal(nextUnchartedConstellation(allIds, { x: 0, z: 0 }), null);
  assert.match(constellationLine(8), /All 8 constellations of the Firmament are charted/);
});

test("Slice 14 — buildChimeCue synthesizes deterministic harmonic chimes keyed to district rootHz, elevation, and interaction kind", () => {
  const lowDistrict = buildChimeCue({ kind: "district", districtId: "threshold", elevation: 0 });
  const highDistrict = buildChimeCue({ kind: "district", districtId: "grimoire", elevation: 8.0 });

  assert.equal(lowDistrict.districtId, "threshold");
  assert.equal(lowDistrict.baseHz, 220);
  assert.equal(lowDistrict.filterCutoffHz, 900);
  assert.equal(lowDistrict.notes.length, 3);
  assert.equal(lowDistrict.notes[0]!.waveform, "sine");

  assert.equal(highDistrict.districtId, "grimoire");
  assert.ok(highDistrict.baseHz > 440, "elevated Grimoire plateau lifts harmonic baseHz above 440 Hz");
  assert.equal(highDistrict.filterCutoffHz, 2180);
  assert.equal(highDistrict.notes.length, 3);

  const waystoneCue = buildChimeCue({ kind: "waystone", districtId: "anima", elevation: 2.0 });
  assert.equal(waystoneCue.notes.length, 4);
  assert.match(waystoneCue.label, /ANIMA · WAYSTONE ATTUNEMENT/);

  const courierCue = buildChimeCue({ kind: "courier", districtId: "nocturne", elevation: 2.0 });
  assert.equal(courierCue.notes.length, 3);
  assert.equal(courierCue.notes[0]!.waveform, "triangle");
  assert.match(courierCue.label, /NOCTURNE · COURIER HANDOFF/);

  const cstCue = buildChimeCue({ kind: "constellation", districtId: "aevum", elevation: 6.0 });
  assert.equal(cstCue.notes.length, 4);
  assert.match(cstCue.label, /AEVUM · CONSTELLATION SIGHTING/);
  assert.match(cstCue.summary, /AEVUM · \d+HZ · 1860HZ LP/);
});

test("Slice 14 — world.tsx wires 3D constellation vault stars, Sky Map modal, procedural WebAudio chime HUD, and keeper firmament lines", () => {
  const src = fs.readFileSync("src/witchcraft/world.tsx", "utf8");
  assert.ok(src.includes("CONSTELLATION_VAULT_MASSING"));
  assert.ok(src.includes("dataset.constellations=String(CONSTELLATION_VAULT_MASSING.length)"));
  assert.ok(src.includes("dataset.constellationStars=String(CONSTELLATION_STAR_TOTAL)"));
  assert.ok(src.includes("world-walk-constellations"));
  assert.ok(src.includes("world-constellation-modal"));
  assert.ok(src.includes("world-skymap-modal"));
  assert.ok(src.includes("world-chime-hud"));
  assert.ok(src.includes("CAST CELESTIAL TRACE IN WORKBENCH"));
  assert.ok(src.includes("constellationLine(firmamentLedger.charted)"));
  assert.ok(src.includes("THE FIRMAMENT"));
});
