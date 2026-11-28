/** Every Kie.ai model the provider publishes, harvested from its own
    documentation sidebar on 1 November 2026.

    172 models across 26 provider groups. Each entry carries the
    provider's own page slug, so a visitor can be shown the source rather
    than a claim: the link is docs.kie.ai/market/<group>/<slug>.

    A slug is NOT always the runtime model id (bytedance/seedance-2-mini is
    /market/bytedance/seedance-2-mini, but kling's ids differ from its slugs),
    so only the WIRED list below asserts an id - everything else is a listing
    with a link, never a promise that this studio can render it. */

export type CatalogGroup = { provider: string; models: string[] };

export const KIE_CATALOG: readonly CatalogGroup[] = [
  { provider: "bytedance", models: ["seedance-2", "seedance-2-5", "seedance-2-5-draft", "seedance-2-fast", "seedance-2-mini", "v1-lite-image-to-video", "v1-lite-text-to-video", "v1-pro-fast-image-to-video", "v1-pro-image-to-video", "v1-pro-text-to-video"] },
  { provider: "chat", models: ["claude-code-integration", "gpt-5-2", "gpt-5-5", "gpt-5-6-luna", "gpt-5-6-sol", "gpt-5-6-terra", "gpt-6-1-sol", "gpt-6-1-terra", "gpt-6-astra", "gpt-6-luna", "gpt-6-sol"] },
  { provider: "claude", models: ["claude-fable-5", "claude-haiku-4-5", "claude-haiku-5-5", "claude-opus-4-5", "claude-opus-4-6", "claude-opus-4-7", "claude-opus-4-8", "claude-opus-5", "claude-opus-5-5", "claude-sonnet-4-5", "claude-sonnet-4-6", "claude-sonnet-5", "claude-sonnet-5-5"] },
  { provider: "codex", models: ["gpt-codex"] },
  { provider: "elevenlabs", models: ["audio-isolation", "text-to-dialogue-v3", "text-to-speech-multilingual-v2", "text-to-speech-turbo-2-5"] },
  { provider: "flux2", models: ["flex-image-to-image", "flex-text-to-image", "pro-image-to-image", "pro-text-to-image"] },
  { provider: "flux3", models: ["klein-edit-image", "klein-text-to-image"] },
  { provider: "gemini", models: ["gemini-2-5-pro", "gemini-3-1-pro", "gemini-3-5-flash", "gemini-3-5-flash-openai", "gemini-3-6-flash", "gemini-3-6-flash-openai", "gemini-3-7-flash", "gemini-3-7-flash-openai", "gemini-3-8-flash", "gemini-3-8-flash-openai", "gemini-3-pro", "gemini-4-argon", "gemini-4-argon-openai"] },
  { provider: "google", models: ["gemini-2-5-pro-tts", "gemini-3-1-flash-tts", "gemini-3-8-flash-lite-tts", "gemini-3-8-flash-tts", "gemini-omni-flash-1-1", "imagen4", "imagen4-fast", "imagen4-ultra", "nano-banana", "nano-banana-2-lite", "nano-banana-edit", "nanobanana-2-1", "nanobanana2", "pro-image-to-image"] },
  { provider: "gpt", models: ["gpt-image-2-5-flare-image-to-image", "gpt-image-2-5-flare-text-to-image", "gpt-image-2-5-sunburst-image-to-image", "gpt-image-2-5-sunburst-text-to-image", "gpt-image-2-image-to-image", "gpt-image-2-text-to-image"] },
  { provider: "grok", models: ["grok-4-3", "grok-4-5", "grok-4-6", "grok-4-7"] },
  { provider: "hailuo", models: ["02-image-to-video-pro", "02-image-to-video-standard", "02-text-to-video-pro", "02-text-to-video-standard", "2-3-image-to-video-pro", "2-3-image-to-video-standard"] },
  { provider: "happyhorse", models: ["image-to-video", "reference-to-video", "text-to-video", "video-edit"] },
  { provider: "ideogram", models: ["character", "character-edit", "character-remix", "v3-edit", "v3-remix", "v3-text-to-image"] },
  { provider: "infinitalk", models: ["from-audio"] },
  { provider: "kimi", models: ["kimi-k3"] },
  { provider: "kling", models: ["ai-avatar-pro", "ai-avatar-standard", "image-to-video", "kling-3-0", "motion-control", "motion-control-v3", "text-to-video", "v2-1-master-image-to-video", "v2-1-master-text-to-video", "v2-1-pro", "v2-1-standard", "v25-turbo-image-to-video-pro", "v25-turbo-text-to-video-pro", "v3-omni-image-to-video", "v3-omni-reference-to-video", "v3-omni-text-to-video", "v3-omni-transformation", "v3-turbo-image-to-video", "v3-turbo-text-to-video", "v4-keyframe-to-video", "v4-reference-to-video"] },
  { provider: "pixverse", models: ["extend", "image-to-video", "reference-to-video", "text-to-video", "transition", "v6-max-image-to-video", "v6-max-text-to-video"] },
  { provider: "qwen", models: ["image-edit", "image-to-image", "text-to-image"] },
  { provider: "qwen2", models: ["image-edit", "text-to-image"] },
  { provider: "qwen3", models: ["image-to-image", "text-to-image"] },
  { provider: "recraft", models: ["crisp-upscale", "remove-background"] },
  { provider: "seedream", models: ["4-5-edit", "4-5-text-to-image", "5-flash-image-to-image", "5-flash-layer-decomposition", "5-flash-text-to-image", "5-lite-text-to-image", "5-pro-image-to-image", "5-pro-layer-decomposition", "5-pro-text-to-image", "seedream", "seedream-v4-edit", "seedream-v4-text-to-image"] },
  { provider: "topaz", models: ["image-upscale", "video-upscale"] },
  { provider: "volcengine", models: ["video-to-video-lip-sync"] },
  { provider: "wan", models: ["2-2-a14b-image-to-video-turbo", "2-2-a14b-speech-to-video-turbo", "2-2-a14b-text-to-video-turbo", "2-2-animate-move", "2-2-animate-replace", "2-5-image-to-video", "2-5-text-to-video", "2-6-flash-image-to-video", "2-6-flash-video-to-video", "2-6-image-to-video", "2-6-text-to-video", "2-6-video-to-video", "2-7-image", "2-7-image-pro", "2-7-image-to-video", "2-7-r2v", "2-7-text-to-video", "2-7-videoedit", "3-0-video", "3-0-video-prime"] },
];

export const KIE_MODEL_COUNT = 172;

/** The models this studio can actually submit, with the provider id each one
    is bound to and the inputs its own schema documents. Anything not here is
    listed for comparison and is NOT offered as a generation target. */
export const WIRED: readonly { label: string; provider: string; id: string; inputs: string }[] = [
  { label: "Wan 3.0 Prime", provider: "Kie.ai", id: "wan/3-0-video-prime", inputs: "prompt; first_frame_url; last_frame_url; reference_image_urls; reference_video_urls" },
  { label: "Wan 3.0", provider: "Kie.ai", id: "wan/3-0-video", inputs: "prompt; first_frame_url; last_frame_url; reference_image_urls; reference_video_urls" },
  { label: "Wan 2.2 A14B Turbo", provider: "Kie.ai", id: "wan/2-2-a14b-text-to-video-turbo", inputs: "prompt; first_frame_url; last_frame_url" },
  { label: "Seedance 2.0 Mini", provider: "Kie.ai", id: "bytedance/seedance-2-mini", inputs: "prompt; first_frame_url; last_frame_url; reference_image_urls; reference_video_urls; reference_audio_urls; generate_audio" },
  { label: "Kling 3.0", provider: "Kie.ai", id: "kling-3.0/video", inputs: "prompt; image_urls; duration; mode; sound" },
  { label: "Seedream 5.0 Flash", provider: "Kie.ai", id: "seedream/5-flash-text-to-image", inputs: "prompt; aspect_ratio; size; output_format" },
  { label: "Seedream 5.0 Flash (edit)", provider: "Kie.ai", id: "seedream/5-flash-image-to-image", inputs: "prompt; image_urls; aspect_ratio; size" },
];
