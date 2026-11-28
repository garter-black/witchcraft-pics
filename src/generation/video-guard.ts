/* A press that asks for video, on a model that cannot take video.

   Rio hit this twice: a prompt saying "recreate @video1" ran on
   seedream/5-flash-image-to-image, an IMAGE edit model. Nothing failed - the
   provider happily edited an image - so the only signal was a wrong-looking
   result and a wasted credit. The composer was simply sitting on an image model
   while the reference tray held a video.

   This is deliberately a refusal with a named cause rather than a silent
   re-route: quietly switching the visitor's model would spend money on a
   different provider than the one they chose. */
import type { GenerationPlane } from "./catalog/types";
import type { ModelEntry } from "./catalog/types";

/** True when the plane asks for video in a way this model cannot serve. */
export function videoIntentBlocked(entry: ModelEntry, plane: GenerationPlane): boolean {
  const hasVideoMedia = (plane.media.video?.length ?? 0) > 0;
  const mentionsVideo = /@video\d*/i.test(plane.prompt.text);
  if (!hasVideoMedia && !mentionsVideo) return false;
  /* A model that declares a video role, or a video surface, can serve this. */
  return !entry.roles.video && entry.surface !== "video";
}

/** The message shown when it is blocked, naming the model and the fix. */
export function videoIntentMessage(entry: ModelEntry): string {
  return `${entry.label} takes no video input, so this would have edited a still instead. Switch to a video model (Wan, Kling, Seedance) or remove the video reference.`;
}
