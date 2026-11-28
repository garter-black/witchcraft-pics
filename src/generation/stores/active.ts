import { create } from "zustand";
import { persist } from "zustand/middleware";

import { getModel } from "../catalog";
import type { Surface } from "../catalog/types";
import { browserStorage } from "./browser-storage";

/** Results one press of Generate produces. Models that do not carry a count of
    their own are submitted once per result — every unit is a real platform
    request — so the ceiling is deliberately small. */
export const MAX_BATCH = 4;

type ActiveState = {
  surface: Surface;
  model: string;
  /* Video can hold more than one model at a time: one press then renders the
     same prompt once per selected model, so a shot can be compared across
     providers instead of remembered. Image stays single-model. The array is
     always ordered and deduped, and `model` is always its first entry so every
     existing reader (retry, gallery, the composer header) keeps working. */
  models: string[];
  /* Which provider route the visitor picked, per model. Absent means "the first
     wired route", so an untouched model behaves exactly as before. */
  routes: Record<string, string>;
  setRoute: (modelId: string, key: string) => void;
  /** The model the visitor picked DELIBERATELY. While set, no automatic path
      (gallery intent, view switch, default rehydrate) may replace it - that is
      what made a chosen Wan 2.6 keep snapping back to Seedream. */
  pinned: string | null;
  chooseModel: (id: string) => void;
  batch: number;
  setModel: (id: string) => void;
  toggleModel: (id: string) => void;
  setBatch: (count: number) => void;
};

/** A video press is one request per selected model, so the set is capped. */
export const MAX_MODELS = 4;

export const useActive = create<ActiveState>()(
  persist(
    (set) => ({
      surface: "image",
      model: "kie-seedream-5-flash",
      models: ["kie-seedream-5-flash"],
      routes: {},
      pinned: null,
      chooseModel: (id) => {
        const model = getModel(id);
        set(() => ({ model: model.id, surface: model.surface, models: [model.id], pinned: model.id }));
      },
      setRoute: (modelId, key) =>
        set((state) => (state.routes[modelId] === key ? state : { routes: { ...state.routes, [modelId]: key } })),
      batch: 1,
      setModel: (id) => {
        /* Who changed the model? Several call sites can, and one of them (district
           navigation) defaults to an image model - which is why a chosen video model
           appeared to reset to Seedream on its own. The stack frame names the caller,
           so this is evidence rather than another guess. */
        try {
          const caller = (new Error().stack || "").split(String.fromCharCode(10))[2] || "";
          console.info("[witchcraft-model] set " + id + " <- " + caller.trim().slice(0, 120));
        } catch {
          /* logging must never break a selection */
        }
        const model = getModel(id);
        set((state) =>
          state.model === model.id && state.surface === model.surface
            ? state
            : { model: model.id, surface: model.surface, models: [model.id] },
        );
      },
      /* Selecting a model that is already selected removes it, unless it is the
         last one: a video surface with nothing selected could not be pressed,
         and an empty set would silently drop the press. */
      toggleModel: (id) =>
        set((state) => {
          const model = getModel(id);
          if (model.surface !== "video" || state.surface !== "video") return state;
          const current = state.models.length ? state.models : [state.model];
          const next = current.includes(id)
            ? current.filter((entry) => entry !== id)
            : [...current, id].slice(0, MAX_MODELS);
          if (!next.length || next.length === current.length && current.includes(id)) return state;
          return { models: next, model: next[0]! };
        }),
      setBatch: (count) =>
        set((state) => {
          const batch = Math.min(MAX_BATCH, Math.max(1, Math.round(count)));
          return state.batch === batch ? state : { batch };
        }),
    }),
    {
      name: "openhiggsfield.active.v2",
      storage: browserStorage(),
      partialize: (state) => ({
        surface: state.surface,
        model: state.model,
        models: state.models,
        routes: state.routes,
        pinned: state.pinned,
        batch: state.batch,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        try {
          getModel(state.model);
        } catch {
          state.setModel("kie-seedream-5-flash");
          return;
        }
        /* A stored set can name a model the catalog no longer carries. Drop
           those ids rather than letting the picker render a phantom. */
        const kept = (state.models ?? []).filter((id) => {
          try {
            return getModel(id).surface === state.surface;
          } catch {
            return false;
          }
        });
        if (!kept.length || kept.length !== state.models.length) {
          state.setModel(kept[0] ?? state.model);
        }
      },
    },
  ),
);
