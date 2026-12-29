// The user's Dec 28 decisions: faster group summons, fused relic pieces and the last opponent's relic card, Sky Scout.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GROUP_SHARE,
  summonShare,
} from "../../android/web/src/duel/summon-pace.js";
import { MobileDuel, L } from "../../android/web/src/engine/duel.js";
import { cardMatchesQuery } from "../../android/web/src/core/i18n.js";

const PUBLIC = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../android/web/public",
);
const json = (name) =>
  JSON.parse(fs.readFileSync(path.join(PUBLIC, name), "utf8"));

describe("several monsters from one effect", () => {
  const special = { kind: "summon", method: "special" };
  const flight = {
    kind: "move",
    from: { location: L.DECK },
    to: { location: L.MZONE },
  };
  it("shortens every summon but the last", () => {
    expect(summonShare(special, [special, special])).toBe(GROUP_SHARE);
    expect(summonShare(special, [flight, special])).toBe(GROUP_SHARE);
    expect(summonShare(flight, [special, flight, special])).toBe(GROUP_SHARE);
    expect(summonShare(special, [])).toBe(1);
    expect(summonShare(flight, [special])).toBe(1);
  });
  it("finds the four Tokens of Scapegoat in the duel's own cues", async () => {
    const BLUE_EYES = 89631139;
    const DECK_SIZE = 40;
    const LP = 8000;
    // Summons Scapegoat's Tokens the way its script does, in the first Standby Phase.
    const rule = `do local e=Effect.GlobalEffect() e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
      e:SetCode(EVENT_PHASE+PHASE_STANDBY) e:SetCountLimit(1) e:SetOperation(function()
        for i=1,4 do local token=Duel.CreateToken(0,73915051+i)
          Duel.SpecialSummonStep(token,0,0,0,false,false,POS_FACEUP_DEFENSE) end
        Duel.SpecialSummonComplete() end) Duel.RegisterEffect(e,0) end`;
    const content = json("content.json");
    const duel = await new MobileDuel([
      ...content.cards,
      ...content.tokenCards,
    ]).init([json("engine-data.json"), json("scripts.json")]);
    const deck = Array(DECK_SIZE).fill(BLUE_EYES);
    duel.start(deck, deck, LP, LP, 5, 5, [], [], rule);
    // Each Token asks for its zone, so the summons come one by one (engine.visuals is emptied as mobile.js does).
    const shares = [];
    const play = () => {
      const cues = duel.visuals.splice(0);
      for (const [index, cue] of cues.entries())
        if (cue.kind === "summon")
          shares.push(summonShare(cue, cues.slice(index + 1), duel.pending));
    };
    play();
    for (let i = 0; i < 20 && duel.pending && shares.length < 4; i++) {
      duel.respond(duel.auto());
      play();
    }
    expect(shares).toEqual([GROUP_SHARE, GROUP_SHARE, GROUP_SHARE, 1]);
  });
  it("keeps the pace of separate effects and other actions", () => {
    const chain = { kind: "chain" };
    expect(summonShare(special, [chain, special])).toBe(1);
    expect(summonShare({ kind: "attack" }, [special, special])).toBe(1);
    expect(summonShare({ kind: "summon", method: "normal" }, [special])).toBe(
      1,
    );
  });
});

describe("the page's size in a browser that reports unzoomed rects", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  // UI Scale 130% in a 2600x1300 window; the 100px probe measures 100, so the rects are in page pixels already.
  const windowIn = (supportsZoom) => {
    vi.stubGlobal("innerWidth", 2600);
    vi.stubGlobal("innerHeight", 1300);
    vi.stubGlobal("CSS", { supports: () => supportsZoom });
    vi.stubGlobal("document", {
      documentElement: { style: { zoom: "1.3" } },
      body: { append() {} },
      createElement: () => ({
        style: {},
        remove() {},
        getBoundingClientRect: () => ({ width: 100 }),
      }),
    });
    return import("../../android/web/src/ui/ui-zoom.js");
  };
  it("still divides the window by the zoom", async () => {
    const { pageWidth, pageHeight } = await windowIn(true);
    expect(pageWidth()).toBeCloseTo(2000);
    expect(pageHeight()).toBeCloseTo(1000);
  });
  it("leaves it alone where the browser has no zoom", async () => {
    const { pageHeight } = await windowIn(false);
    expect(pageHeight()).toBe(1300);
  });
});

describe("Sky Scout", () => {
  const scout = { id: 30532390, name: "Sky Scout", desc: "Eyes like a hawk." };
  it("is found by its former name", () => {
    expect(cardMatchesQuery(scout, "Harpie's Brother")).toBe(true);
    expect(cardMatchesQuery(scout, "harpies brother")).toBe(true);
    expect(cardMatchesQuery({ ...scout, id: 1 }, "brother")).toBe(false);
  });
});
