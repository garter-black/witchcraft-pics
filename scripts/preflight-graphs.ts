/* Preflight every local preset graph against the LIVE ComfyUI /object_info:
   every class_type must exist, every required input must be present, and every
   enum value (model file names, sampler names, CLIP types) must be one ComfyUI
   actually offers. Read-only: nothing is queued. Run: npx tsx scripts/preflight-graphs.ts */
import { getModel, parseSettings } from "../src/generation/catalog";
import { LOCAL_MODELS } from "../src/generation/catalog/local";
import { toComfyGraph, LOCAL_PRESETS, type LocalPreset } from "../src/generation/local-input";

const BASE = "http://127.0.0.1:8188";
const info = (await (await fetch(`${BASE}/object_info`)).json()) as Record<string, any>;

function enumValues(spec: any): string[] | null {
  if (!Array.isArray(spec)) return null;
  if (Array.isArray(spec[0])) return spec[0].map(String);
  if (spec[0] === "COMBO" && spec[1] && Array.isArray(spec[1].options)) return spec[1].options.map(String);
  return null;
}

const presetToModel: Record<string, string> = {};
for (const m of LOCAL_MODELS) {
  const p = (m.settings as any).preset?.default;
  if (p) presetToModel[p] = m.id;
}

let failures = 0;
for (const preset of LOCAL_PRESETS as readonly LocalPreset[]) {
  const modelId = presetToModel[preset];
  const model = modelId ? getModel(modelId) : undefined;
  const settings = model ? parseSettings(model, {}) : {};
  const plane: any = {
    prompt: { text: "preflight" },
    settings,
    media: { start: [{ url: "https://example.invalid/a.png" }], reference: [{ url: "https://example.invalid/b.png" }] },
  };
  const problems: string[] = [];
  let graph: Record<string, any>;
  try {
    const needsStart = (model?.roles as any)?.start > 0 || ["reactor-faceswap", "image-edit"].includes(preset);
    if (!needsStart) plane.media = {};
    graph = toComfyGraph(plane, preset, needsStart ? "https://example.invalid/a.png" : undefined) as any;
  } catch (e) {
    console.log(`FAIL ${preset}: graph build threw ${(e as Error).message}`);
    failures++;
    continue;
  }
  for (const [id, node] of Object.entries(graph)) {
    const def = info[node.class_type];
    if (!def) { problems.push(`#${id} ${node.class_type}: node type missing`); continue; }
    const required = def.input?.required ?? {};
    const optional = def.input?.optional ?? {};
    for (const [name, spec] of Object.entries(required)) {
      if (!(name in node.inputs)) problems.push(`#${id} ${node.class_type}: missing required input ${name}`);
      else checkEnum(id, node, name, spec);
    }
    for (const [name, spec] of Object.entries(optional)) if (name in node.inputs) checkEnum(id, node, name, spec);
  }
  // Link types: the source node's output type must match what the input expects.
  for (const [id, node] of Object.entries(graph)) {
    const def = info[node.class_type];
    if (!def) continue;
    const specs = { ...(def.input?.required ?? {}), ...(def.input?.optional ?? {}) } as Record<string, any>;
    for (const [name, v] of Object.entries(node.inputs as Record<string, unknown>)) {
      if (!Array.isArray(v) || v.length !== 2 || typeof v[0] !== "string") continue;
      const src = graph[v[0]];
      if (!src) { problems.push(`#${id}.${name} links to missing node #${v[0]}`); continue; }
      const outTypes: string[] = info[src.class_type]?.output ?? [];
      const got = outTypes[v[1] as number];
      const want = Array.isArray(specs[name]) ? specs[name][0] : undefined;
      if (typeof want !== "string" || got === undefined || want === "*" || got === "*") continue;
      if (want.split(",").includes(got) === false && want !== got)
        problems.push(`#${id} ${node.class_type}.${name} expects ${want} but #${v[0]} ${src.class_type}[${v[1]}] gives ${got}`);
    }
  }
  function checkEnum(id: string, node: any, name: string, spec: any) {
    const allowed = enumValues(spec);
    const v = node.inputs[name];
    if (!allowed || Array.isArray(v) || typeof v !== "string") return;
    // LoadImage slots are filled by the bridge at render time from the authorised reference URL.
    if (node.class_type === "LoadImage" && name === "image") return;
    if (!allowed.includes(v)) problems.push(`#${id} ${node.class_type}.${name}="${v}" not available`);
  }
  if (problems.length) { failures++; console.log(`FAIL ${preset} (${Object.keys(graph).length} nodes)`); problems.forEach((p) => console.log("   " + p)); }
  else console.log(`OK   ${preset} (${Object.keys(graph).length} nodes)`);
}
console.log(failures ? `\n${failures} preset(s) FAILED preflight` : "\nALL presets pass preflight");
process.exit(failures ? 1 : 0);
