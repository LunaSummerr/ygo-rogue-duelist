// Sorting and grouping for Collection > Relics. Imported by mobile.js.
// Order of the effect groups shown inside each relic kind.
export const relicEffectGroups = [
  "Healing",
  "Damage",
  "Shop and Coins",
  "ATK Increase",
  "DEF Increase",
  "Draw / search",
  "Summoning",
  "Fusion",
  "Deck",
  "Graveyard",
  "Other",
];
// Finer groups for the relics the checks in relicEffectGroup leave over, first match wins (user, 2026-12-25: a button
// per category; half of the relics were "Other"). They read the whole text except what stands in brackets.
const finerGroups = [
  ["Fusion", /fusion (?:summon|monster|material)/i],
  [
    "Draw / search",
    /\bdraws?\b|opening hand|hand size|to your hand|cards? in their hand/i,
  ],
  [
    "Summoning",
    /(?:special|tribute|ritual) summon|normal summon (?:\d|monsters)/i,
  ],
  [
    "Deck",
    /your card pool|(?:main|your) deck (?:minimum|can)|cards in your deck\./i,
  ],
  ["Graveyard", /(?:from|to|in) (?:your|the|either) GY\b|banish/i],
];
const finerGroup = (text) => {
  const effect = text.replace(/\([^)]*\)/g, "");
  return finerGroups.find(([, pattern]) => pattern.test(effect))?.[0];
};
// Guesses a relic's effect group from its text with keyword patterns (the first sentence decides, except Shop and Coins which scans all of it).
// The order of the checks matters: Healing, Damage, Shop and Coins, ATK, DEF, a looser Damage check, then finerGroups.
export function relicEffectGroup(id, text) {
  const benefit = text.split(".")[0];
  if (
    /heal|your LP become 0|recover.*LP|gain [\d,]+ (?:additional )?LP/i.test(
      benefit,
    )
  )
    return "Healing";
  if (
    /inflict|deal .*damage|opponent.*(?:takes?|loses?).*(?:damage|LP)|battle damage.*(?:double|increase)/i.test(
      benefit,
    )
  )
    return "Damage";
  if (/shop|coin|booster|reroll|reveal|prices|refund|purchase/i.test(text))
    return "Shop and Coins";
  if (
    /gains? [\d,]+ (?:additional )?ATK|ATK[^.]*(?:increase|gain)|increase[^.]*ATK/i.test(
      benefit,
    )
  )
    return "ATK Increase";
  if (
    /gains? [\d,]+ (?:additional )?DEF|DEF[^.]*(?:increase|gain)|increase[^.]*DEF/i.test(
      benefit,
    )
  )
    return "DEF Increase";
  if (/damage|opponent starts.*fewer LP/i.test(benefit)) return "Damage";
  return finerGroup(text) || "Other";
}
// Collection › Relics groups (2026-11-17): normal, then fused (every fusion, cursed pieces included), then cursed.
export const relicKinds = ["Normal Relics", "Fused Relics", "Shadow Relics"];
// Shadow relics: a cursed_ id, or a relic with an upside/drawback split (Glass Shard keeps its old id; Chinese report, 2026-11-29).
export const isShadowRelic = (id, info) =>
  String(id).startsWith("cursed_") || !!info?.[id]?.parts?.length;
// Adds relicKind and effectGroup to each row and sorts by kind, then effect group, then name. `fused` is the list of fused relic ids,
// `info` the artifact info map (used to spot upside/drawback relics); artifacts[id][2] is the relic's text.
export function sortRelicCollection(rows, artifacts, fused = [], info = {}) {
  const fusedIds = new Set(fused),
    kind = (id) =>
      fusedIds.has(id)
        ? "Fused Relics"
        : isShadowRelic(id, info)
          ? "Shadow Relics"
          : "Normal Relics";
  return rows
    .map((row) => ({
      ...row,
      relicKind: kind(row.id),
      effectGroup: relicEffectGroup(row.id, artifacts[row.id][2]),
    }))
    .sort(
      (a, b) =>
        relicKinds.indexOf(a.relicKind) - relicKinds.indexOf(b.relicKind) ||
        relicEffectGroups.indexOf(a.effectGroup) -
          relicEffectGroups.indexOf(b.effectGroup) ||
        a.name.localeCompare(b.name),
    );
}
