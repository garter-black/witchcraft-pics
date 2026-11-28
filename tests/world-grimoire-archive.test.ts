import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DISTRICTS } from "../src/witchcraft/districts";
import {
  ARCHIVE_SHELVES,
  DISTRICT_LORE,
  GRIMOIRE_FOLIOS,
  keepers,
} from "../src/witchcraft/lore";
import {
  archiveDossierFor,
  archiveDossiers,
  archiveFolioByAccession,
  archiveFolios,
  archiveShelfCounts,
} from "../src/witchcraft/world-life";

test("Slice 10 — Grimoire archive folios cover all 6 districts and all 4 Vesper stacks with unique accessions", () => {
  assert.equal(ARCHIVE_SHELVES.length, 4);
  assert.equal(GRIMOIRE_FOLIOS.length, 12);

  const accessions = new Set<string>();
  const byDistrict = new Map<string, number>();
  const byShelf = new Map<string, number>();
  const keeperIds = new Set(keepers().map((k) => k.id));
  const districtIds = new Set(DISTRICTS.map((d) => d.id));

  for (const folio of GRIMOIRE_FOLIOS) {
    assert.match(folio.accession, /^GRM-\d{3}$/);
    assert.ok(!accessions.has(folio.accession), `duplicate accession ${folio.accession}`);
    accessions.add(folio.accession);
    assert.ok(ARCHIVE_SHELVES.includes(folio.shelf), `invalid shelf ${folio.shelf}`);
    assert.ok(districtIds.has(folio.district as any), `unknown district ${folio.district}`);
    assert.ok(keeperIds.has(folio.keeper), `unknown keeper ${folio.keeper}`);
    assert.ok(folio.title.length >= 6);
    assert.ok(folio.promptTrace.length >= 24);
    assert.ok(folio.keeperNote.length >= 16);
    assert.ok(folio.temperature.includes("°C"));
    assert.ok(folio.modelId.length >= 3);

    byDistrict.set(folio.district, (byDistrict.get(folio.district) ?? 0) + 1);
    byShelf.set(folio.shelf, (byShelf.get(folio.shelf) ?? 0) + 1);
  }

  for (const d of DISTRICT_LORE) {
    assert.equal(byDistrict.get(d.id), 2, `district ${d.id} should have 2 archived folios`);
  }
  const counts = archiveShelfCounts();
  for (const shelf of ARCHIVE_SHELVES) {
    assert.equal(byShelf.get(shelf), 3, `shelf ${shelf} should hold 3 folios`);
    assert.equal(counts[shelf], 3);
  }
});

test("Slice 10 — archiveFolios filters deterministically by shelf, district, and search query", () => {
  assert.equal(archiveFolios().length, 12);
  assert.equal(archiveFolios({ shelf: "all", district: "all", query: "   " }).length, 12);

  for (const shelf of ARCHIVE_SHELVES) {
    const onShelf = archiveFolios({ shelf });
    assert.equal(onShelf.length, 3);
    assert.ok(onShelf.every((f) => f.shelf === shelf));
  }

  for (const d of DISTRICT_LORE) {
    const inDistrict = archiveFolios({ district: d.id });
    assert.equal(inDistrict.length, 2);
    assert.ok(inDistrict.every((f) => f.district === d.id));
  }

  const byAccession = archiveFolios({ query: "grm-001" });
  assert.equal(byAccession.length, 1);
  assert.equal(byAccession[0]!.accession, "GRM-001");
  assert.equal(archiveFolioByAccession("GRM-001")?.accession, "GRM-001");
  assert.equal(archiveFolioByAccession("GRM-999"), null);

  const combined = archiveFolios({
    shelf: "NORTH INDEX ROTUNDA",
    district: "grimoire",
    query: "vesper",
  });
  assert.equal(combined.length, 1);
  assert.equal(combined[0]!.district, "grimoire");
  assert.equal(combined[0]!.shelf, "NORTH INDEX ROTUNDA");

  assert.equal(archiveFolios({ query: "nonexistent-archive-token-xyz" }).length, 0);
});

test("Slice 10 — archiveDossierFor and archiveDossiers compile district canon, keeper, rumours, works, and folios", () => {
  const dossiers = archiveDossiers(["sable", "vesper"], ["vesper"]);
  assert.equal(dossiers.length, 6);

  const anima = archiveDossierFor("anima", ["sable", "vesper"], ["vesper"]);
  assert.ok(anima);
  assert.equal(anima.district.id, "anima");
  assert.equal(anima.keeper.id, "sable");
  assert.equal(anima.rumourCollected, true);
  assert.equal(anima.workWitnessed, false);
  assert.equal(anima.folios.length, 2);

  const grimoire = archiveDossierFor("grimoire", ["sable", "vesper"], ["vesper"]);
  assert.ok(grimoire);
  assert.equal(grimoire.keeper.id, "vesper");
  assert.equal(grimoire.rumourCollected, true);
  assert.equal(grimoire.workWitnessed, true);
  assert.equal(grimoire.folios.length, 2);

  assert.equal(archiveDossierFor("unknown-district", [], []), null);
});

test("Slice 10 — world.tsx and witchcraft.css wire the readable GrimoireArchive surface into Workbench", () => {
  const worldSrc = fs.readFileSync(path.resolve("src/witchcraft/world.tsx"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve("src/witchcraft/witchcraft.css"), "utf8");

  assert.ok(worldSrc.includes("function GrimoireArchive("), "GrimoireArchive component exists in world.tsx");
  assert.ok(worldSrc.includes('className="grimoire-archive"'), "grimoire-archive container wired");
  assert.ok(worldSrc.includes('aria-label="Search the Living Archive"'), "archive search input wired");
  assert.ok(worldSrc.includes("LOAD TRACE IN WORKBENCH ↗"), "folio trace adoption button wired");
  assert.ok(cssSrc.includes(".grimoire-archive"), "witchcraft.css styles .grimoire-archive");
  assert.ok(cssSrc.includes(".grimoire-folio"), "witchcraft.css styles .grimoire-folio");
});
