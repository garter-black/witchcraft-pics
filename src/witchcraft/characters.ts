/* The character roster, swept across C:, D:, E: and rabata: and vision + animation verified on 2-3 November 2026.

   21 rigged GLB entries across 18 distinct adult characters, all compressed below Cloudflare's
   25 MiB per-asset limit in /public:
   - 14 distinct characters carry native skeletal animations (including full Idle/Walk/Jog/Run
     on Graphite Artemis v2 and Invisible Woman, plus skeletal motion clips on Ms. Ani, Furina,
     Hu Tao, Keqing, Lilly Tactical Motion, College Girlfriend, Selian Siren, Arcane Jinx,
     Selunae, Sett, Dancing Butterfly, and owner-gated Sexy Patient Escape).
   - Childlike models found during the disk sweep (kl-default_214, nxd-default_321) are
     explicitly excluded per estate compliance rules.
   - `sexy-patient-escape` is `nsfw: true` (owner-only at both UI and Worker `/*.glb` HTTP layer);
     all other entries are `nsfw: false` (clothed or sexy-clothed). */

export type Character = {
  id: string; label: string; file: string; joints: number; meshes: number;
  anims: number; mb: number; shippable: boolean; source: string;
  nsfw: boolean | null;
};

export const CHARACTERS: readonly Character[] = [
  { id: "graphite-artemis", label: "Graphite Artemis · Walk/Run", file: "char-graphite-artemis-v2.glb", joints: 163, meshes: 14, anims: 4, mb: 10.3, shippable: true, source: "C:/Hecate-Umbra/apps/desktop-terrarium/assets/studio/graphite-artemis.glb", nsfw: false },
  { id: "invisible-women-marvel-rivals", label: "Invisible Woman · Walk/Run", file: "char-invisible-woman.glb", joints: 356, meshes: 11, anims: 3, mb: 12.2, shippable: true, source: "E:/09_OLD_PCS/D-PROFILE-2026/Downloads/invisible_women__marvel_rivals.glb", nsfw: false },
  { id: "movement-preview", label: "Invisible Woman (Preview)", file: "char-invisible-woman.glb", joints: 356, meshes: 11, anims: 3, mb: 12.2, shippable: true, source: "C:/Hecate-Umbra/artifacts/PANSOPHIA-CHARACTER-BATCH-20260921/invisible_women__marvel_rivals/movement-preview.glb", nsfw: false },
  { id: "ms-ani-grok", label: "Ms. Ani · Grok (Animated)", file: "char-ani.glb", joints: 444, meshes: 12, anims: 2, mb: 12.3, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/upstream/dlp3d.ai/public/characters/Ani-default_481.glb", nsfw: false },
  { id: "lilly-tactical-motion", label: "Lilly · Tactical Motion", file: "char-lilly-motion.glb", joints: 173, meshes: 13, anims: 1, mb: 23.9, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/preview/models/portrait-b/scene.gltf", nsfw: false },
  { id: "college-girlfriend", label: "College Girlfriend · Animated", file: "char-college-girlfriend.glb", joints: 102, meshes: 10, anims: 1, mb: 17.8, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/preview/models/portrait-a/converted.glb", nsfw: false },
  { id: "furina-animated", label: "Furina · Animated", file: "char-furina.glb", joints: 311, meshes: 10, anims: 2, mb: 17.9, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/upstream/dlp3d.ai/public/characters/FNN-default_296.glb", nsfw: false },
  { id: "hutao-animated", label: "Hu Tao · Animated", file: "char-hutao.glb", joints: 177, meshes: 9, anims: 2, mb: 10.1, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/upstream/dlp3d.ai/public/characters/HT-default_214.glb", nsfw: false },
  { id: "keqing-animated", label: "Keqing · Animated", file: "char-keqing.glb", joints: 197, meshes: 9, anims: 2, mb: 11.9, shippable: true, source: "C:/Hecate-Umbra/work/bed-stellar-preview-20261004/upstream/dlp3d.ai/public/characters/KQ-default_420.glb", nsfw: false },
  { id: "arcane-jinx", label: "Arcane Jinx · Animated", file: "char-jinx.glb", joints: 1112, meshes: 12, anims: 3, mb: 4.4, shippable: true, source: "C:/Hecate-Umbra/work/spatial-portals-20261018/out/jinx.glb", nsfw: false },
  { id: "selunae-animated", label: "Selunae · Animated", file: "char-selunae.glb", joints: 517, meshes: 14, anims: 7, mb: 16.6, shippable: true, source: "C:/Hecate-Umbra/profiles/hecate/artifacts/BLACK-GARTER-HUB-20260909/deployment/ready-made-character-review/free-casting-20260915/selunae-source/selunae-vendor.glb", nsfw: false },
  { id: "selian-siren-rig", label: "Selian Siren · Animated", file: "char-selian.glb", joints: 184, meshes: 8, anims: 3, mb: 5.6, shippable: true, source: "E:/09_OLD_PCS/D-PROFILE-2026/Downloads/selian_siren_rig.glb", nsfw: false },
  { id: "sett", label: "Sett · Animated", file: "char-sett.glb", joints: 145, meshes: 7, anims: 1, mb: 15.7, shippable: true, source: "E:/storage-offload-20261017-Downloads/sett.glb", nsfw: false },
  { id: "dancing-butterfly", label: "Dancing Butterfly · Animated", file: "char-butterfly.glb", joints: 36, meshes: 18, anims: 1, mb: 9.7, shippable: true, source: "E:/09_OLD_PCS/D-PROFILE-2026/Downloads/dancing_butterfly.glb", nsfw: false },
  { id: "animation-repaired", label: "Dancing Butterfly (Repaired)", file: "char-butterfly.glb", joints: 36, meshes: 18, anims: 1, mb: 9.7, shippable: true, source: "C:/Hecate-Umbra/artifacts/PANSOPHIA-CHARACTER-BATCH-20260921/dancing_butterfly/animation-repaired.glb", nsfw: false },
  { id: "huntress-study", label: "Huntress Study", file: "huntress-v3.glb", joints: 433, meshes: 20, anims: 1, mb: 21.6, shippable: true, source: "C:/Hecate-Umbra/apps/desktop-terrarium/assets/studio/huntress-study.glb", nsfw: false },
  { id: "huntress", label: "Huntress", file: "char-huntress-full-v2.glb", joints: 433, meshes: 20, anims: 1, mb: 14.3, shippable: true, source: "E:/09_OLD_PCS/D-PROFILE-2026/Downloads/huntress.glb", nsfw: false },
  { id: "huntress-1", label: "Huntress (1)", file: "char-huntress-full-v2.glb", joints: 433, meshes: 20, anims: 1, mb: 14.3, shippable: true, source: "E:/storage-offload-20261017-Downloads/huntress (1).glb", nsfw: false },
  { id: "stellar-blade-eve-planet-diving-suit-7th", label: "Stellar Blade · Eve (7th Diving Suit)", file: "char-eve.glb", joints: 408, meshes: 20, anims: 0, mb: 17.6, shippable: true, source: "E:/storage-offload-20261017-Downloads/stellar_blade_-_eve_planet_diving_suit_7th.glb", nsfw: false },
  { id: "stellar-blade-eve-war-aegis", label: "Stellar Blade · Eve (War Aegis)", file: "char-eve-war-aegis.glb", joints: 260, meshes: 18, anims: 0, mb: 15.2, shippable: true, source: "E:/storage-offload-20261017-Downloads/stellar_blade_-_eve_war_aegis.zip", nsfw: false },
  { id: "stellar-blade-andro-eidos", label: "Stellar Blade · Andro-Eidos", file: "char-andro-eidos.glb", joints: 269, meshes: 16, anims: 7, mb: 12.3, shippable: true, source: "E:/storage-offload-20261017-Downloads/stellar_blade_-_andro_eidos.glb", nsfw: false },
  { id: "stellar-blade-lily-stargazer-coat", label: "Stellar Blade · Lily (Stargazer Coat)", file: "char-lily.glb", joints: 220, meshes: 13, anims: 0, mb: 10.9, shippable: true, source: "E:/storage-offload-20261017-Downloads/stellar_blade_-_lily_stargazer_coat.glb", nsfw: false },
  { id: "riya-business", label: "Riya · Business Suit (Rigged)", file: "char-riya.glb", joints: 65, meshes: 12, anims: 0, mb: 22.2, shippable: true, source: "C:/Hecate-Umbra/profiles/hecate/artifacts/BLACK-GARTER-HUB-20260909/deployment/ready-made-character-review/riya-source/assets/riya-preview.glb", nsfw: false },
  { id: "woman-black-bikini", label: "Woman Sitting in Black Bikini", file: "char-black-bikini.glb", joints: 0, meshes: 13, anims: 0, mb: 9.0, shippable: true, source: "E:/storage-offload-20261017-Downloads/woman_sitting_in_black_bikini.glb", nsfw: false },
  { id: "dark-fantasy-sorceress", label: "Dark Fantasy Sorceress · Crystal Staff", file: "char-sorceress.glb", joints: 0, meshes: 24, anims: 0, mb: 11.4, shippable: true, source: "E:/09_OLD_PCS/D-PROFILE-2026/Downloads/dark_fantasy_sorceress_crystal_staff.glb", nsfw: false },
  { id: "dark-elf-spellblade", label: "Dark Elf Spellblade · Obsidian Armor", file: "char-dark-elf.glb", joints: 0, meshes: 21, anims: 0, mb: 7.2, shippable: true, source: "E:/storage-offload-20261017-Downloads/dark_elf_spellblade_in_obsidian_armor.glb", nsfw: false },
  { id: "girl-sculpt", label: "Girl · Athletic Sculpt", file: "char-girl-sculpt.glb", joints: 0, meshes: 20, anims: 0, mb: 8.9, shippable: true, source: "E:/storage-offload-20261017-Downloads/girl.glb", nsfw: false },
  { id: "japan-young-woman", label: "Japan Young Woman · Bikini Sculpt", file: "char-japan-woman.glb", joints: 0, meshes: 15, anims: 0, mb: 8.3, shippable: true, source: "E:/storage-offload-20261017-Downloads/japan_young_woman.glb", nsfw: false },
  { id: "anahita-trio", label: "Anahita, Anael & Laila · Winged Trio", file: "char-anahita-trio.glb", joints: 0, meshes: 158, anims: 0, mb: 14.5, shippable: true, source: "E:/storage-offload-20261017-Downloads/anahita__anael__laila.glb", nsfw: false },
  { id: "3daistock", label: "3DAISTOCK · Leather & Bodysuit", file: "char-3daistock.glb", joints: 0, meshes: 5, anims: 0, mb: 5.1, shippable: true, source: "E:/storage-offload-20261017-Downloads/3daistock.glb", nsfw: false },
  { id: "sexy-patient-escape", label: "Sexy Patient Escape (Animated · Nude)", file: "char-sexy-patient.glb", joints: 102, meshes: 26, anims: 1, mb: 7.6, shippable: true, source: "E:/storage-offload-20261017-Downloads/sexy_patient_escape.glb", nsfw: true },
  { id: "btch-better-have-my-money", label: "B*tch Better Have My Money (Nude)", file: "char-btch-money.glb", joints: 0, meshes: 19, anims: 0, mb: 6.9, shippable: true, source: "E:/storage-offload-20261017-Downloads/btch_better_have_my_money.glb", nsfw: true },
  { id: "elara-voss", label: "Elara Voss · Open Shirt (Nude)", file: "char-elara-voss.glb", joints: 0, meshes: 6, anims: 0, mb: 4.6, shippable: true, source: "E:/storage-offload-20261017-Downloads/elara_voss_anxious_expression.glb", nsfw: true },
];

export const SHIPPABLE = CHARACTERS.filter((c) => c.shippable);
export const NEEDS_COMPRESSION = CHARACTERS.filter((c) => !c.shippable);

export type WorldCharacterEntry = { file: string; nsfw: boolean | null; label: string };

export const WORLD_CHARACTERS: Record<string, WorldCharacterEntry> = {
  "graphite-artemis": { file: "/char-graphite-artemis-v2.glb", nsfw: false, label: "Graphite Artemis · Walk/Run" },
  "invisible-woman": { file: "/char-invisible-woman.glb", nsfw: false, label: "Invisible Woman · Walk/Run" },
  "ms-ani": { file: "/char-ani.glb", nsfw: false, label: "Ms. Ani · Grok (Anim)" },
  "lilly-motion": { file: "/char-lilly-motion.glb", nsfw: false, label: "Lilly · Tactical Motion" },
  "college-girlfriend": { file: "/char-college-girlfriend.glb", nsfw: false, label: "College Girlfriend (Anim)" },
  furina: { file: "/char-furina.glb", nsfw: false, label: "Furina (Anim)" },
  hutao: { file: "/char-hutao.glb", nsfw: false, label: "Hu Tao (Anim)" },
  keqing: { file: "/char-keqing.glb", nsfw: false, label: "Keqing (Anim)" },
  jinx: { file: "/char-jinx.glb", nsfw: false, label: "Arcane Jinx (Anim)" },
  selunae: { file: "/char-selunae.glb", nsfw: false, label: "Selunae (Anim)" },
  "selian-siren": { file: "/char-selian.glb", nsfw: false, label: "Selian Siren (Anim)" },
  sett: { file: "/char-sett.glb", nsfw: false, label: "Sett (Anim)" },
  "dancing-butterfly": { file: "/char-butterfly.glb", nsfw: false, label: "Dancing Butterfly (Anim)" },
  huntress: { file: "/huntress-v3.glb", nsfw: false, label: "Huntress" },
  "huntress-full": { file: "/char-huntress-full-v2.glb", nsfw: false, label: "Huntress (Full)" },
  "stellar-blade-eve": { file: "/char-eve.glb", nsfw: false, label: "Eve · 7th Diving Suit" },
  "stellar-blade-eve-war-aegis": { file: "/char-eve-war-aegis.glb", nsfw: false, label: "Eve · War Aegis Suit" },
  "stellar-blade-andro": { file: "/char-andro-eidos.glb", nsfw: false, label: "Andro-Eidos" },
  "stellar-blade-lily": { file: "/char-lily.glb", nsfw: false, label: "Lily · Stargazer Coat" },
  "riya-business": { file: "/char-riya.glb", nsfw: false, label: "Riya · Business Suit" },
  "woman-black-bikini": { file: "/char-black-bikini.glb", nsfw: false, label: "Woman · Black Bikini" },
  "dark-fantasy-sorceress": { file: "/char-sorceress.glb", nsfw: false, label: "Dark Fantasy Sorceress" },
  "dark-elf-spellblade": { file: "/char-dark-elf.glb", nsfw: false, label: "Dark Elf Spellblade" },
  "girl-sculpt": { file: "/char-girl-sculpt.glb", nsfw: false, label: "Girl · Athletic Sculpt" },
  "japan-young-woman": { file: "/char-japan-woman.glb", nsfw: false, label: "Japan Young Woman" },
  "anahita-trio": { file: "/char-anahita-trio.glb", nsfw: false, label: "Anahita, Anael & Laila" },
  "3daistock": { file: "/char-3daistock.glb", nsfw: false, label: "3DAISTOCK · Bodysuit" },
  "sexy-patient-escape": { file: "/char-sexy-patient.glb", nsfw: true, label: "Sexy Patient Escape (Nude · Owner)" },
  "btch-better-have-my-money": { file: "/char-btch-money.glb", nsfw: true, label: "B*tch Better Have My Money (Nude · Owner)" },
  "elara-voss": { file: "/char-elara-voss.glb", nsfw: true, label: "Elara Voss · Open Shirt (Nude · Owner)" },
};

/** True when a public .glb path belongs to a character explicitly marked adult (nsfw === true). */
export function isAdultCharacterGlbPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  for (const entry of Object.values(WORLD_CHARACTERS)) {
    if (entry.file.toLowerCase() === lower && entry.nsfw === true) return true;
  }
  for (const c of CHARACTERS) {
    const cf = c.file.toLowerCase();
    if ((cf === lower || "/" + cf === lower) && c.nsfw === true) return true;
  }
  return false;
}
