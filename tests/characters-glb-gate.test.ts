import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { seal } from "../worker/index";
import { fakeR2 } from "./fake-r2";
import {
  CHARACTERS,
  SHIPPABLE,
  NEEDS_COMPRESSION,
  WORLD_CHARACTERS,
  isAdultCharacterGlbPath,
} from "../src/witchcraft/characters";

const ORIGIN = "https://studio.test";
const SESSION_SECRET = "session-secret-for-tests-only-long-enough-value";
const BRIDGE = "bridge-hmac-value-for-tests";
const OWNER_KEY = "owner-key-abcdefghijklmnop";

function makeIdentityOffEnv(onAssetFetch?: (req: Request) => void) {
  const r2 = fakeR2();
  const env: any = {
    ASSETS: {
      fetch: async (req: Request) => {
        onAssetFetch?.(req);
        return new Response("glb-bytes", {
          status: 200,
          headers: { "content-type": "model/gltf-binary" },
        });
      },
    },
    SESSION_SECRET,
    HF_API_BASE_URL: "https://api.higgsfield.ai",
    LOCAL_BRIDGE_HMAC: BRIDGE,
    OWNER_ACCESS_KEY: OWNER_KEY,
    MEDIA: r2,
  };
  return { env, r2 };
}

test("CHARACTERS, SHIPPABLE, NEEDS_COMPRESSION and WORLD_CHARACTERS reflect vision-verified nsfw flags and 25 MiB compression", () => {
  const nsfwIds = new Set(["sexy-patient-escape", "btch-better-have-my-money", "elara-voss"]);
  assert.equal(CHARACTERS.length, 33, "33 GLB entries in CHARACTERS roster");
  const ids = new Set(CHARACTERS.map((c) => c.id));
  assert.equal(ids.size, 33, "every CHARACTERS id is unique");

  for (const c of CHARACTERS) {
    assert.ok(c.label.length > 0, `${c.id} has a label`);
    assert.ok(c.file.toLowerCase().endsWith(".glb"), `${c.id} file ends with .glb`);
    assert.ok(c.joints >= 0, `${c.id} has non-negative joint count`);
    assert.ok(c.meshes > 0, `${c.id} has positive mesh count`);
    assert.ok(c.anims >= 0, `${c.id} has non-negative anim count`);
    assert.ok(c.mb > 0 && c.mb < 25, `${c.id} is compressed below 25 MiB`);
    assert.equal(c.nsfw, nsfwIds.has(c.id), `${c.id} has vision-verified boolean nsfw`);
  }

  assert.equal(SHIPPABLE.length, 33, "all 33 GLB entries are shippable under 25 MiB");
  assert.equal(NEEDS_COMPRESSION.length, 0, "0 GLBs remaining in NEEDS_COMPRESSION");
  assert.equal(SHIPPABLE.length + NEEDS_COMPRESSION.length, CHARACTERS.length);

  assert.equal(Object.keys(WORLD_CHARACTERS).length, 30, "30 distinct playable characters in WORLD_CHARACTERS");
  for (const [key, entry] of Object.entries(WORLD_CHARACTERS)) {
    assert.ok(entry.file.startsWith("/") && entry.file.endsWith(".glb"), `${key} file is a root .glb path`);
    assert.equal(entry.nsfw, nsfwIds.has(key), `${key} has vision-verified boolean nsfw`);
    assert.ok(entry.label.length > 0, `${key} has a non-empty label`);
  }
});

test("isAdultCharacterGlbPath treats null/false as non-adult and matches true on WORLD_CHARACTERS and CHARACTERS", () => {
  const nsfwIds = new Set(["sexy-patient-escape", "btch-better-have-my-money", "elara-voss"]);
  for (const [key, entry] of Object.entries(WORLD_CHARACTERS)) {
    assert.equal(isAdultCharacterGlbPath(entry.file), nsfwIds.has(key));
  }
  for (const c of CHARACTERS) {
    const expected = nsfwIds.has(c.id);
    assert.equal(isAdultCharacterGlbPath(c.file), expected);
    assert.equal(isAdultCharacterGlbPath("/" + c.file), expected);
  }
  assert.equal(isAdultCharacterGlbPath("/unknown.glb"), false);

  // When a WORLD_CHARACTERS entry is explicitly marked nsfw === true, its path is flagged
  const prevWorld = WORLD_CHARACTERS.huntress.nsfw;
  try {
    WORLD_CHARACTERS.huntress.nsfw = false;
    assert.equal(isAdultCharacterGlbPath("/huntress-v3.glb"), false);
    WORLD_CHARACTERS.huntress.nsfw = true;
    assert.equal(isAdultCharacterGlbPath("/huntress-v3.glb"), true);
    assert.equal(isAdultCharacterGlbPath("/char-selian.glb"), false);
  } finally {
    WORLD_CHARACTERS.huntress.nsfw = prevWorld;
  }

  // When a CHARACTERS entry is explicitly marked nsfw === true, both "file.glb" and "/file.glb" match
  const target = CHARACTERS[0] as { file: string; nsfw: boolean | null };
  const prevChar = target.nsfw;
  try {
    target.nsfw = true;
    assert.equal(isAdultCharacterGlbPath(target.file), true);
    assert.equal(isAdultCharacterGlbPath("/" + target.file), true);
  } finally {
    target.nsfw = prevChar;
  }
});

test("Worker /*.glb route serves unreviewed (nsfw: null) GLBs publicly and gates nsfw: true GLBs behind owner auth", async () => {
  let assetHits = 0;
  const { env } = makeIdentityOffEnv(() => {
    assetHits++;
  });

  // 1) Public (nsfw: false) .glb is served publicly via ASSETS
  const pubRes = await worker.fetch(new Request(ORIGIN + "/huntress-v3.glb"), env);
  assert.equal(pubRes.status, 200);
  assert.equal(assetHits, 1);
  assert.equal(pubRes.headers.get("X-Content-Type-Options"), "nosniff");

  // 2) Explicitly adult (nsfw: true) .glb is gated behind owner session
  const prev = WORLD_CHARACTERS.huntress.nsfw;
  try {
    WORLD_CHARACTERS.huntress.nsfw = true;

    // 2a) Non-GET/HEAD -> 405 before touching ASSETS
    assetHits = 0;
    const postRes = await worker.fetch(new Request(ORIGIN + "/huntress-v3.glb", { method: "POST" }), env);
    assert.equal(postRes.status, 405);
    assert.equal(postRes.headers.get("Cache-Control"), "private,no-store");
    assert.equal(postRes.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(assetHits, 0);

    // 2b) Anonymous GET -> 403 without touching ASSETS
    const anonRes = await worker.fetch(new Request(ORIGIN + "/huntress-v3.glb"), env);
    assert.equal(anonRes.status, 403);
    assert.equal(anonRes.headers.get("Cache-Control"), "private,no-store");
    assert.equal(anonRes.headers.get("Vary"), "Cookie");
    assert.equal(anonRes.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(assetHits, 0);

    // 2c) Forged/wrong owner cookie -> 403 without touching ASSETS
    const badSealed = await seal("wrong-owner-key", SESSION_SECRET, "local");
    const badCookie = `__Host-witchcraft-local=${badSealed}`;
    const badRes = await worker.fetch(
      new Request(ORIGIN + "/huntress-v3.glb", { headers: { Cookie: badCookie } }),
      env,
    );
    assert.equal(badRes.status, 403);
    assert.equal(assetHits, 0);

    // 2d) Verified owner cookie -> 200 via ASSETS with private,no-store + Vary: Cookie
    const ownerSealed = await seal(OWNER_KEY, SESSION_SECRET, "local");
    const ownerCookie = `__Host-witchcraft-local=${ownerSealed}`;
    const ownerRes = await worker.fetch(
      new Request(ORIGIN + "/huntress-v3.glb", { headers: { Cookie: ownerCookie } }),
      env,
    );
    assert.equal(ownerRes.status, 200);
    assert.equal(await ownerRes.text(), "glb-bytes");
    assert.equal(ownerRes.headers.get("Cache-Control"), "private,no-store");
    assert.equal(ownerRes.headers.get("Vary"), "Cookie");
    assert.equal(ownerRes.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(assetHits, 1);

    // 2e) Case-insensitive .GLB path also triggers the adult gate (403, not bypassed)
    const upperAnon = await worker.fetch(new Request(ORIGIN + "/huntress-v3.GLB"), env);
    assert.equal(upperAnon.status, 403);

    // 2f) Cross-origin estate requests (https://witchcraft.video) receive CORS headers on both 403 and 200,
    //     while untrusted origins do not receive Access-Control-Allow-Origin.
    const cors403 = await worker.fetch(
      new Request("https://witchcraft.pics/huntress-v3.glb", {
        headers: { Origin: "https://witchcraft.video" },
      }),
      env,
    );
    assert.equal(cors403.status, 403);
    assert.equal(cors403.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
    assert.equal(cors403.headers.get("Access-Control-Allow-Credentials"), "true");

    const untrusted403 = await worker.fetch(
      new Request("https://witchcraft.pics/huntress-v3.glb", {
        headers: { Origin: "https://evil.example" },
      }),
      env,
    );
    assert.equal(untrusted403.status, 403);
    assert.equal(untrusted403.headers.get("Access-Control-Allow-Origin"), null);

    const cors200 = await worker.fetch(
      new Request("https://witchcraft.pics/huntress-v3.glb", {
        headers: { Origin: "https://witchcraft.video", Cookie: ownerCookie },
      }),
      env,
    );
    assert.equal(cors200.status, 200);
    assert.equal(cors200.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
    assert.equal(cors200.headers.get("Access-Control-Allow-Credentials"), "true");
  } finally {
    WORLD_CHARACTERS.huntress.nsfw = prev;
  }
});

test("14:19-14:30Z changes: signed ?sig= query assertion unlocks adult .glb without cookie, OPTIONS preflight sets estate CORS, and /api/kie/session issues glbSig for owner", async () => {
  const { generateKeyPairSync, createSign } = await import("node:crypto");
  let assetHits = 0;
  const { env } = makeIdentityOffEnv(() => {
    assetHits++;
  });

  // 1) OPTIONS preflight on /*.glb and /api/kie/session returns 204 with estate CORS for witchcraft.video
  for (const path of ["/char-sexy-patient.glb", "/api/kie/session"]) {
    const optTrusted = await worker.fetch(
      new Request("https://witchcraft.pics" + path, {
        method: "OPTIONS",
        headers: { Origin: "https://witchcraft.video" },
      }),
      env,
    );
    assert.equal(optTrusted.status, 204, `OPTIONS ${path} status`);
    assert.equal(optTrusted.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
    assert.equal(optTrusted.headers.get("Access-Control-Allow-Credentials"), "true");
    assert.ok(optTrusted.headers.get("Access-Control-Allow-Methods")?.includes("GET"));

    const optUntrusted = await worker.fetch(
      new Request("https://witchcraft.pics" + path, {
        method: "OPTIONS",
        headers: { Origin: "https://evil.example" },
      }),
      env,
    );
    assert.equal(optUntrusted.status, 204);
    assert.equal(optUntrusted.headers.get("Access-Control-Allow-Origin"), null);
  }

  // 2) /api/kie/session for owner returns admin: true + valid HMAC glbSig + estate CORS
  const issuer = "https://glb-sig-test.cloudflareaccess.com";
  const audience = "glb-sig-test-aud";
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = "glb-sig-kid";
  const jwk = { ...(publicKey.export({ format: "jwk" }) as any), kid, alg: "RS256", use: "sig" };
  const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
  const body = b64(
    JSON.stringify({
      iss: issuer,
      aud: audience,
      sub: "owner-sub",
      email: "hecate@witch.codes",
      type: "app",
      iat: now - 5,
      exp: now + 600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(head + "." + body);
  signer.end();
  const accessJwt = head + "." + body + "." + b64(signer.sign(privateKey));

  env.TEAM_DOMAIN = issuer;
  env.ACCESS_AUD = audience;
  env.OWNER_GOOGLE_EMAILS = "hecate@witch.codes";

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: any, init?: any) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (u.startsWith(issuer + "/cdn-cgi/access/certs")) {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return origFetch(input, init);
  }) as typeof fetch;

  let sessJson: any;
  try {
    const sessRes = await worker.fetch(
      new Request("https://witchcraft.pics/api/kie/session", {
        headers: {
          Origin: "https://witchcraft.video",
          "Cf-Access-Jwt-Assertion": accessJwt,
        },
      }),
      env,
    );
    assert.equal(sessRes.status, 200);
    assert.equal(sessRes.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
    assert.equal(sessRes.headers.get("Access-Control-Allow-Credentials"), "true");
    sessJson = await sessRes.json();
  } finally {
    globalThis.fetch = origFetch;
    delete env.TEAM_DOMAIN;
    delete env.ACCESS_AUD;
  }

  assert.equal(sessJson.admin, true);
  assert.equal(typeof sessJson.glbSig, "string");
  assert.ok(sessJson.glbSig.length > 20, "owner session receives signed glbSig token");

  // 3) Anonymous visitor with valid ?sig=<glbSig> can fetch /char-sexy-patient.glb (200),
  //    while a tampered sig is rejected (403).
  assetHits = 0;
  const signedRes = await worker.fetch(
    new Request(
      `https://witchcraft.pics/char-sexy-patient.glb?msig=${encodeURIComponent(sessJson.glbSig)}`,
      { headers: { Origin: "https://witchcraft.video" } },
    ),
    env,
  );
  assert.equal(signedRes.status, 200, "valid glbSig unlocks char-sexy-patient.glb without cookie");
  assert.equal(signedRes.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
  assert.equal(signedRes.headers.get("Cache-Control"), "private,no-store");
  assert.equal(assetHits, 1);

  const badSigRes = await worker.fetch(
    new Request("https://witchcraft.pics/char-sexy-patient.glb?msig=9999999999.deadbeef"),
    env,
  );
  assert.equal(badSigRes.status, 403, "tampered ?sig= is rejected with 403");

  // 4) Empty-key HMAC guard (REVIEWS.md 2026-11-02T22:25Z): when both LOCAL_BRIDGE_HMAC
  //    and SESSION_SECRET are missing or whitespace-only, an assertion forged with an
  //    empty HMAC key ('') is rejected with 403 and signMediaFetch/verifyMediaSignature
  //    refuse whitespace-only secrets.
  const { createHmac } = await import("node:crypto");
  const { signMediaFetch, verifyMediaSignature } = await import("../worker/local-poll");
  const glbKey =
    "p_00000000000000000000000000000000/" +
    Buffer.from("char-sexy-patient.glb").toString("hex").slice(0, 64) +
    ".png";
  const exp = Math.floor(Date.now() / 1000) + 600;
  const emptyKeyForged =
    `${exp}.` + createHmac("sha256", "").update(`GET\n${glbKey}\n${exp}`).digest("hex");
  assert.throws(() => signMediaFetch("   ", glbKey, "GET", 60), /media signer is not configured/);
  assert.equal(verifyMediaSignature("   ", glbKey, "GET", emptyKeyForged), false);
  const secretlessEnv = { ...env, LOCAL_BRIDGE_HMAC: "", SESSION_SECRET: "   " };
  const emptyForgedRes = await worker.fetch(
    new Request(
      `https://witchcraft.pics/char-sexy-patient.glb?msig=${encodeURIComponent(emptyKeyForged)}`,
    ),
    secretlessEnv,
  );
  assert.equal(
    emptyForgedRes.status,
    403,
    "missing/empty env secrets never fall back to an empty HMAC key",
  );
});

test("14:19-14:30Z changes: cache-busted huntress GLB paths and cross-origin world/owner return handoff stay wired", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  assert.equal(WORLD_CHARACTERS.huntress.file, "/huntress-v3.glb");
  assert.equal(WORLD_CHARACTERS["huntress-full"].file, "/char-huntress-full-v2.glb");
  const study = CHARACTERS.find((c) => c.id === "huntress-study");
  const full = CHARACTERS.find((c) => c.id === "huntress");
  assert.equal(study?.file, "huntress-v3.glb");
  assert.equal(full?.file, "char-huntress-full-v2.glb");

  const shellSrc = fs.readFileSync(path.resolve("src/witchcraft/studio-shell.tsx"), "utf8");
  assert.ok(shellSrc.includes("wc_return_world"), "studio-shell restores world mode after owner login");
  assert.ok(shellSrc.includes("wc_return_char"), "studio-shell restores selected character after owner login");

  const worldSrc = fs.readFileSync(path.resolve("src/witchcraft/world.tsx"), "utf8");
  assert.ok(worldSrc.includes("function requestedCharacter(): { file: string; nsfw: boolean | null; label: string }"));
  assert.ok(worldSrc.includes('aria-label="3D Character Select"'));
});

test("2026-11-03 01:59-04:11Z GLB roster swap: all 33 CHARACTERS and 30 WORLD_CHARACTERS map to <25 MiB public .glb files, exclude childlike models, and gate all 3 adult GLBs", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const MAX_CF_BYTES = 25 * 1024 * 1024;

  assert.equal(CHARACTERS.length, 33);
  assert.equal(SHIPPABLE.length, 33);
  assert.equal(NEEDS_COMPRESSION.length, 0);
  assert.equal(Object.keys(WORLD_CHARACTERS).length, 30);

  for (const c of CHARACTERS) {
    assert.ok(!c.id.includes("kl-default_214") && !c.source.includes("kl-default_214"));
    assert.ok(!c.id.includes("nxd-default_321") && !c.source.includes("nxd-default_321"));
    const diskPath = path.resolve("public", c.file);
    assert.ok(fs.existsSync(diskPath), `missing public/${c.file} for ${c.id}`);
    const st = fs.statSync(diskPath);
    assert.ok(st.size > 1024 && st.size < MAX_CF_BYTES, `public/${c.file} size ${st.size} out of (1KiB, 25MiB)`);
  }

  const adultPaths = new Set([
    "/char-sexy-patient.glb",
    "/char-btch-money.glb",
    "/char-elara-voss.glb",
  ]);
  for (const [id, entry] of Object.entries(WORLD_CHARACTERS)) {
    const rel = entry.file.replace(/^\//, "");
    const diskPath = path.resolve("public", rel);
    assert.ok(fs.existsSync(diskPath), `missing public/${rel} for WORLD_CHARACTERS.${id}`);
    const st = fs.statSync(diskPath);
    assert.ok(st.size > 1024 && st.size < MAX_CF_BYTES, `public/${rel} size ${st.size} out of bounds`);
    assert.equal(
      isAdultCharacterGlbPath(entry.file),
      adultPaths.has(entry.file),
      `isAdultCharacterGlbPath(${entry.file}) mismatch`,
    );
  }

  const { env } = makeIdentityOffEnv();
  const ownerSealed = await seal(OWNER_KEY, SESSION_SECRET, "local");
  const ownerCookie = `__Host-witchcraft-local=${ownerSealed}`;

  for (const adultPath of adultPaths) {
    const anon = await worker.fetch(
      new Request("https://witchcraft.pics" + adultPath, {
        headers: { Origin: "https://witchcraft.video" },
      }),
      env,
    );
    assert.equal(anon.status, 403, `anonymous request to ${adultPath} must return 403`);

    const authed = await worker.fetch(
      new Request("https://witchcraft.pics" + adultPath, {
        headers: { Origin: "https://witchcraft.video", Cookie: ownerCookie },
      }),
      env,
    );
    assert.equal(authed.status, 200, `owner request to ${adultPath} must return 200`);
    assert.equal(authed.headers.get("Cache-Control"), "private,no-store");
    assert.equal(authed.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
  }

  for (const safePath of [
    "/char-riya.glb",
    "/char-eve-war-aegis.glb",
    "/char-3daistock.glb",
    "/char-anahita-trio.glb",
    "/char-black-bikini.glb",
    "/char-girl-sculpt.glb",
    "/char-sorceress.glb",
    "/char-dark-elf.glb",
  ]) {
    const res = await worker.fetch(
      new Request("https://witchcraft.pics" + safePath, {
        headers: { Origin: "https://witchcraft.video" },
      }),
      env,
    );
    assert.equal(res.status, 200, `anonymous request to safe GLB ${safePath} must return 200`);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://witchcraft.video");
  }
});
