// Anime style cards (Cosmetics › Card Style, user 2026-12-25). While the setting is on, every card picture the game
// shows through mobile.js's image(id) (duels, hand, deck editor, packs, shop) becomes its anime-style picture, drawn
// once by anime-card-art.js and kept in Cache Storage, so a device draws each card once. Until a picture is ready the
// standard one shows and is swapped on screen when it lands. "Standard cards" (the default) does nothing here.
// Cost: one card at a time in idle time, like localized-cards.js; a phone takes ~20-40 ms per card.
// Imported by mobile.js: setupAnimeCards, animeImage, isAnimePicture, warmAnimeCards, refreshAnimeCards,
// animeCardPreview.
import {
  animeFrameKind,
  drawAnimeCard,
  frameFile,
  tokenFrame,
} from "./anime-card-art.js";
import { releasePicture } from "../cards/released-pictures.js";

// The look is on while <html> has this class (display-options.js sets it from the saved setting).
const ON_CLASS = "anime-cards";
// The two Card Style previews in Cosmetics (mobile.js cardStyleSetting) keep their own pictures.
const PREVIEW_ATTRIBUTE = "data-card-style-preview";
const isOn = () => document.documentElement.classList.contains(ON_CLASS);
// Raise when the drawing changes, so cached pictures are drawn again (8: MOMMOS's stars and Attributes).
const RENDER = 8;
const QUALITY = 0.85; // JPEG quality of the drawn pictures
const CACHE_NAME = "ygo-anime-cards";
const MAX_CACHED = 900; // pictures kept (~25 MB at most)
const MAX_URLS = 300; // blob URLs held in memory
const TRIM_EVERY_PUTS = 50; // the cache is trimmed after this many new pictures
const URGENT_WAIT_MS = 1200; // a card a screen shows waits at most this long for idle time
const IDLE_FALLBACK_MS = 60; // the wait where requestIdleCallback is missing
const MAX_TRIES = 3; // a picture that could not be drawn (a file that did not load) is tried this often
const FONT_SPEC = '20px "YGO Matrix SC"';
const FNV_OFFSET_BASIS = 0x811c9dc5; // FNV-1a 32-bit start value
const FNV_PRIME = 0x01000193; // FNV-1a 32-bit prime

let cardOf = () => null,
  sourceOf = (id) => `assets/cards/${id}.jpg`,
  standardOf = sourceOf,
  cache = null,
  puts = 0,
  running = false,
  scheduled = false;
const drawn = new Map(), // id -> {url, card, facts, picture}, see publish() (insertion order = age)
  failed = new Map(), // id -> {card, tries}: the card record that could not be drawn, and how often
  asked = new Set(), // wanted by a screen, being looked up in the cache
  urgent = new Set(), // wanted by a screen now and not in the cache: to be drawn
  later = new Set(), // the run's deck, drawn in spare time
  frames = new Map(); // frame kind, or MARKERS -> Promise of its loaded image
const MARKERS = "markers"; // the strip of Attributes and the Level star, loaded like a frame

// mobile.js passes {card, source, standard}: the card record by id, the picture to take the art from (the scan, or a
// mod's) and the picture shown without this look (the translated one in another language).
export function setupAnimeCards({ card, source, standard }) {
  cardOf = card;
  sourceOf = source;
  standardOf = standard;
}

// The card's anime picture, or undefined (the caller shows the standard one); schedules it when it is missing.
export function animeImage(id) {
  if (!isOn()) return undefined;
  if (isDrawn(id)) return drawn.get(id).url;
  if (eligible(id) && !urgent.has(id) && !asked.has(id)) request(id);
  return undefined;
}

// True for the URL of a picture this module drew (legendary-summon.js crops those differently).
export const isAnimePicture = (url) =>
  [...drawn.values()].some((entry) => entry.url === url);

// A picture from an earlier session shows as soon as it is read, without waiting for idle time; only a missing one joins
// the drawing queue (Discord, 2026-12-27: the standard card flashed first on every screen).
async function request(id) {
  later.delete(id);
  asked.add(id);
  const found = await showCached(id).catch(() => false);
  asked.delete(id);
  if (found || !isOn()) return;
  urgent.add(id);
  schedule();
}

// The run's cards, drawn in spare time so the deck editor and the duel find them ready.
export function warmAnimeCards(ids) {
  if (!isOn() || !ids) return;
  for (const raw of ids) {
    const id = Number(raw);
    if (eligible(id) && !isDrawn(id) && !urgent.has(id)) later.add(id);
  }
  if (later.size) schedule();
}

// After the setting changes: pictures already on screen switch to the chosen style (drawn ones only; the rest change
// as screens redraw).
export function refreshAnimeCards() {
  if (isOn()) {
    for (const [id, { url }] of drawn) swapOnScreen(id, url);
    return;
  }
  const idOf = new Map();
  for (const [id, { url }] of drawn) idOf.set(url, id);
  for (const img of document.images) {
    const id = idOf.get(img.getAttribute("src"));
    if (id !== undefined && !img.hasAttribute(PREVIEW_ATTRIBUTE))
      img.src = standardOf(id);
  }
}

// A card's anime picture for the Cosmetics preview, drawn now whether or not the setting is on.
export async function animeCardPreview(id) {
  await make(id);
  return drawn.get(id)?.url;
}

const eligible = (id) => id > 0 && !!cardOf(id) && failedTries(id) < MAX_TRIES;
const failedTries = (id) => {
  const entry = failed.get(id);
  return entry?.card === cardOf(id) ? entry.tries : 0;
};

// Is this card's picture ready? Randomized cards reuse the ids of an earlier run or Draft, so an id alone would show the
// old card's picture (a Field Spell as a monster, a Level 6 with three stars; Discord, 2026-12-27).
function isDrawn(id) {
  const entry = drawn.get(id);
  if (!entry) return false;
  const card = cardOf(id);
  if (entry.card === card) return true;
  if (!card || entry.facts !== signature(id, card)) return false;
  entry.card = card; // the same card in a new record: the next check is the quick one
  return true;
}

const idle = globalThis.requestIdleCallback
  ? (callback, timeout) =>
      requestIdleCallback(callback, timeout ? { timeout } : undefined)
  : (callback) => setTimeout(callback, IDLE_FALLBACK_MS);
// Starts the draw loop: cards a screen shows within URGENT_WAIT_MS, the deck's warm-up in true idle time.
function schedule() {
  if (scheduled || running) return;
  scheduled = true;
  idle(step, urgent.size ? URGENT_WAIT_MS : 0);
}
// Draws the next card a screen wants, else the next of the run's deck.
async function step() {
  scheduled = false;
  const from = urgent.size ? urgent : later,
    id = from.values().next().value;
  if (id === undefined || !isOn()) return;
  from.delete(id);
  running = true;
  try {
    await make(id);
  } catch (error) {
    failed.set(id, { card: cardOf(id), tries: failedTries(id) + 1 });
    console.warn("Anime card picture", id, error?.message || error);
  } finally {
    running = false;
    if (urgent.size || later.size) schedule();
  }
}

// Loads an image and resolves with it once decoded.
const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error("Could not load " + src));
    image.src = src;
  });
const frameImage = (kind) => {
  if (!frames.has(kind))
    frames.set(
      kind,
      loadImage(`assets/anime-card-frames/${frameFile(kind)}.webp`).then(
        (image) => (kind === "token" ? tokenFrame(image) : image),
      ),
    );
  return frames.get(kind);
};
// A frame that did not load is asked for again with the next card, or every card of its kind would stay undrawn.
const frameOrRetry = (kind) =>
  frameImage(kind).catch((error) => {
    frames.delete(kind);
    throw error;
  });
// FNV-1a over what the picture shows, so a changed card or art gets a new cache entry instead of the old picture.
function hash(text) {
  let hashValue = FNV_OFFSET_BASIS;
  for (let i = 0; i < text.length; i++) {
    hashValue ^= text.charCodeAt(i);
    hashValue = Math.imul(hashValue, FNV_PRIME);
  }
  return (hashValue >>> 0).toString(36);
}
// Where a card's art comes from. A randomized card's own picture is drawn later and has the rainbow in it already, so its
// art is taken from the card that lends it.
const artSource = (id, card) =>
  card.randomized
    ? `assets/cards/${card.randomized.art_from}.jpg`
    : sourceOf(id);
// What the picture depends on: its art and the card's printed facts.
function signature(id, card) {
  const data = card.data || {};
  return [
    RENDER,
    artSource(id, card),
    card.randomized ? "random" : "",
    data.type,
    data.level ?? card.level,
    data.attribute,
    data.attack ?? card.atk,
    data.defense ?? card.defense,
  ].join("|");
}
const cacheKey = (id, facts) => `anime-card/${id}-${hash(facts)}.jpg`;
// Cache Storage, opened once; null where the browser has none.
const openCache = () =>
  (cache ??= globalThis.caches
    ? caches.open(CACHE_NAME).catch(() => null)
    : Promise.resolve(null));
// Mod pictures are blob: URLs that change every session; they are drawn again instead of cached.
const storeFor = async (source) =>
  source.startsWith("blob:") ? null : openCache();

// Shows the card's picture from Cache Storage; false when it is not there.
async function showCached(id) {
  const card = cardOf(id);
  if (!card) return false;
  const facts = signature(id, card),
    store = await storeFor(artSource(id, card)),
    response = await store?.match(cacheKey(id, facts));
  if (!response) return false;
  await publish(id, card, facts, await response.blob());
  return true;
}
// Produces one card's picture: from Cache Storage when present, else drawn and saved, then swapped on screen.
async function make(id) {
  if (isDrawn(id) || (await showCached(id).catch(() => false))) return;
  const card = cardOf(id);
  if (!card) throw Error("no card");
  const facts = signature(id, card),
    source = artSource(id, card),
    blob = await drawBlob(card, source),
    store = await storeFor(source);
  if (store) await save(store, cacheKey(id, facts), blob);
  await publish(id, card, facts, blob);
}
// Makes a picture the card's own and shows it. `picture` stays referenced: the browser then has the image at hand, and a
// screen that shows it has no empty frame first.
async function publish(id, card, facts, blob) {
  if (isDrawn(id)) return;
  const url = URL.createObjectURL(blob),
    picture = await loadImage(url);
  drawn.delete(id); // a reused id's old picture: the new one counts as the newest
  drawn.set(id, { url, card, facts, picture });
  forget(id);
  if (isOn()) swapOnScreen(id, url);
}
// Draws the picture and encodes it as a JPEG blob.
async function drawBlob(card, source) {
  const [scan, frame, markers] = await Promise.all([
    loadImage(source),
    frameOrRetry(animeFrameKind(card)),
    frameOrRetry(MARKERS),
    document.fonts?.load(FONT_SPEC).catch(() => {}),
  ]);
  const canvas = drawAnimeCard(document.createElement("canvas"), {
    card,
    scan,
    frame,
    markers,
  });
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (encoded) => (encoded ? resolve(encoded) : reject(Error("encode"))),
      "image/jpeg",
      QUALITY,
    ),
  );
  canvas.width = canvas.height = 0;
  return blob;
}
// Stores a picture, trimming the oldest every TRIM_EVERY_PUTS new ones.
async function save(store, key, blob) {
  await store
    .put(key, new Response(blob, { headers: { "Content-Type": "image/jpeg" } }))
    .catch(() => {});
  if (++puts % TRIM_EVERY_PUTS) return;
  const keys = await store.keys().catch(() => []);
  for (const request of keys.slice(0, Math.max(0, keys.length - MAX_CACHED)))
    await store.delete(request).catch(() => {});
}
// Pictures already on screen change over now: the card's own picture and the standard one. A randomized card without its
// own picture yet shows its art donor's scan, which may also be the real card on this screen; that one is left alone.
function swapOnScreen(id, url) {
  const source = sourceOf(id);
  if (cardOf(id)?.randomized && !source.startsWith("blob:")) return;
  const standard = standardOf(id);
  for (const img of document.images) {
    const src = img.getAttribute("src");
    if (
      (src === source || src === standard) &&
      !img.hasAttribute(PREVIEW_ATTRIBUTE)
    )
      img.src = url;
  }
}
// Blob URLs beyond MAX_URLS are released unless a picture on screen still uses them (the cache keeps the bytes).
function forget(keep) {
  if (drawn.size <= MAX_URLS) return;
  const shown = new Set();
  for (const img of document.images) shown.add(img.getAttribute("src"));
  for (const [id, { url }] of drawn) {
    if (drawn.size <= MAX_URLS) break;
    if (id === keep || shown.has(url)) continue;
    drawn.delete(id);
    releasePicture(url, () => animeImage(id) || standardOf(id));
  }
}
