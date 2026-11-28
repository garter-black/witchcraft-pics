import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DISTRICTS, STATIONS } from "../src/witchcraft/districts";
import {
  COURIER_RELAY_BY_ID,
  COURIER_RELAYS,
  COURIER_TOTAL,
  NPC_BY_ID,
  NPCS,
} from "../src/witchcraft/lore";
import {
  basinAt,
  COURIER_RELAY_MASSING,
  courierRelayMassingFor,
  isStandingWall,
  nearestApproachStation,
  STATION_APPROACH_REACH,
  STATION_PLATE_BY_ID,
  STATION_PLATE_MASSING,
  stationPlateFor,
  worldSurfaceAt,
} from "../src/witchcraft/massing";
import {
  activeCourierHandoffs,
  courierLine,
  courierProgress,
  courierRelayFor,
  courierStateAt,
  nearestCourierRelay,
  nextUnwitnessedCourier,
} from "../src/witchcraft/world-life";

test("Slice 13 — eight inter-district courier relays (CRL-01..CRL-08) pair all 16 unique residents on walkable ground", () => {
  assert.equal(COURIER_TOTAL, 8);
  assert.equal(COURIER_RELAYS.length, 8);
  assert.equal(COURIER_RELAY_MASSING.length, 8);

  const codes = COURIER_RELAYS.map((r) => r.code);
  assert.deepEqual(codes, [
    "CRL-01",
    "CRL-02",
    "CRL-03",
    "CRL-04",
    "CRL-05",
    "CRL-06",
    "CRL-07",
    "CRL-08",
  ]);

  const participants = new Set<string>();
  const districtsTouched = new Set<string>();
  for (const r of COURIER_RELAYS) {
    assert.equal(COURIER_RELAY_BY_ID.get(r.id), r);
    assert.equal(courierRelayFor(r.id), r);
    assert.equal(courierRelayFor(r.code), r);
    assert.equal(NPC_BY_ID.has(r.sender), true);
    assert.equal(NPC_BY_ID.has(r.receiver), true);
    assert.notEqual(r.sender, r.receiver);
    assert.notEqual(r.fromDistrict, r.toDistrict);
    participants.add(r.sender);
    participants.add(r.receiver);
    districtsTouched.add(r.fromDistrict);
    districtsTouched.add(r.toDistrict);

    assert.equal(isStandingWall(r.rendezvous), false, `${r.code} must be outside standing walls`);
    assert.equal(basinAt(r.rendezvous), null, `${r.code} must be outside sunken basins`);

    const m = courierRelayMassingFor(r.id);
    assert.ok(m, `${r.code} must have 3D pyre massing`);
    assert.ok(Math.abs(m.surfaceElevation - worldSurfaceAt(r.rendezvous)) < 1e-6);
    assert.ok(r.artifact.length > 5);
    assert.ok(r.dispatchNote.length > 20);
    assert.ok(r.promptTrace.length > 20);
  }

  assert.equal(participants.size, NPCS.length);
  assert.equal(districtsTouched.size, 8);
});

test("Slice 13 — courier processions advance deterministically through outbound -> handoff -> return and track progress", () => {
  const crl01 = courierRelayFor("CRL-01")!;
  const outState = courierStateAt(crl01, 4);
  assert.equal(outState.phase, "outbound");
  assert.equal(outState.activeCarrierId, crl01.sender);
  assert.equal(outState.handoffActive, false);

  const midState = courierStateAt(crl01, crl01.periodSeconds * 0.5);
  assert.equal(midState.phase, "handoff");
  assert.equal(midState.handoffActive, true);
  assert.ok(Math.abs(midState.x - crl01.rendezvous.x) < 1e-6);
  assert.ok(Math.abs(midState.z - crl01.rendezvous.z) < 1e-6);

  const retState = courierStateAt(crl01, crl01.periodSeconds * 0.8);
  assert.equal(retState.phase, "return");
  assert.equal(retState.activeCarrierId, crl01.receiver);
  assert.equal(retState.handoffActive, false);

  assert.equal(activeCourierHandoffs(18).length, 8);

  const near = nearestCourierRelay({ x: 10.2, z: -4.2 }, 18);
  assert.ok(near);
  assert.equal(near.relay.id, "threshold-to-anima");

  const next = nextUnwitnessedCourier(["threshold-to-anima"], { x: 12, z: 10.2 });
  assert.ok(next);
  assert.notEqual(next.relay.id, "threshold-to-anima");

  const prog0 = courierProgress([]);
  assert.equal(prog0.witnessed, 0);
  assert.equal(prog0.total, 8);
  assert.equal(prog0.complete, false);
  assert.ok(courierLine(0).includes("0 / 8 witnessed"));

  const progAll = courierProgress(COURIER_RELAYS.map((r) => r.id));
  assert.equal(progAll.witnessed, 8);
  assert.equal(progAll.complete, true);
  assert.ok(courierLine(8).includes("All 8 inter-district courier processions"));
});

test("Slice 13 — 3D station preview plates mount on all 38 stations facing the district centre and wire into world.tsx", () => {
  assert.equal(STATION_PLATE_MASSING.length, STATIONS.length);
  for (const s of STATIONS) {
    const plate = stationPlateFor(s.model.id);
    assert.ok(plate);
    assert.equal(STATION_PLATE_BY_ID.get(s.model.id), plate);
    const d = DISTRICTS[s.district]!;
    const expectedYaw = Math.atan2(d.x - s.x, d.z - s.z);
    assert.ok(Math.abs(plate.yaw - expectedYaw) < 1e-6);
    assert.ok(plate.plateCenterY > plate.surfaceElevation + 3);
    assert.ok(plate.plateWidth > 2);
    assert.ok(plate.plateHeight > 1);
  }

  const firstStation = STATIONS[0]!;
  const approached = nearestApproachStation({
    x: firstStation.x + 1.5,
    z: firstStation.z - 1.0,
  });
  assert.ok(approached);
  assert.equal(approached.station.id, firstStation.model.id);
  assert.ok(approached.distance <= STATION_APPROACH_REACH);
  assert.equal(nearestApproachStation({ x: 12, z: 10.2 }), null);

  const worldTsx = fs.readFileSync(
    "C:/Hecate-Umbra/estate/witchcraft-pics/src/witchcraft/world.tsx",
    "utf8",
  );
  const worldCss = fs.readFileSync(
    "C:/Hecate-Umbra/estate/witchcraft-pics/src/witchcraft/witchcraft.css",
    "utf8",
  );
  assert.ok(worldTsx.includes("world-courier-modal"));
  assert.ok(worldTsx.includes("world-station-preview"));
  assert.ok(worldTsx.includes("dataset.courierRelays"));
  assert.ok(worldTsx.includes("dataset.stationPlates"));
  assert.ok(worldCss.includes(".world-courier-modal"));
  assert.ok(worldCss.includes(".world-station-preview"));
});
