import type { ModelEntry } from "./types";

/* Models served by MuAPI rather than Kie.

   Every id below is a catalog id of our own; the provider path it maps to lives
   in worker/muapi.ts MUAPI_ROUTES and was proven by that endpoint's live 422,
   which named the fields it requires:
     minimax-h3-image-to-video        -> prompt, image_url
     minimax-h3-image-to-video-spicy  -> image_url
     veo3.1-image-to-video            -> prompt, image_url
     veo3.1-fast-image-to-video       -> prompt, image_url

   Each takes ONE source image (image_url), which is why these carry a start slot
   and no end frame: claiming an end-frame we cannot send would be a dead field. */

const ASPECT = ["16:9", "9:16", "1:1"] as const;

export const muapiMinimaxH3: ModelEntry = {
  id: "muapi-minimax-h3",
  provider: "muapi",
  surface: "video",
  label: "MiniMax H3 · MuAPI",
  roles: { start: 1 },
  settings: {
    aspectRatio: { type: "enum", values: ASPECT, default: "16:9" },
    motion: { type: "enum", values: ["standard", "fast"], default: "standard" },
  },
};

export const muapiMinimaxH3Spicy: ModelEntry = {
  id: "muapi-minimax-h3-spicy",
  provider: "muapi",
  surface: "video",
  label: "MiniMax H3 Spicy · MuAPI",
  roles: { start: 1 },
  settings: {
    aspectRatio: { type: "enum", values: ASPECT, default: "16:9" },
  },
};

export const muapiVeo31: ModelEntry = {
  id: "muapi-veo-3-1",
  provider: "muapi",
  surface: "video",
  label: "Veo 3.1 · MuAPI",
  roles: { start: 1 },
  settings: {
    aspectRatio: { type: "enum", values: ASPECT, default: "16:9" },
  },
};

export const muapiVeo31Fast: ModelEntry = {
  id: "muapi-veo-3-1-fast",
  provider: "muapi",
  surface: "video",
  label: "Veo 3.1 Fast · MuAPI",
  roles: { start: 1 },
  settings: {
    aspectRatio: { type: "enum", values: ASPECT, default: "16:9" },
  },
};

export const MUAPI_VIDEO_MODELS: readonly ModelEntry[] = [
  muapiMinimaxH3,
  muapiMinimaxH3Spicy,
  muapiVeo31,
  muapiVeo31Fast,
];
