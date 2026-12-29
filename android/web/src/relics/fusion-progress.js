// How far a run is with each relic fusion (game/relics/relic_fusions.py), for the hints on a piece relic and the
// "Fusions you have started" list of the Run relics window (both relic-inspect.js).
//
// Recipes are a discovery: a fusion the player has never made shows the pieces they own and "?" for the rest, never which
// relics are missing.
import { relicImage, relicArtwork } from "../cosmetics/ui-art.js";

// Rows shown at first; the rest wait behind a "Show all" button.
const FIRST_ROWS = 6;

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );

// The pieces of one fusion that count: {owned: piece ids, needed: how many it takes}. entry is content.fusionMaterials[key].
// A set with required pieces (Unstable DNA: DNA Rewrite + Kindred Bond + 1 Surgery) counts its other pieces only up to the
// slots the required ones leave (Discord 2026-11-24: Kindred Bond + 2 Surgeries read "3 of 3" and never fused).
export function fusionProgress(entry, relics) {
  const required = entry.required || [],
    needed = entry.needed || entry.pieces.length,
    has = (piece) => relics.includes(piece);
  const others = entry.pieces
    .filter((piece) => !required.includes(piece) && has(piece))
    .slice(0, needed - required.length);
  return { owned: [...required.filter(has), ...others], needed };
}

// Every fusion the run owns a piece of and has not made: [{key, known, owned, missing, needed}], the closest one first.
// missing: ids of the pieces still to find, null when the player does not know them or can choose between several.
export function startedFusions(content, relics, found = []) {
  const rows = [];
  for (const [key, entry] of Object.entries(content.fusionMaterials || {})) {
    if (!entry?.pieces || relics.includes(key)) continue;
    const { owned, needed } = fusionProgress(entry, relics);
    if (!owned.length) continue;
    const known = found.includes(key),
      others = entry.pieces.filter((piece) => !owned.includes(piece));
    rows.push({
      key,
      known,
      owned,
      needed,
      missing: known && others.length === needed - owned.length ? others : null,
    });
  }
  const left = (row) => row.needed - row.owned.length;
  return rows.sort(
    (a, b) =>
      left(a) - left(b) ||
      b.owned.length - a.owned.length ||
      Number(b.known) - Number(a.known),
  );
}

// One fusion: the owned pieces (a tap shows that relic), its missing pieces, its name once known, and the count.
function fusionRow(content, { key, known, owned, missing, needed }, hidden) {
  const name = (id) => esc(content.artifacts[id]?.[0] || id),
    picture = (id) =>
      relicArtwork(
        relicImage(content.artifactInfo?.[id]?.art),
        'loading="lazy" decoding="async"',
      );
  const have = owned
    .map(
      (id) =>
        `<button type="button" data-relic-show="${esc(id)}" aria-label="${name(id)}" title="${name(id)}">${picture(id)}</button>`,
    )
    .join("");
  const need = missing
    ? missing
        .map(
          (id) =>
            `<span class="fusion-missing" title="${name(id)}">${picture(id)}</span>`,
        )
        .join("")
    : '<span class="fusion-missing" aria-hidden="true">?</span>'.repeat(
        needed - owned.length,
      );
  const result = known
    ? `<button type="button" class="fusion-result" data-do="fusion-info" data-relic="${esc(key)}">${name(key)}</button>`
    : "";
  return `<li${hidden ? " hidden" : ""}><span class="fusion-pieces">${have}${need}</span><span class="fusion-count">${result}<small>You own ${owned.length} of ${needed}</small></span></li>`;
}

// The list's markup, or '' when no fusion is started.
export function startedFusionsMarkup(content, relics, found) {
  const rows = startedFusions(content, relics, found);
  if (!rows.length) return "";
  return `<section class="started-fusions"><h4>Fusions you have started</h4><ul>${rows
    .map((row, i) => fusionRow(content, row, i >= FIRST_ROWS))
    .join(
      "",
    )}</ul>${rows.length > FIRST_ROWS ? `<button type="button" data-all-fusions>Show all ${rows.length}</button>` : ""}</section>`;
}
