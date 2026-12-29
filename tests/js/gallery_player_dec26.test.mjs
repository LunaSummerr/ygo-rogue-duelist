// The Gallery's player bar (src/audio/gallery-player.js) and jumping inside a song (seekMedia; UI idea 76.1).
import { expect, it, vi } from "vitest";

const listeners = {};
vi.stubGlobal("document", {
  addEventListener: (name, listener) => (listeners[name] = listener),
});
vi.stubGlobal("location", { href: "https://game.test/index.html" });
const { installGalleryPlayer, trackBeside, trackTime } =
    await import("../../android/web/src/audio/gallery-player.js"),
  { seekMedia } = await import("../../android/web/src/audio/audio-balance.js");

const ranges = (end) => ({ length: 1, end: () => end });
const song = (over = {}) => ({
  src: "https://game.test/assets/music/a.m4a",
  seekable: ranges(120),
  currentTime: 0,
  paused: false,
  play: vi.fn(async () => {}),
  ...over,
});

it("shows times as minutes and seconds", () => {
  expect([0, 9.9, 137, NaN].map(trackTime)).toEqual([
    "0:00",
    "0:09",
    "2:17",
    "0:00",
  ]);
});

it("goes round the soundtrack in both directions", () => {
  const tracks = ["a", "b", "c"].map((id) => ({ id }));
  expect(trackBeside(tracks, "a", 1)).toBe("b");
  expect(trackBeside(tracks, "c", 1)).toBe("a");
  expect(trackBeside(tracks, "a", -1)).toBe("c");
});

it("jumps at once where the player can", async () => {
  const element = song();
  await seekMedia(element, 60);
  expect(element.currentTime).toBe(60);
  expect(element.play).not.toHaveBeenCalled();
});

it("reads a song sent without byte ranges into memory and goes on from there", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, blob: async () => new Blob(["song"]) })),
  );
  const element = song({ seekable: ranges(0) });
  await seekMedia(element, 60);
  expect(element.src).toMatch(/^blob:/);
  expect(element.currentTime).toBe(60);
  expect(element.play).toHaveBeenCalled();
});

it("leaves the next song alone when the old one arrives late", async () => {
  const element = song({
    src: "https://game.test/assets/music/slow.m4a",
    seekable: ranges(0),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      element.src = "https://game.test/assets/music/next.m4a";
      return { ok: true, blob: async () => new Blob(["song"]) };
    }),
  );
  await seekMedia(element, 60);
  expect(element.src).toMatch(/next/);
  expect(element.currentTime).toBe(0);
});

it("follows the song and leaves the slider alone while it is dragged", () => {
  const parts = Object.fromEntries(
      ["b", "small", "time", "input", ".gallery-player-play"].map((name) => [
        name,
        { textContent: "", dataset: {}, setAttribute: vi.fn() },
      ]),
    ),
    bar = { hidden: true, querySelector: (name) => parts[name] };
  const music = { duration: 137.4, currentTime: 52, addEventListener: vi.fn() },
    track = { title: "Duel Academy", game: "GX Tag Force 3" },
    now = { bar, track, playing: true },
    sync = installGalleryPlayer(music, () => now);
  sync();
  expect(bar.hidden).toBe(false);
  expect(parts.time.textContent).toBe("0:52 / 2:17");
  expect(parts.input).toMatchObject({ max: 137, value: 52, disabled: false });
  expect(parts[".gallery-player-play"].title).toBe("Pause");
  listeners.input({
    target: { matches: () => true, parentElement: bar, value: "90" },
  });
  music.currentTime = 53;
  sync();
  expect(parts.time.textContent).toBe("1:30 / 2:17");
  expect(parts.input.value).toBe(52);
  now.track = undefined;
  sync();
  expect(bar.hidden).toBe(true);
});
