export type Surface = "image" | "video";
export type Provider = "runpod" | "higgsfield" | "local" | "kie" | "muapi" | "sogni";
export type MediaRole = "start" | "end" | "reference" | "video" | "audio";

export type MediaItem = {
  id: string;
  url: string;
  role: MediaRole;
};

export type SettingField =
  | { type: "enum"; values: readonly string[]; default: string }
  | { type: "range"; min: number; max: number; default: number; step?: number }
  | { type: "boolean"; default: boolean };

export type PlatformPaths = {
  text?: string;
  image?: string;
  firstLast?: string;
  reference?: string;
};

/* What one second of output costs on the model's own provider.

   A model with no reviewed rate carries NO pricing block at all: the picker
   then says the rate is unpublished rather than showing a number nobody could
   stand behind. Rates are per second of output because that is how the video
   providers actually bill, and an estimate built from "per generation" would
   be wrong the moment the duration dial moves. */
export type ModelPricing = {
  /** Credits the provider charges per second, keyed by the resolution value. */
  creditsPerSecond: Partial<Record<string, number>>;
  /** Credits per US dollar on this provider's own top-up scale. */
  creditsPerUsd: number;
  /** Where the rate was read, and the date it was read. */
  source: string;
  checkedAt: string;
  /** false when the rate comes from a reseller comparison, not provider docs. */
  official: boolean;
};

export type ModelEntry = {
  provider?: Provider;
  endpoint?: string;
  id: string;
  surface: Surface;
  label: string;
  roles: Partial<Record<MediaRole, number>>;
  settings: Record<string, SettingField>;
  /** Submit paths when the shared mapper is enough. Soul, Kling 3, and Seedance keep custom maps. */
  paths?: PlatformPaths;
  /** Provider rate, when one has been read and recorded. Absent means unknown. */
  pricing?: ModelPricing;
};

export type GenerationPlane = {
  model: string;
  prompt: { text: string };
  media: Partial<Record<MediaRole, MediaItem[]>>;
  settings: Record<string, unknown>;
};
