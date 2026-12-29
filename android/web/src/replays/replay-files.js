// Replay files players send each other (user, 2026-12-28): Collection > Replays exports a kept duel as a ".ygoreplay" file
// and opens the ones others made. A file is the gzip JSON record of replays.js plus who played; the plain .json files of
// the apps' Replays folder open too. Used by mobile.js.
import { packReplay, parse, randomIdRange } from "./replays.js";
export const REPLAY_EXTENSION = ".ygoreplay";
const NOT_A_REPLAY = "This file is not a replay from this game.";
// Largest file read, and largest JSON it may unpack to (a full late-loop duel is about 100 kB packed, 1 MB unpacked).
const MAX_FILE_BYTES = 5 * 1048576;
const MAX_JSON_BYTES = 40 * 1048576;
// Where engine.start's recorded arguments hold decks (main and Extra of both sides), the duel script and the Tag teams.
const DECK_ARGS = [0, 1, 6, 7],
  SCRIPT_ARG = 8,
  TEAMS_ARG = 10;
// Freed once the download has had time to start (ms).
const URL_LIFETIME = 30000;
const MAX_NAME_CHARS = 90;

// A duelist by the id and English name a file carries: ids can differ between versions and mods, so the name decides.
export function findDuelist(characters, id, name) {
  if (characters[id]?.name === name) return Number(id);
  const found = Object.entries(characters).find(([, c]) => c?.name === name);
  return found ? Number(found[0]) : null;
}
// The duelists of a kept duel as [[ids of your side], [ids of the other side]]; null when it does not say (Tag and Draft
// duels recorded before 2026-12-28).
export const replayTeams = (meta) =>
  meta?.teams ||
  (Number.isInteger(meta?.character)
    ? [[meta.character], [meta.opponent]]
    : null);
// The bytes of a replay file for `record`. The run it belonged to stays out of it.
export function packReplayFile(record, { teams, characters, modded }) {
  const { meta, ...body } = record;
  return packReplay({
    ...body,
    ...(teams
      ? {
          duelists: teams.map((side) =>
            side.map((id) => ({ id, name: characters[id]?.name || "" })),
          ),
        }
      : {}),
    ...(modded ? { modded: true } : {}),
  });
}
// "Yami Yugi vs Seto Kaiba 2026-12-28.ygoreplay", without characters a file name cannot have.
export function replayFileName(names, at) {
  const day = new Date(at).toISOString().slice(0, 10),
    title = (names ? names.join(" vs ") : "Replay")
      .replace(/[^a-zA-Z0-9 _-]/g, "")
      .slice(0, MAX_NAME_CHARS)
      .trim();
  return `${title || "Replay"} ${day}${REPLAY_EXTENSION}`;
}

// Unpacks gzip bytes, stopping past MAX_JSON_BYTES (a small file can unpack to gigabytes).
async function gunzip(bytes) {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return new Blob(parts).text();
    size += value.length;
    if (size > MAX_JSON_BYTES) {
      await reader.cancel();
      throw Error(NOT_A_REPLAY);
    }
    parts.push(value);
  }
}
const isDeck = (list) =>
  Array.isArray(list) && list.every((code) => Number.isSafeInteger(code));
const isTeam = (side) =>
  Array.isArray(side) &&
  side.every((deck) => isDeck(deck?.main) && isDeck(deck?.extra || []));
// Text from a file ends up in the page's HTML (card names and effects), so it may not hold tags.
const withoutTags = (value) =>
  typeof value === "string"
    ? value.replace(/[<>]/g, "")
    : Array.isArray(value)
      ? value.map(withoutTags)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value).map(([key, field]) => [
              key,
              withoutTags(field),
            ]),
          )
        : value;
// One randomized card of the duel, checked: its number, the card its picture comes from, and text without tags.
function cleanRandomCard({ card, data, script } = {}) {
  const donor = card?.randomized?.art_from;
  if (
    !randomIdRange(card?.id) ||
    (donor !== undefined && donor !== null && !Number.isSafeInteger(donor)) ||
    !data ||
    typeof script !== "string"
  )
    throw Error(NOT_A_REPLAY);
  return { card: withoutTags(card), data, script };
}
// Checks a record read from a file and returns only the parts playback uses.
function cleanRecord(raw) {
  const start = raw?.start;
  if (
    raw?.format !== "ygo-replay" ||
    raw.version !== 1 ||
    !Array.isArray(start) ||
    !Array.isArray(raw.responses) ||
    !DECK_ARGS.every((index) => isDeck(start[index])) ||
    typeof start[SCRIPT_ARG] !== "string" ||
    (start[TEAMS_ARG] && !start[TEAMS_ARG].every?.(isTeam))
  )
    throw Error(NOT_A_REPLAY);
  return {
    format: raw.format,
    version: raw.version,
    build: String(raw.build || "").replace(/[^\w.-]/g, ""),
    at: Number(raw.at) || 0,
    players: raw.players === "pvp" ? "pvp" : "pve",
    start,
    responses: raw.responses,
    ended: !!raw.ended,
    modded: !!raw.modded,
    ...(Array.isArray(raw.randomCards)
      ? { randomCards: raw.randomCards.map(cleanRandomCard) }
      : {}),
  };
}
// Reads a replay file (a Blob). Returns { record, teams }; teams is null when the file does not name its duelists, and an
// unknown duelist in it is null. Throws an Error with a text for the player when it is no replay.
export async function readReplayFile(file, characters) {
  if (!file.size || file.size > MAX_FILE_BYTES) throw Error(NOT_A_REPLAY);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let raw, record;
  try {
    const packed = bytes[0] === 0x1f && bytes[1] === 0x8b; // gzip's first two bytes
    raw = parse(packed ? await gunzip(bytes) : new TextDecoder().decode(bytes));
    record = cleanRecord(raw);
  } catch {
    throw Error(NOT_A_REPLAY);
  }
  const named = raw.duelists,
    kept = replayTeams(raw.meta);
  const teams =
    Array.isArray(named) && named.length === 2 && named.every(Array.isArray)
      ? named.map((side) =>
          side.map((who) => findDuelist(characters, who?.id, who?.name)),
        )
      : kept &&
        kept.map((side) => side.map((id) => (characters[id] ? id : null)));
  return { record, teams };
}

// Hands the file to the player: the Android app and touch browsers open their share window, others download it.
// Returns the text to show.
export async function shareReplayFile(bytes, name) {
  const blob = new Blob([bytes], { type: "application/octet-stream" }),
    native = globalThis.ShadowNative;
  if (native?.shareReplay) {
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    if (!native.shareReplay(name, btoa(text)))
      throw Error("Could not share the replay. Try again.");
    return "";
  }
  if (globalThis.matchMedia?.("(pointer:coarse)").matches) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] }))
      try {
        await navigator.share({ files: [file] });
        return "Shared.";
      } catch (error) {
        if (error?.name === "AbortError") return "Share cancelled.";
      }
  }
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), URL_LIFETIME);
  return "Replay download started.";
}
