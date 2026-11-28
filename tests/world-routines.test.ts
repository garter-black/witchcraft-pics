import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICT_LORE, NPC_BY_ID, NPCS, WORKS_TOTAL } from "../src/witchcraft/lore";
import {
  craftFor,
  nearestRoutineNpc,
  pathLength,
  routineAt,
  routineCycleDuration,
  workLine,
  worksProgress,
} from "../src/witchcraft/world-life";

test("every resident has an authored routine matching its waypoints with unique destinations, work, pauses, and inward focus", () => {
  const destinations = new Set<string>();
  for (const npc of NPCS) {
    assert.equal(
      npc.routine.length,
      npc.path.length,
      `${npc.id} has one routine stop per path waypoint`,
    );
    assert.ok(npc.greeting.length > 25, `${npc.id} has an initial visitor reaction`);
    assert.ok(npc.familiarGreeting.length > 25, `${npc.id} has a returning-visitor reaction`);
    assert.notEqual(npc.greeting, npc.familiarGreeting, `${npc.id} reaction evolves once known`);

    for (let i = 0; i < npc.routine.length; i++) {
      const stop = npc.routine[i]!;
      const pt = npc.path[i]!;
      assert.equal(stop.waypoint, i, `${npc.id} routine stop ${i} indexes waypoint ${i}`);
      assert.ok(
        stop.destination.length > 5 && stop.destination === stop.destination.toUpperCase(),
        `${npc.id} stop ${i} has an uppercase named destination`,
      );
      assert.ok(!destinations.has(stop.destination), `destination ${stop.destination} is unique across Aphelion`);
      destinations.add(stop.destination);
      assert.ok(stop.work.length > 25, `${npc.id} stop ${i} describes real work`);
      assert.ok(stop.pause >= 4, `${npc.id} stop ${i} pauses for at least 4 seconds`);
      assert.ok(
        Math.hypot(stop.focus.x - pt.x, stop.focus.z - pt.z) > 1,
        `${npc.id} stop ${i} focus is distinct from the waypoint itself`,
      );
    }
  }
  assert.equal(destinations.size, 61, "61 distinct named routine posts across the city (29 original + 32 second-circle resident stops)");
});

test("routineCycleDuration sums work pauses and segment walk times, and routineAt wraps cleanly at the cycle boundary", () => {
  for (const npc of NPCS) {
    const cycle = routineCycleDuration(npc);
    const totalPause = npc.routine.reduce((s, r) => s + r.pause, 0);
    if (npc.speed === 0) {
      assert.ok(Math.abs(cycle - totalPause) < 1e-9, `${npc.id} stationary cycle equals its watch duration`);
    } else {
      const walkTime = pathLength(npc.path) / npc.speed;
      assert.ok(
        Math.abs(cycle - (totalPause + walkTime)) < 1e-9,
        `${npc.id} cycle equals total work pauses plus walk time`,
      );
    }

    const a = routineAt(npc, 2.5);
    const b = routineAt(npc, 2.5 + cycle);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-9, `${npc.id} routine position wraps after one full cycle`);
    assert.equal(a.phase, b.phase, `${npc.id} routine phase wraps after one full cycle`);
    assert.equal(a.destination, b.destination, `${npc.id} destination wraps after one full cycle`);
    assert.deepEqual(routineAt(npc, -10), routineAt(npc, 0), `${npc.id} negative routine clock clamps to 0`);
  }
});

test("residents pause at each destination to work while facing their work focus, then walk toward the next destination", () => {
  for (const npc of NPCS) {
    if (npc.speed === 0) {
      const r0 = routineAt(npc, 3);
      assert.equal(r0.phase, "working");
      assert.equal(r0.destination, "THE THRESHOLD GATE");
      continue;
    }
    let elapsed = 0;
    const n = npc.path.length;
    for (let i = 0; i < n; i++) {
      const pt = npc.path[i]!;
      const nextPt = npc.path[(i + 1) % n]!;
      const stop = npc.routine[i]!;
      const nextStop = npc.routine[(i + 1) % n]!;

      // Mid-pause at waypoint i: resident stands still at pt, faces stop.focus, and works.
      const midPause = routineAt(npc, elapsed + stop.pause * 0.5);
      assert.equal(midPause.phase, "working", `${npc.id} works during stop ${i}`);
      assert.equal(midPause.stopIndex, i);
      assert.equal(midPause.destination, stop.destination);
      assert.equal(midPause.work, stop.work);
      assert.ok(Math.hypot(midPause.x - pt.x, midPause.z - pt.z) < 1e-9, `${npc.id} stays at waypoint ${i} while working`);
      const expectedFocusYaw = Math.atan2(stop.focus.x - pt.x, stop.focus.z - pt.z);
      assert.ok(Math.abs(midPause.yaw - expectedFocusYaw) < 1e-9, `${npc.id} faces its work focus while paused`);

      // Mid-walk between waypoint i and (i+1)%n: resident moves along the segment toward nextStop.
      const segLen = Math.hypot(nextPt.x - pt.x, nextPt.z - pt.z);
      const walkTime = segLen / npc.speed;
      const midWalk = routineAt(npc, elapsed + stop.pause + walkTime * 0.5);
      assert.equal(midWalk.phase, "walking", `${npc.id} walks between stop ${i} and ${(i + 1) % n}`);
      assert.equal(midWalk.stopIndex, (i + 1) % n);
      assert.equal(midWalk.destination, nextStop.destination);
      assert.ok(
        Math.hypot(midWalk.x - (pt.x + nextPt.x) * 0.5, midWalk.z - (pt.z + nextPt.z) * 0.5) < 1e-6,
        `${npc.id} is halfway along segment ${i} at mid-walk`,
      );
      const expectedWalkYaw = Math.atan2(nextPt.x - pt.x, nextPt.z - pt.z);
      assert.ok(Math.abs(midWalk.yaw - expectedWalkYaw) < 1e-9, `${npc.id} faces down the segment while walking`);

      elapsed += stop.pause + walkTime;
    }
  }
});

test("approaching within a resident's reach switches phase to attentive, turns yaw toward the visitor, and evolves reaction", () => {
  const sable = NPC_BY_ID.get("sable")!;
  // At t = 2.0, Sable is at waypoint 0 (0, -8), facing her sanctum focus (0, -28) -> yaw = PI.
  const alone = routineAt(sable, 2.0, { x: 80, z: 80 });
  assert.equal(alone.phase, "working");
  assert.equal(alone.reaction, null);

  // Visitor stands 6 units east at (6, -8), inside Sable's radius (10).
  const firstVisit = routineAt(sable, 2.0, { x: 6, z: -8 }, []);
  assert.equal(firstVisit.phase, "attentive", "resident becomes attentive when visitor is close");
  assert.equal(firstVisit.reaction, sable.greeting, "unmet resident gives initial greeting reaction");
  assert.ok(Math.abs(firstVisit.yaw - Math.PI / 2) < 1e-9, "resident turns yaw toward the visitor (+x -> +PI/2)");

  // Returning visitor who has already met or witnessed Sable receives her familiar reaction.
  const secondVisit = routineAt(sable, 2.0, { x: 6, z: -8 }, ["sable"]);
  assert.equal(secondVisit.phase, "attentive");
  assert.equal(secondVisit.reaction, sable.familiarGreeting, "known visitor receives familiar reaction");
});

test("nearestRoutineNpc locates residents at their routine-paused coordinates rather than unpaused patrol coordinates", () => {
  const sable = NPC_BY_ID.get("sable")!;
  // At t = 4.0, unpaused npcPose would be 12 units down the first segment, but routineAt still holds Sable at (0, -8) (pause = 5.0s).
  const r = routineAt(sable, 4.0);
  assert.equal(r.x, 0);
  assert.equal(r.z, -8);

  const nearAtStart = nearestRoutineNpc([sable], { x: 0, z: -15 }, 4.0, 12, ["sable"]);
  assert.ok(nearAtStart, "Sable is still within reach of her first stop at t = 4.0 during her 5s work pause");
  assert.equal(nearAtStart!.npc.id, "sable");
  assert.equal(nearAtStart!.routine.phase, "attentive");
  assert.equal(nearAtStart!.routine.reaction, sable.familiarGreeting);
});

test("Book of Works long-arc hook tracks the six district keepers' crafts and cannot be inflated", () => {
  assert.equal(WORKS_TOTAL, 6);
  assert.deepEqual(worksProgress([]), { witnessed: 0, total: 6, complete: false });
  assert.deepEqual(worksProgress(["sable", "sable", "moth"]), { witnessed: 2, total: 6, complete: false });
  assert.equal(worksProgress(["wren", "hollow"]).witnessed, 0, "standing-place residents do not inflate the six district works");
  assert.equal(worksProgress(["unknown-id", "iris"]).witnessed, 1);

  const allKeepers = DISTRICT_LORE.map((d) => d.keeper);
  assert.deepEqual(worksProgress(allKeepers), { witnessed: 6, total: 6, complete: true });
  assert.deepEqual(worksProgress([...allKeepers, "wren", "sable"]), { witnessed: 6, total: 6, complete: true });

  for (const npc of NPCS) {
    const craft = craftFor(npc.id);
    assert.ok(craft, `${npc.id} has a signature craft`);
    assert.ok(craft!.title.length > 5 && craft!.title === craft!.title.toUpperCase());
    assert.ok(craft!.observation.length > 30);
    assert.equal(craft!.line[0], '"');
    assert.equal(craft!.line[craft!.line.length - 1], '"');
  }
  assert.equal(craftFor("nosuch"), null);

  assert.match(workLine(0), /Six crafts keep the six districts lit/);
  assert.match(workLine(3), /3 of 6 district works witnessed/);
  assert.match(workLine(6), /All six crafts witnessed/);
});
