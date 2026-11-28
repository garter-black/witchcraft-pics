import { getModel, parseSettings } from "./catalog";
import type { GenerationPlane } from "./catalog/types";
import { useActive } from "./stores/active";
import { useImageMedia, useVideoMedia } from "./stores/media";
import { useImagePrompt, useVideoPrompt } from "./stores/prompt";
import { useSettings } from "./stores/settings";

/** The plane one model would submit.

    It takes the model id rather than reading the active one, because video can
    hold several models at once: every selected model gets its own plane, with
    its own dials, from the same prompt and the same attachments. */
export function assemblePlaneFor(modelId: string): GenerationPlane {
  const model = getModel(modelId);
  /* The store is chosen by the MODEL, never by the global surface flag.
     Attachments live in the per-surface store, so when the surface flag drifted
     (a view switch re-picked Seedream, an image model) a video model was handed
     the IMAGE store: the tray still showed the video, the request carried none,
     and the provider answered "add a source video". Deriving from the model makes
     that impossible regardless of what the surface flag says. */
  const surface = model.surface;
  const text = (surface === "image" ? useImagePrompt : useVideoPrompt).getState().text;
  const items = (surface === "image" ? useImageMedia : useVideoMedia).getState().items;
  const media: GenerationPlane["media"] = {};
  for (const item of items) {
    const max = model.roles[item.role];
    if (!max) continue;
    const list = media[item.role] ?? [];
    if (list.length >= max) continue;
    list.push(item);
    media[item.role] = list;
  }
  return {
    model: model.id,
    prompt: { text },
    media,
    settings: parseSettings(model, useSettings.getState().byModel[model.id] ?? {}),
  };
}

export function assemblePlane(): GenerationPlane {
  return assemblePlaneFor(useActive.getState().model);
}

/** One plane per selected model. Image stays single-model; video fans out. */
export function assemblePlanes(): GenerationPlane[] {
  const { model, models, surface } = useActive.getState();
  if (surface !== "video") return [assemblePlaneFor(model)];
  const ids = models.length ? models : [model];
  /* Deduped and order-stable: a duplicate id would submit the same paid render
     twice and put two identical tiles in the grid. */
  return [...new Set(ids)].map((id) => assemblePlaneFor(id));
}
