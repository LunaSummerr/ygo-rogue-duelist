// Dec 26: the windows that choose music per screen, per opponent and per duelist (UI ideas 86.2).
import { describe, expect, it } from "vitest";
import {
  SCREEN_MUSIC,
  duelTrackRows,
  opponentMusicView,
  screenMusicView,
} from "../../android/web/src/audio/music-picker.js";

const esc = (text) => String(text).replaceAll("<", "&lt;").replaceAll('"', "'"),
  tracks = [
    { id: "a", title: "Alpha", game: "Game" },
    { id: "b", title: "Beta <2>", game: "" },
    { id: "c", title: "Gamma" },
  ];
const row = (rows, text) => rows.find((html) => html.includes(text));

describe("Music per Screen", () => {
  const view = (picks = {}, shown = "shop") =>
    screenMusicView({ tracks, picks, shown, picking: false }, esc);
  it("lists every screen with what it plays", () => {
    const { list } = view({ shop: ["a", "b"], duel: ["b"], packs: ["gone"] });
    expect(list).toHaveLength(SCREEN_MUSIC.length);
    expect(row(list, 'data-screen="shop"')).toContain("2 tracks");
    expect(row(list, 'data-screen="duel"')).toContain("Beta &lt;2>");
    expect(row(list, 'data-screen="packs"')).toContain("gone");
    expect(row(list, 'data-screen="title"')).toContain("Default");
  });
  it("marks only the screen whose tracks are listed", () => {
    const marked = view().list.filter((html) => html.includes("aria-current"));
    expect(marked).toHaveLength(1);
    expect(marked[0]).toContain('data-screen="shop"');
  });
  it("offers Back to default and Reset all only when there is something to reset", () => {
    expect(view().head).toContain("disabled");
    expect(view().reset).toContain("disabled");
    const elsewhere = view({ duel: ["a"] });
    expect(elsewhere.head).toContain("disabled");
    expect(elsewhere.reset).not.toContain("disabled");
    expect(view({ shop: ["a"] }).head).not.toContain("disabled");
  });
  it("adds and removes tracks of the shown screen", () => {
    const { tracks: rows } = view({ shop: ["c"] });
    expect(row(rows, "Gamma")).toMatch(/data-screen="shop"[^>]*>Added/);
    expect(row(rows, "Alpha")).toMatch(/data-screen="shop"[^>]*>Add</);
  });
});

describe("Music per Opponent", () => {
  const view = (picks = {}) =>
    opponentMusicView(
      {
        tracks,
        picks,
        shown: "Roland",
        picking: true,
        opponents: [{ name: "Kemo", sprite: "k.png" }, { name: "Roland" }],
        first: { title: "Default · Alpha", game: "Game" },
      },
      esc,
    );
  it("starts with the opponent's own track", () => {
    const { head, tracks: rows } = view();
    expect(rows).toHaveLength(tracks.length + 1);
    expect(rows[0]).toMatch(/Default · Alpha[\s\S]*Chosen/);
    expect(rows[0]).not.toContain('music-play"');
    expect(rows[0]).not.toContain("For all");
    expect(head).toContain("Default · Alpha");
  });
  it("shows and marks a picked track", () => {
    const { head, list, tracks: rows } = view({ Roland: "c" });
    expect(head).toContain("Gamma");
    expect(row(list, "Roland")).toContain("music-pick-mark");
    expect(row(list, "Kemo")).not.toContain("music-pick-mark");
    expect(row(rows, "Gamma")).toContain("Chosen");
    expect(rows[0]).not.toContain("Chosen");
  });
});

it("a duelist's own track has no For all button", () => {
  const rows = duelTrackRows(
    { kind: "character", key: 3, first: { title: "None" }, tracks },
    esc,
  );
  expect(rows.join("")).not.toContain("music-all");
  expect(rows[1]).toContain('data-kind="character" data-key="3"');
});
