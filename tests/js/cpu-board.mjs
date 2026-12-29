// Hand-built boards for CPU policy tests: a MobileDuel with no core whose zones are plain lists, so a test puts cards
// where it wants and asks smartContext about one decision. Same setup as the review test files' own board() helpers.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MobileDuel, M, L } from "../../android/web/src/engine/duel.js";
import { smartContext } from "../../android/web/src/ai/smart_policy.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const meta = json("android/web/public/content.json"),
  data = json("android/web/public/engine-data.json");
const allCards = [...meta.cards, ...(meta.tokenCards || [])];
const MONSTER_ZONES = 5;
const SPELL_TRAP_ZONES = 6;
const POS_FACEUP_ATTACK = 1;
const POS_FACEDOWN = 10;
const DECK_FILLER = "Kuriboh";

export const id = (cardName) => {
  const c = allCards.find((x) => x.name === cardName);
  if (!c) throw Error("no card " + cardName);
  return c.id;
};

// The board for seat `seat` (the CPU). relics: [seat 0 keys, seat 1 keys]. Returns { e, put, me, foe, ctx(prompt) }.
export function board(
  seat,
  {
    turn = 5,
    phase = 4,
    lp = [8000, 8000],
    player = seat,
    relics = [[], []],
    decks = [12, 12],
  } = {},
) {
  const e = new MobileDuel(allCards);
  Object.assign(e, {
    data,
    lp: [...lp],
    turn,
    player,
    phase,
    events: [],
    visuals: [],
    peak: { turns: 0 },
    pendingSummons: [],
    activeChain: [],
    battleProtected: [false, false],
    tributeSets: new Set(),
    releasedForSet: [0, 0],
    cancelledAttacks: new Map(),
    piercingTurn: {},
    piercingCards: new Map(),
    feedbackStats: new Map(),
    misprintedHands: [new Set(), new Set()],
    misprintedHandStats: [new Map(), new Map()],
    attackLocks: new Map(),
    attacksThisTurn: new Map(),
    aiModifiers: { activeRelics: relics, statRelics: [[], []], firstPlayer: 0 },
  });
  const zones = [{}, {}];
  e.query = (s, l) => {
    const z = zones[s][l] || [];
    return l === L.MZONE || l === L.SZONE
      ? Array.from(
          { length: l === L.MZONE ? MONSTER_ZONES : SPELL_TRAP_ZONES },
          (_, i) => z.find((c) => c.sequence === i) || null,
        )
      : z;
  };
  const put = (cardName, side, loc, { position, sequence, ...more } = {}) => {
    const list = zones[side][loc] || (zones[side][loc] = []);
    const code = id(cardName),
      d = data[code] || {};
    const c = {
      code,
      controller: side,
      owner: side,
      location: loc,
      sequence: sequence ?? list.length,
      position:
        position ??
        (loc === L.MZONE
          ? POS_FACEUP_ATTACK
          : loc === L.SZONE
            ? POS_FACEDOWN
            : 0),
      attack: d.attack,
      defense: d.defense,
      level: d.level,
      attribute: d.attribute,
      race: d.race,
      status: 0,
      ...more,
    };
    list.push(c);
    return c;
  };
  for (const s of [0, 1])
    for (let i = 0; i < decks[s]; i++) put(DECK_FILLER, s, L.DECK);
  return {
    e,
    put,
    me: seat,
    foe: 1 - seat,
    ctx: (prompt) => smartContext(e, seat, L, prompt),
  };
}

// An idle command prompt for `seat`, with the lists `more` gives.
export const idle = (seat, more = {}) => ({
  type: M.SELECT_IDLECMD,
  player: seat,
  summons: [],
  monster_sets: [],
  activates: [],
  spell_sets: [],
  special_summons: [],
  pos_changes: [],
  to_bp: true,
  to_ep: true,
  ...more,
});

// A chain prompt for `seat` offering `cards`.
export const chainPrompt = (seat, cards) => ({
  type: M.SELECT_CHAIN,
  player: seat,
  selects: cards,
});

// A live chain link of card `c`, activated by `player`.
export const link = (c, player, targets = []) => ({
  code: c.code,
  player,
  location: c.location,
  sequence: c.sequence,
  targets,
});

// [seat 0 value, seat 1 value] with `mine` on the CPU's seat.
export const side = (seat, mine, theirs) =>
  seat ? [theirs, mine] : [mine, theirs];
