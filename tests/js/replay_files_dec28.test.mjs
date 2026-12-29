// Collection > Replays (user, 2026-12-28): the files players send each other (replay-files.js) and the list (replay-list.js).
import { expect, it } from "vitest";
import { replayTiles } from "../../android/web/src/collection/replay-list.js";
import {
  packReplayFile,
  readReplayFile,
  replayFileName,
  replayTeams,
} from "../../android/web/src/replays/replay-files.js";
import { packReplay } from "../../android/web/src/replays/replays.js";

const characters = {
  0: { name: "Yami Yugi", sprite: "yugi.png" },
  1: { name: "Seto Kaiba", sprite: "kaiba.png" },
};
const start = [[1, 2], [3], 8000, 8000, 5, 7, [], [], "-- script", 5, null, 2];
const record = {
  format: "ygo-replay",
  version: 1,
  build: "0.2.70",
  at: 1766900000000,
  players: "pve",
  start,
  responses: [{ type: 1, card: 12n }],
  ended: true,
  meta: { started_at: 5, character: 0, opponent: 1 },
};
const packed = (changes) => packReplay({ ...record, ...changes });
const read = (bytes) => readReplayFile(new Blob([bytes]), characters);
const esc = (text) => String(text).replace(/</g, "&lt;");

it("a shared duel opens with its moves and duelists, without the sender's run", async () => {
  const bytes = await packReplayFile(record, {
    teams: replayTeams(record.meta),
    characters,
  });
  const opened = await read(bytes);
  expect(opened.teams).toEqual([[0], [1]]);
  expect(opened.record.start).toEqual(start);
  expect(opened.record.responses).toEqual(record.responses);
  expect(opened.record.meta).toBeUndefined();
});
it("finds a duelist by name when the other version numbers them differently", async () => {
  const bytes = await packReplayFile(record, {
    teams: [[7], [9]],
    characters: { 7: { name: "Seto Kaiba" }, 9: { name: "A mod's duelist" } },
  });
  expect((await read(bytes)).teams).toEqual([[1], [null]]);
});
it("opens the plain .json files of the Replays folder", async () => {
  const { responses, ...plain } = record;
  const text = JSON.stringify({ ...plain, responses: [] });
  expect((await read(text)).teams).toEqual([[0], [1]]);
});
it("refuses files that are no replay", async () => {
  const bad = [
    "hello",
    "{}",
    new Uint8Array([0x1f, 0x8b, 1, 2]),
    await packed({ format: "other" }),
    await packed({ responses: "x" }),
    await packed({ start: [["<b>"], ...start.slice(1)] }),
    await packed({ randomCards: [{ card: { id: 5 }, data: {}, script: "" }] }),
  ];
  for (const bytes of bad)
    await expect(read(bytes)).rejects.toThrow("not a replay");
});
it("takes tags out of a randomized card's text", async () => {
  const card = {
    id: 191000001,
    name: "<img src=x>",
    randomized: { art_from: 3 },
  };
  const { record: opened } = await read(
    await packed({ randomCards: [{ card, data: {}, script: "" }] }),
  );
  expect(opened.randomCards[0].card.name).toBe("img src=x");
});
it("names the file after the duelists and the day", () => {
  expect(replayFileName(["Yami Yugi", "Mr. <X>"], record.at)).toBe(
    "Yami Yugi vs Mr X 2025-12-28.ygoreplay",
  );
});
it("lists each duel with its duelists, date and share button", () => {
  const rows = [
    { id: "a", at: record.at, meta: record.meta },
    {
      id: "b",
      at: record.at,
      meta: {
        teams: [
          [0, 1],
          [1, 0],
        ],
      },
    },
    { id: "c", at: record.at },
  ];
  const html = replayTiles(rows, { characters, esc, language: "en" });
  expect(html.match(/share-replay/g)).toHaveLength(3);
  expect(html.match(/<time/g)).toHaveLength(3);
  expect(html.match(/yugi\.png/g)).toHaveLength(3);
  expect(html.match(/time-wizard\.png/g)).toHaveLength(2);
});
