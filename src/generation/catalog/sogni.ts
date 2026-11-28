import { imageModel } from "./defaults";

/* Dark Beast Krea 2 v3 — Sogni's uncensored photoreal fine-tune.
   Owner-only route: submitted through /api/sogni/* which requires a verified
   owner Google principal (OWNER_GOOGLE_EMAILS). Visitors cannot see or select
   this model; it is never in the public picker. */
export const sogniDarkBeastKrea2V3 = imageModel(
  "sogni-dark-beast-krea2-v3",
  "Dark Beast Krea 2 v3 · Sogni (owner)",
  {
    text: "dark_beast_krea2_fp8/text-to-image",
  },
);
