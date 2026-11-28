import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { MODELS } from "../src/generation/catalog";
import { ALL_DISTRICTS } from "../src/witchcraft/districts";
import {
  GUILD_COMMISSION_BY_DISTRICT,
  GUILD_COMMISSION_BY_ID,
  GUILD_COMMISSION_TOTAL,
  GUILD_COMMISSIONS,
  GUILD_STAGE_TOTAL,
  NPC_BY_ID,
  NPCS,
  RESONANCE_BY_DISTRICT,
  RESONANCE_BY_ID,
  RESONANCE_CHAMBERS,
  RESONANCE_TOTAL,
} from "../src/witchcraft/lore";
import {
  GUILD_COMMISSION_MASSING,
  GUILD_PLINTH_TOTAL,
  GUILD_STAGE_MARKER_TOTAL,
  RESONANCE_RING_TOTAL,
  RESONANCE_VAULT_MASSING,
  guildCommissionMassingFor,
  massingFor,
  resonanceVaultFor,
} from "../src/witchcraft/massing";
import {
  buildChimeCue,
  guildCommissionFor,
  guildCommissionLine,
  guildCommissionProgress,
  guildStageKey,
  nextGuildCommissionStage,
  resonanceAt,
  resonanceChamberFor,
  resonanceLine,
  resonanceProgress,
} from "../src/witchcraft/world-life";

const MODEL_IDS = new Set(MODELS.map((m) => m.id));
const DISTRICT_IDS = new Set(ALL_DISTRICTS.map((d) => d.id));

test("Slice 16 — 8 harmonic resonance chambers (RES-01..RES-08) cover all 8 districts across 4 acoustic vault modes", () => {
  assert.equal(RESONANCE_TOTAL, 8);
  assert.equal(RESONANCE_CHAMBERS.length, 8);
  assert.equal(RESONANCE_BY_ID.size, 8);
  assert.equal(RESONANCE_BY_DISTRICT.size, 8);

  const codes = RESONANCE_CHAMBERS.map((r) => r.code);
  assert.deepEqual(codes, [
    "RES-01",
    "RES-02",
    "RES-03",
    "RES-04",
    "RES-05",
    "RES-06",
    "RES-07",
    "RES-08",
  ]);

  const districts = new Set(RESONANCE_CHAMBERS.map((r) => r.district));
  assert.deepEqual(districts, DISTRICT_IDS);

  const modes = new Set(RESONANCE_CHAMBERS.map((r) => r.acousticMode));
  assert.deepEqual(
    modes,
    new Set([
      "sub-bass-cistern",
      "whispering-rotunda",
      "parabolic-mirror",
      "harmonic-belfry",
    ]),
  );

  for (const r of RESONANCE_CHAMBERS) {
    assert.ok(NPC_BY_ID.has(r.keeper), `Missing keeper ${r.keeper}`);
    assert.ok(MODEL_IDS.has(r.modelId), `Unknown modelId ${r.modelId} on ${r.code}`);
    assert.equal(r.elevation, massingFor(r.district)?.elevation ?? 0);
    assert.ok(r.fundamentalHz >= 220 && r.fundamentalHz <= 440);
    assert.ok(r.overtoneRatio >= 1.2 && r.overtoneRatio <= 2.0);
    assert.ok(r.reverbDecaySec >= 2.0 && r.reverbDecaySec <= 5.0);
    assert.ok(r.echoOrder >= 3 && r.echoOrder <= 6);
    assert.ok(r.lore.length > 40);
    assert.ok(r.promptTrace.length > 40);
  }
});

test("Slice 16 — 3D RESONANCE_VAULT_MASSING projects 8 chamber vaults and 35 standing-wave echo rings", () => {
  assert.equal(RESONANCE_VAULT_MASSING.length, 8);
  assert.equal(RESONANCE_RING_TOTAL, 35);

  for (const m of RESONANCE_VAULT_MASSING) {
    assert.equal(m.echoRings.length, m.echoOrder);
    assert.equal(resonanceVaultFor(m.id)?.code, m.code);
    assert.equal(resonanceVaultFor(m.district)?.id, m.id);
    assert.equal(resonanceVaultFor(m.code)?.id, m.id);
    assert.equal(m.vaultY, Math.round((m.surfaceElevation + 4.8) * 100) / 100);
    for (const ring of m.echoRings) {
      assert.ok(ring.radius >= 1.5 && ring.radius <= 8.0);
      assert.ok(ring.harmonicHz >= m.fundamentalHz);
    }
  }
});

test("Slice 16 — resonanceChamberFor, resonanceAt, resonanceProgress, resonanceLine, and buildChimeCue(resonance)", () => {
  assert.equal(resonanceChamberFor("RES-01")?.id, "resonance-threshold");
  assert.equal(resonanceChamberFor("grimoire")?.code, "RES-08");
  assert.equal(resonanceChamberFor("harmonic-belfry")?.code, "RES-07");
  assert.equal(resonanceChamberFor(null), null);

  const nearGrimoire = resonanceAt({ x: 0, z: -162 });
  assert.equal(nearGrimoire.chamber.code, "RES-08");
  assert.equal(nearGrimoire.fundamentalHz, 440);
  assert.equal(nearGrimoire.harmonicHz, 880);

  const overridden = resonanceAt({ x: 0, z: -162 }, "RES-03");
  assert.equal(overridden.chamber.code, "RES-03");
  assert.equal(overridden.chamber.district, "anima");

  const rp0 = resonanceProgress([]);
  assert.equal(rp0.sounded, 0);
  assert.equal(rp0.total, 8);
  assert.equal(rp0.complete, false);

  const rpAll = resonanceProgress(RESONANCE_CHAMBERS.map((r) => r.id));
  assert.equal(rpAll.sounded, 8);
  assert.equal(rpAll.complete, true);

  assert.match(resonanceLine(0), /0 \/ 8 sounded/);
  assert.match(resonanceLine(3), /sounded 3 of 8 district echo vaults/);
  assert.match(resonanceLine(8), /All 8 harmonic resonance chambers across Aphelion/);

  const rCue = buildChimeCue({ kind: "resonance", districtId: "aevum", elevation: 6.0 });
  assert.equal(rCue.notes.length, 5);
  assert.match(rCue.label, /AEVUM · ECHO VAULT RESONANCE/);
});

test("Slice 16 — 8 nocturnal artisan guild commissions (GLD-01..GLD-08) pair all 16 residents across 24 craft stages", () => {
  assert.equal(GUILD_COMMISSION_TOTAL, 8);
  assert.equal(GUILD_STAGE_TOTAL, 24);
  assert.equal(GUILD_COMMISSION_BY_ID.size, 8);
  assert.equal(GUILD_COMMISSION_BY_DISTRICT.size, 8);
  assert.equal(GUILD_PLINTH_TOTAL, 8);
  assert.equal(GUILD_STAGE_MARKER_TOTAL, 24);

  const participants = new Set<string>();
  for (const g of GUILD_COMMISSIONS) {
    assert.equal(g.stages.length, 3);
    assert.ok(DISTRICT_IDS.has(g.district as any));
    assert.ok(NPC_BY_ID.has(g.patron));
    assert.ok(NPC_BY_ID.has(g.artisan));
    assert.notEqual(g.patron, g.artisan);
    participants.add(g.patron);
    participants.add(g.artisan);
    assert.ok(RESONANCE_BY_ID.has(g.resonanceId));
    assert.ok(MODEL_IDS.has(g.modelId));
    for (const s of g.stages) {
      assert.ok(NPC_BY_ID.has(s.actor));
      assert.ok(MODEL_IDS.has(s.stationId));
    }
    const gm = guildCommissionMassingFor(g.code);
    assert.ok(gm);
    assert.equal(gm.stageMarkers.length, 3);
    assert.equal(gm.segments.length, 2);
  }
  assert.equal(participants.size, NPCS.length, "All 16 residents participate in the 8 guild commissions");
});

test("Slice 16 — guildCommissionFor, guildStageKey, nextGuildCommissionStage, guildCommissionProgress, guildCommissionLine, and buildChimeCue(commission)", () => {
  assert.equal(guildCommissionFor("GLD-01")?.id, "commission-threshold");
  assert.equal(guildCommissionFor("anima")?.code, "GLD-03");
  assert.equal(guildCommissionFor(null), null);

  const k1 = guildStageKey("GLD-01", 1);
  assert.equal(k1, "commission-threshold:gld01-stage1");

  const next1 = nextGuildCommissionStage("GLD-01", [k1]);
  assert.ok(next1);
  assert.equal(next1.stage.order, 2);
  assert.equal(next1.allStagesCompleted, false);

  const gpPart = guildCommissionProgress([
    guildStageKey("GLD-01", 1),
    guildStageKey("GLD-01", 2),
    guildStageKey("GLD-01", 3),
    guildStageKey("GLD-02", 1),
  ]);
  assert.equal(gpPart.completedStages, 4);
  assert.equal(gpPart.completedCommissions, 1);
  assert.equal(gpPart.complete, false);

  const allKeys = GUILD_COMMISSIONS.flatMap((g) =>
    g.stages.map((s) => guildStageKey(g.id, s.id)),
  );
  const gpAll = guildCommissionProgress(allKeys);
  assert.equal(gpAll.completedStages, 24);
  assert.equal(gpAll.completedCommissions, 8);
  assert.equal(gpAll.complete, true);

  assert.match(guildCommissionLine(0, 0), /0 \/ 24 craft stages across 8 guilds/);
  assert.match(guildCommissionLine(4, 1), /4 of 24 artisan guild stages \(1 of 8 commissions sealed\)/);
  assert.match(guildCommissionLine(24, 8), /All 8 nocturnal artisan guild commissions across Aphelion \(24 \/ 24 craft stages\)/);

  const cCue = buildChimeCue({ kind: "commission", districtId: "grimoire", elevation: 8.0 });
  assert.equal(cCue.notes.length, 5);
  assert.equal(cCue.notes[0]?.waveform, "triangle");
  assert.match(cCue.label, /GRIMOIRE · GUILD COMMISSION SEAL/);
});

test("Slice 16 — world.tsx wires 3D resonance echo rings, guild commission plinths/markers, Echo Vault & Guild Commission modals, and Workbench trace adoption", () => {
  const src = fs.readFileSync("src/witchcraft/world.tsx", "utf8");
  assert.ok(src.includes("RESONANCE_VAULT_MASSING"));
  assert.ok(src.includes("GUILD_COMMISSION_MASSING"));
  assert.ok(src.includes("dataset.resonanceChambers=String(RESONANCE_VAULT_MASSING.length)"));
  assert.ok(src.includes("dataset.resonanceRings=String(RESONANCE_RING_TOTAL)"));
  assert.ok(src.includes("dataset.guildCommissions=String(GUILD_COMMISSION_MASSING.length)"));
  assert.ok(src.includes("dataset.guildStages=String(GUILD_STAGE_MARKER_TOTAL)"));
  assert.ok(src.includes("world-walk-resonance"));
  assert.ok(src.includes("world-walk-commissions"));
  assert.ok(src.includes("world-resonance-modal"));
  assert.ok(src.includes("world-commission-modal"));
  assert.ok(src.includes("CAST RESONANCE TRACE IN WORKBENCH"));
  assert.ok(src.includes("CAST COMMISSION TRACE IN WORKBENCH"));
});
