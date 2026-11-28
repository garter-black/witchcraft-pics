/* Which providers can serve a given catalogue model, and under what name.

   A model is not a provider. Seedance 2.0 Mini is sold by Kie.ai AND by MuAPI;
   Kling and Wan likewise appear on several. Until this existed, the studio
   silently meant "Kie" whenever it said a model name, and a visitor comparing
   providers had no way to say which one they wanted.

   `wired` is the honest bit: it is true only where this studio has a route that
   can actually submit. An option that is listed but not wired is shown, marked
   and refused - never offered as if it worked. */

/* A route key, not a Provider: muapi/minimax/google are real destinations we
   list but do not authenticate against yet, and widening Provider would force
   credential UI for keys we cannot accept. */
export type RouteKey = "kie" | "higgsfield" | "muapi" | "minimax" | "google" | "runpod" | "local" | "sogni";

export type RouteOption = {
  /** Stable key used by the store and the request body. */
  key: RouteKey;
  provider: RouteKey;
  /** Human label for the dropdown. */
  label: string;
  /** The provider's own model id for this route. */
  providerModel: string;
  /** True only when worker/kie.ts can submit it today. */
  wired: boolean;
};

export const MODEL_ROUTES: Record<string, readonly RouteOption[]> = {
  "kie-seedance-2-mini": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "bytedance/seedance-2-mini", wired: true },
    { key: "muapi", provider: "muapi", label: "MuAPI", providerModel: "/api/v1/seedance-2-image-to-video", wired: true },
  ],
  "kie-wan-2-6-flash-i2v": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "wan/2-6-flash-image-to-video", wired: true },
  ],
  "kie-wan-2-6-flash-v2v": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "wan/2-6-flash-video-to-video", wired: true },
  ],
  "kie-wan-3-prime": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "wan/3-0-video-prime", wired: true },
  ],
  "kie-wan-3": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "wan/3-0-video", wired: true },
  ],
  "kie-wan-2-2": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "wan/2-2-a14b-text-to-video-turbo", wired: true },
  ],
  "kie-kling-3": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "kling-3.0/video", wired: true },
  ],
  "muapi-minimax-h3": [
    { key: "muapi", provider: "muapi", label: "MuAPI", providerModel: "/api/v1/minimax-h3-image-to-video", wired: true },
  ],
  "muapi-minimax-h3-spicy": [
    { key: "muapi", provider: "muapi", label: "MuAPI", providerModel: "/api/v1/minimax-h3-image-to-video-spicy", wired: true },
  ],
  "muapi-veo-3-1": [
    { key: "muapi", provider: "muapi", label: "MuAPI", providerModel: "/api/v1/veo3.1-image-to-video", wired: true },
  ],
  "muapi-veo-3-1-fast": [
    { key: "muapi", provider: "muapi", label: "MuAPI", providerModel: "/api/v1/veo3.1-fast-image-to-video", wired: true },
  ],
  "kie-seedream-5-flash": [
    { key: "kie", provider: "kie", label: "Kie.ai", providerModel: "seedream/5-flash-text-to-image", wired: true },
  ],
  "sogni-dark-beast-krea2-v3": [
    { key: "sogni", provider: "sogni", label: "Sogni", providerModel: "dark_beast_krea2_fp8", wired: true },
  ],
};

/** Every route a model offers, or none when it is not in the table. */
export function routesFor(modelId: string): readonly RouteOption[] {
  return MODEL_ROUTES[modelId] ?? [];
}

/** The route a request should use: the chosen one when it is wired, otherwise
    the first wired one. Returns undefined when the model has no wired route. */
export function resolveRoute(modelId: string, chosen?: string): RouteOption | undefined {
  const options = routesFor(modelId);
  const picked = options.find((option) => option.key === chosen && option.wired);
  return picked ?? options.find((option) => option.wired);
}

/** Provider model id -> our catalogue id.

    Server-side job records store the PROVIDER's model string (for example
    "seedream/5-flash-image-to-image"), so restoring history straight from them
    put provider ids on screen as if they were model names. This reverse map is
    what turns them back into the row the visitor actually pressed. */
export function catalogIdForProviderModel(providerModel: string): string | undefined {
  for (const [catalogId, options] of Object.entries(MODEL_ROUTES)) {
    if (options.some((option) => option.providerModel === providerModel)) return catalogId;
  }
  return undefined;
}
