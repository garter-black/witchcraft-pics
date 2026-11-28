import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_DISTRICTS,
  DISTRICTS,
  STANDING_DISTRICTS,
  standingDistrictFor,
} from "../src/witchcraft/districts";
import {
  ALL_DISTRICT_LORE,
  DISTRICT_LORE,
  NPC_BY_ID,
  NPCS,
  STANDING_DISTRICT_LORE,
} from "../src/witchcraft/lore";
import {
  STANDING_MASSING,
  groundHeightAt,
  headroomAt,
  roomAt,
  standingMassingFor,
} from "../src/witchcraft/massing";
import {
  allDistrictLore,
  anyDistrictLoreFor,
  anyKeeperOf,
  keeperOf,
  loreFor,
  placeOf,
  residentsOf,
  standingKeeperOf,
  standingLoreFor,
} from "../src/witchcraft/world-life";

test("Slice 11 — the two standing places (Threshold & Crossroads) have full district definitions, canon, laws, keepers, and open-sky massing", () => {
  assert.equal(DISTRICTS.length, 6, "six tool districts remain frozen");
  assert.equal(STANDING_DISTRICTS.length, 2, "two standing-place districts exist");
  assert.equal(ALL_DISTRICTS.length, 8, "eight total districts across Aphelion");
  assert.deepEqual(
    STANDING_DISTRICTS.map((d) => d.id),
    ["threshold", "crossroads"],
  );

  assert.equal(STANDING_DISTRICT_LORE.length, 2);
  assert.equal(ALL_DISTRICT_LORE.length, 8);
  assert.equal(allDistrictLore().length, 8);

  const threshold = standingDistrictFor("threshold");
  const crossroads = standingDistrictFor("crossroads");
  assert.ok(threshold && crossroads);
  assert.equal(standingDistrictFor("anima"), null);
  assert.equal(standingDistrictFor(null), null);

  // Standing-place lore is distinct from tool-district loreFor() so tool-district invariants hold,
  // while standingLoreFor() and anyDistrictLoreFor() resolve both standing places cleanly.
  assert.equal(loreFor("threshold"), null);
  assert.equal(loreFor("crossroads"), null);

  const thresholdLore = standingLoreFor("threshold");
  const crossroadsLore = standingLoreFor("crossroads");
  assert.ok(thresholdLore && crossroadsLore);
  assert.equal(thresholdLore!.epithet, "THE OBSIDIAN GATEHOUSE");
  assert.equal(thresholdLore!.keeper, "hollow");
  assert.ok(thresholdLore!.canon.length > 100);
  assert.ok(thresholdLore!.law.length > 25);

  assert.equal(crossroadsLore!.epithet, "THE COMPASS ROTUNDA");
  assert.equal(crossroadsLore!.keeper, "wren");
  assert.ok(crossroadsLore!.canon.length > 100);
  assert.ok(crossroadsLore!.law.length > 25);

  assert.equal(anyDistrictLoreFor("anima")?.keeper, "sable");
  assert.equal(anyDistrictLoreFor("threshold")?.keeper, "hollow");
  assert.equal(anyDistrictLoreFor("crossroads")?.keeper, "wren");
  assert.equal(anyDistrictLoreFor("nosuch"), null);

  assert.equal(standingKeeperOf("threshold")?.id, "hollow");
  assert.equal(standingKeeperOf("crossroads")?.id, "wren");
  assert.equal(standingKeeperOf("anima"), null);
  assert.equal(anyKeeperOf("threshold")?.id, "hollow");
  assert.equal(anyKeeperOf("crossroads")?.id, "wren");
  assert.equal(anyKeeperOf("grimoire")?.id, "vesper");

  // Standing-place 3D massing sits on the open plaza (elevation 0) without enclosing roof or chamber walls.
  assert.equal(STANDING_MASSING.length, 2);
  for (const sd of STANDING_DISTRICTS) {
    const sm = standingMassingFor(sd.id);
    assert.ok(sm, `missing standingMassingFor(${sd.id})`);
    assert.equal(sm!.centre.x, sd.x);
    assert.equal(sm!.centre.z, sd.z);
    assert.equal(sm!.elevation, 0);
    assert.ok(sm!.ringRadius >= 11 && sm!.pylonSpan >= 8 && sm!.pylonHeight >= 14 && sm!.crown >= 22);
    assert.equal(groundHeightAt(sm!.centre), 0);
    assert.equal(roomAt(sm!.centre), null);
    assert.equal(headroomAt(sm!.centre), null);
  }
  assert.equal(standingMassingFor("anima"), null);
});

test("Slice 11 — Aphelion carries 16 residents (2 per district across all 6 tool districts and both standing places) with unique places and crafts", () => {
  assert.equal(NPCS.length, 16);
  const expectedPairs: ReadonlyArray<[string, string, string]> = [
    ["threshold", "hollow", "nyx"],
    ["crossroads", "wren", "cassia"],
    ["anima", "sable", "lyra"],
    ["nocturne", "moth", "sorrel"],
    ["eidolon", "cinder", "tarn"],
    ["phantasm", "iris", "pell"],
    ["aevum", "halden", "orin"],
    ["grimoire", "vesper", "kestrel"],
  ];

  for (const [districtId, keeperId, fellowId] of expectedPairs) {
    const list = residentsOf(districtId);
    assert.equal(list.length, 2, `${districtId} should have 2 residents (keeper + fellow)`);
    assert.equal(list[0]!.id, keeperId, `${districtId} primary keeper is ${keeperId}`);
    assert.equal(list[1]!.id, fellowId, `${districtId} second-circle resident is ${fellowId}`);
    const fellow = NPC_BY_ID.get(fellowId)!;
    assert.ok(fellow, `resident ${fellowId} exists`);
    assert.equal(fellow.district, districtId);
    assert.ok(fellow.place && fellow.place.includes("·"), `${fellowId} carries a specific atelier/post label`);
    assert.equal(placeOf(fellow), fellow.place);
  }
  assert.deepEqual(residentsOf(null), []);
});

test("Slice 11 — world.tsx and witchcraft.css wire standing-place districts and fellow residents into the 3D scene and arrival UI", () => {
  const worldSrc = fs.readFileSync(path.resolve("src/witchcraft/world.tsx"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve("src/witchcraft/witchcraft.css"), "utf8");

  assert.ok(worldSrc.includes('className="world-standing-districts"'), "world-standing-districts nav wired");
  assert.ok(worldSrc.includes("data-standing-arrival={sd.id}"), "standing district arrival card wired");
  assert.ok(worldSrc.includes("renderer.domElement.dataset.standingDistricts"), "canvas dataset.standingDistricts wired");
  assert.ok(worldSrc.includes("for(const sm of STANDING_MASSING)"), "3D STANDING_MASSING geometry loop wired");
  assert.ok(cssSrc.includes(".world-standing-districts"), "witchcraft.css styles .world-standing-districts");
});
