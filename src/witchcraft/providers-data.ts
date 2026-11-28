/** Provider indexes read from each provider's own documentation on
    1 November 2026. Ids are quoted exactly; nothing here is inferred.

    These are LISTINGS. A listing states what the provider publishes and how it
    names it - it is not a claim that this studio routes it (see WIRED in
    catalog-data.ts for what can actually be generated today). */

export type ProviderModel = { id: string; note?: string };
export type ProviderIndex = { provider: string; source: string; models: ProviderModel[] };

export const PROVIDER_INDEXES: readonly ProviderIndex[] = [
  {
    provider: "Google Veo",
    source: "ai.google.dev/gemini-api/docs/video",
    models: [
    { id: "veo-3.1-generate-preview" },
    { id: "veo-3.1-fast-generate-preview" },
    { id: "veo-3.1-lite-generate-preview" },
    { id: "veo-2.0-generate-001" },
    ],
  },
  {
    provider: "MiniMax",
    source: "platform.minimax.io/docs (video generation reference)",
    models: [
    { id: "MiniMax-H3" },
    { id: "MiniMax-Hailuo-2.3" },
    { id: "MiniMax-Hailuo-02" },
    { id: "T2V-01" },
    { id: "T2V-01-Director" },
    ],
  },
  {
    provider: "Higgsfield",
    source: "this studio's own Higgsfield bindings + Higgsfield catalogue naming",
    models: [
    { id: "Higgsfield Soul 2", note: "image \u00b7 prompt; reference images (up to 10)" },
    { id: "Higgsfield Soul Cinema", note: "image \u00b7 prompt; reference images" },
    { id: "Higgsfield DoP", note: "image \u00b7 prompt; reference images" },
    { id: "Higgsfield video", note: "video \u00b7 prompt; start frame" },
    ],
  },
];