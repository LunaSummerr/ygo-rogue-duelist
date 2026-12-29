// The 10,000-card audit of the card randomizer (Dec 26): blocks that did not do what their card says, in the duel engine.
//  - ms_judge on a card also treated as a named one stopped with a Lua error, so the monster had no effect at all;
//  - "FLIP: You can target 2 Fusion Material monsters ..." could be activated with nothing to target;
//  - "inflict 500 damage to your opponent for each ..., then gain 400 LP for each ..." damaged its own player;
//  - "During the End Phase: You can destroy 1 face-up monster your opponent controls ..." activated with none there;
//  - a Token whose card inflicts damage when it is destroyed by battle (checked, was right).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  B,
  I,
  L,
  M,
  MobileDuel,
  R,
} from "../../android/web/src/engine/duel.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const read = (p) =>
  fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, "");
const json = (p) => JSON.parse(read(p));

const CARD = 191999301;
const STONE = 13039848; // Giant Soldier of Stone 1300/2000
const HARPIE = 76812113; // Harpie Lady, the named card ("also treated as")
const SNAKE_TOKEN = 86801872;
const TYPE = { spell: 2, effectMonster: 0x21, flipMonster: 0x200021 };
const DECK = Array(20).fill(STONE);
const MAX_PROMPTS = 200;
const FACEDOWN_DEFENSE = 8;

/** A duel with one randomized card. extra: Lua run in its initial_effect before the blocks are built. */
async function duelWith(type, rand, extra = "") {
  const meta = json("android/web/public/content.json");
  const scripts = {
    ...json("android/web/public/scripts.json"),
    "randomizer.lua": read("assets/data/randomizer/randomizer.lua"),
  };
  const duel = await new MobileDuel([...meta.cards, ...meta.tokenCards]).init([
    json("android/web/public/engine-data.json"),
    scripts,
  ]);
  const monster = type !== TYPE.spell;
  duel.cards.set(CARD, {
    id: CARD,
    name: "Audited",
    desc: "",
    type: monster ? "Effect Monster" : "Spell Card",
  });
  duel.data = {
    ...duel.data,
    [CARD]: {
      code: CARD,
      alias: 0,
      setcodes: [],
      type,
      level: monster ? 4 : 0,
      attribute: monster ? 1 : 0,
      race: monster ? "1" : "0",
      attack: 1000,
      defense: 1000,
      lscale: 0,
      rscale: 0,
      link_marker: 0,
    },
  };
  duel.scripts[`c${CARD}.lua`] =
    `if not Randomizer then Duel.LoadScript("randomizer.lua") end\nlocal s,id=GetID()\ns.rand=${rand}\n` +
    `function s.initial_effect(c) ${extra} Randomizer.Build(c,s,id) end`;
  return duel;
}

/** Lua run once, when the first Main Phase starts. */
const atMainPhase = (body) => `
local done=false
local e=Effect.GlobalEffect()
e:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS)
e:SetCode(EVENT_PHASE_START+PHASE_MAIN1)
e:SetOperation(function()
 if done then return end done=true
 local card=Duel.GetFirstMatchingCard(Card.IsCode,0,LOCATION_DECK|LOCATION_HAND,0,nil,${CARD})
 ${body}
end)
Duel.RegisterEffect(e,0)`;

/** Lua: player `p` Special Summons a monster from their Deck during the first End Phase. */
const summonAtEndPhase = (p) => `
local s=Effect.GlobalEffect()
s:SetType(EFFECT_TYPE_FIELD|EFFECT_TYPE_CONTINUOUS)
s:SetCode(EVENT_PHASE+PHASE_END)
s:SetCountLimit(1)
s:SetOperation(function(e)
 local stone=Duel.GetFirstMatchingCard(Card.IsCode,${p},LOCATION_DECK,0,nil,${STONE})
 Duel.SpecialSummon(stone,0,${p},${p},false,false,POS_FACEUP_ATTACK) e:Reset()
end)
Duel.RegisterEffect(s,0)`;

/** Plays until answer() returns "stop"; what it leaves undefined is answered by the game's CPU. Returns the messages. */
function play(duel, setup, answer) {
  const messages = [];
  const before = duel.onMessage;
  duel.onMessage = (m) => {
    messages.push(m);
    return before?.call(duel, m);
  };
  duel.start(
    [CARD, ...DECK],
    [...DECK, STONE],
    8000,
    8000,
    5,
    12345,
    [],
    [],
    setup,
    5,
  );
  for (let i = 0; i < MAX_PROMPTS && duel.pending && !duel.finished; i++) {
    const reply = answer(duel.pending);
    if (reply === "stop") break;
    duel.respond(
      reply ||
        (duel.pending.type === M.SELECT_CHAIN && !duel.pending.forced
          ? { type: R.SELECT_CHAIN, index: null }
          : duel.auto()),
    );
  }
  return messages;
}

const activated = (messages) =>
  messages.some((m) => m.type === M.CHAINING && m.code === CARD);

describe("randomized card audit of Dec 26", () => {
  it("ms_judge works on a card that is also treated as a named card", async () => {
    const named =
      "local n=Effect.CreateEffect(c) n:SetType(EFFECT_TYPE_SINGLE) n:SetProperty(EFFECT_FLAG_CANNOT_DISABLE|EFFECT_FLAG_UNCOPYABLE) " +
      `n:SetCode(EFFECT_ADD_CODE) n:SetValue(${HARPIE}) c:RegisterEffect(n)`;
    const duel = await duelWith(
      TYPE.effectMonster,
      `{slot="m_main",frame="effect",conds={},costs={},acts={{k="ms_judge"}},limits={},others={}}`,
      named,
    );
    play(
      duel,
      atMainPhase(
        "Duel.MoveToField(card,0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)",
      ),
      (m) => (m.type === M.SELECT_IDLECMD ? "stop" : null),
    );
    expect(duel.errors || []).toEqual([]);
    expect(duel.query(0, L.MZONE).some((c) => c?.code === CARD)).toBe(true);
  });

  for (const materials of [0, 2])
    it(`"You can target 2 Fusion Material monsters" with ${materials} in the GY`, async () => {
      const duel = await duelWith(
        TYPE.flipMonster,
        `{slot="m_main",frame="effect",conds={{k="flip"}},costs={},acts={{k="supply_fusion_materials"}},limits={},others={}}`,
      );
      const setup = atMainPhase(`
 for i=1,${materials} do
  Duel.SendtoGrave(Duel.GetFirstMatchingCard(Card.IsCode,0,LOCATION_DECK,0,nil,${STONE}),REASON_MATERIAL|REASON_FUSION)
 end
 Duel.MoveToField(card,0,0,LOCATION_MZONE,POS_FACEDOWN_DEFENSE,true)
 card:SetStatus(STATUS_FORM_CHANGED,false)`);
      let flipped = false;
      const messages = play(duel, setup, (m) => {
        if (m.type === M.SELECT_EFFECTYN)
          return { type: R.SELECT_EFFECTYN, yes: true };
        if (m.player !== 0) return null;
        if (m.type === M.SELECT_CHAIN && m.selects.length)
          return { type: R.SELECT_CHAIN, index: 0 };
        if (m.type !== M.SELECT_IDLECMD) return null;
        if (flipped) return "stop";
        const index = m.pos_changes.findIndex((c) => c.code === CARD);
        if (index < 0) return duel.turn > 3 ? "stop" : null;
        flipped = true;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_POS_CHANGE, index };
      });
      expect(duel.errors || []).toEqual([]);
      expect(flipped).toBe(true);
      expect(activated(messages)).toBe(materials === 2);
    });

  // Flag 09affeb2 (Dec 27): "in face-down Defense Position" asked for a face-up position.
  it("Special Summons from the Deck in face-down Defense Position", async () => {
    const duel = await duelWith(
      TYPE.effectMonster,
      `{slot="m_main",frame="effect",conds={},costs={},acts={{k="ss_filtered",kind="monster",zone="deck",level_max=4,position="facedown"}},limits={{k="opt"}},others={}}`,
    );
    let used = false;
    play(
      duel,
      atMainPhase(
        "Duel.MoveToField(card,0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)",
      ),
      (m) => {
        if (m.player !== 0 || m.type !== M.SELECT_IDLECMD) return null;
        const index = m.activates.findIndex((c) => c.code === CARD);
        if (used || index < 0) return "stop";
        used = true;
        return { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index };
      },
    );
    expect(duel.errors || []).toEqual([]);
    const summoned = duel
      .query(0, L.MZONE)
      .find((c) => c?.code && c.code !== CARD);
    expect(summoned?.position).toBe(FACEDOWN_DEFENSE);
  });

  // Skullyz (Discord, Dec 27): "when your opponent Special Summons" answered its own player's Summons.
  it.each([
    [0, false],
    [1, true],
  ])("an opponent-Summons trigger when player %s Summons", async (p, fires) => {
    const duel = await duelWith(
      TYPE.effectMonster,
      `{slot="m_main",frame="effect",conds={{k="summon_event",kind="monster",side="opp",methods={"normal","flip","special"}}},costs={},acts={{k="draw",n=1}},limits={{k="opt"}},others={}}`,
    );
    const messages = play(
      duel,
      atMainPhase(
        "Duel.MoveToField(card,0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true)",
      ) + summonAtEndPhase(p),
      (m) => {
        if (m.type === M.SELECT_EFFECTYN)
          return { type: R.SELECT_EFFECTYN, yes: true };
        if (m.type === M.SELECT_CHAIN && m.selects.length)
          return { type: R.SELECT_CHAIN, index: 0 };
        return duel.turn > 1 ? "stop" : null;
      },
    );
    expect(duel.errors || []).toEqual([]);
    expect(activated(messages)).toBe(fires);
  });

  it.each([
    ["no monster to destroy", 0, false],
    ["a monster to destroy", 1, true],
  ])("destroy_opp_faceup_burn_atk with %s", async (_name, count, expected) => {
    const duel = await duelWith(
      TYPE.effectMonster,
      `{slot="m_main",frame="effect",conds={},costs={},acts={{k="destroy_opp_faceup_burn_atk"}},limits={{k="opt"}},others={}}`,
    );
    const stone = `Duel.MoveToField(Duel.GetFirstMatchingCard(Card.IsCode,1,LOCATION_DECK,0,nil,${STONE}),1,1,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`;
    let offered = false;
    play(
      duel,
      atMainPhase(
        `Duel.MoveToField(card,0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true) ${count ? stone : ""}`,
      ),
      (m) => {
        if (m.type !== M.SELECT_IDLECMD) return null;
        offered = m.activates.some((c) => c.code === CARD);
        return "stop";
      },
    );
    expect(duel.errors || []).toEqual([]);
    expect(offered).toBe(expected);
  });

  it("damage and LP gained by one effect each go to their own player", async () => {
    const perFaceUp = (k, n) =>
      `{k="${k}",n=${n},side="both",zone="mzone",kind="monster",faceup=true}`;
    const duel = await duelWith(
      TYPE.spell,
      `{slot="s_normal",frame="",conds={},costs={},acts={${perFaceUp("damage_per_sel", 500)},${perFaceUp("recover_per_sel", 400)}},limits={},others={}}`,
    );
    const setup = atMainPhase(`
 Duel.SendtoHand(card,nil,REASON_RULE)
 Duel.MoveToField(Duel.GetFirstMatchingCard(Card.IsCode,1,LOCATION_DECK,0,nil,${STONE}),1,1,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`);
    const messages = play(duel, setup, (m) => {
      if (m.type !== M.SELECT_IDLECMD) return null;
      const index = m.activates.findIndex((c) => c.code === CARD);
      return index >= 0
        ? { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index }
        : "stop";
    });
    expect(duel.errors || []).toEqual([]);
    const changes = messages
      .filter((m) => m.type === M.DAMAGE || m.type === M.RECOVER)
      .map((m) => [m.type, m.player, m.amount]);
    expect(changes).toEqual([
      [M.DAMAGE, 1, 500],
      [M.RECOVER, 0, 400],
    ]);
  });

  it("a Token destroyed by battle inflicts its damage to the opponent", async () => {
    const duel = await duelWith(
      TYPE.spell,
      `{slot="s_normal",frame="",conds={},costs={},acts={{k="token_ss",tcode=${SNAKE_TOKEN},race=RACE_REPTILE,attr=ATTRIBUTE_EARTH,level=3,n=1200,def_n=1200,position="attack"},{k="token_battle_destroyed_burn",n=500}},limits={},others={}}`,
    );
    const setup = atMainPhase(`
 Duel.SendtoHand(card,nil,REASON_RULE)
 Duel.MoveToField(Duel.GetFirstMatchingCard(Card.IsCode,1,LOCATION_DECK,0,nil,${STONE}),1,1,LOCATION_MZONE,POS_FACEUP_ATTACK,true)`);
    const messages = play(duel, setup, (m) => {
      if (duel.turn > 2) return "stop";
      if (m.player === 0 && m.type === M.SELECT_IDLECMD) {
        const index = m.activates.findIndex((c) => c.code === CARD);
        return index >= 0
          ? { type: R.SELECT_IDLECMD, action: I.SELECT_ACTIVATE, index }
          : { type: R.SELECT_IDLECMD, action: I.TO_EP, index: null };
      }
      if (m.player === 1 && m.type === M.SELECT_IDLECMD)
        return m.to_bp
          ? { type: R.SELECT_IDLECMD, action: I.TO_BP, index: null }
          : "stop"; // Main Phase 2: the battle is over
      if (m.player === 1 && m.type === M.SELECT_BATTLECMD && m.attacks.length)
        return { type: R.SELECT_BATTLECMD, action: B.SELECT_BATTLE, index: 0 };
      return null;
    });
    expect(duel.errors || []).toEqual([]);
    expect(
      messages.some(
        (m) => m.type === M.DAMAGE && m.player === 1 && m.amount === 500,
      ),
    ).toBe(true);
  });
});
