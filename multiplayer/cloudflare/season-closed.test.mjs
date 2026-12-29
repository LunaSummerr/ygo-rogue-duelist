// Between Ultimate Collector seasons (user, 2026-12-27: Season 0 ended with 0.2.70) the Worker refuses new players and
// rooms from any game version, while the leaderboard stays readable and Draft Duels keep working.
import test from "node:test";
import assert from "node:assert/strict";
import { CollectorRegistry, DraftRegistry } from "./collector.mjs";
import { SEASON_CLOSED_TEXT } from "../../android/web/src/collector/collector-roster.js";

async function registry(Kind, env = {}) {
  const values = new Map(),
    storage = {
      list: async () => values,
      put: async (k, v) => values.set(k, v),
      delete: async (k) => values.delete(k),
      setAlarm: async () => {},
    };
  storage.transaction = (fn) => fn(storage);
  let ready;
  const r = new Kind(
    { storage, blockConcurrencyWhile: (fn) => (ready = fn()) },
    env,
  );
  await ready;
  return r;
}
const call = async (r, kind, op, body = {}) => {
  const answer = await r.fetch(
    new Request(`https://test/v2/${kind}/${op}`, {
      method: "POST",
      body: JSON.stringify({ id: "player-1", ...body }),
    }),
  );
  return { status: answer.status, data: await answer.json() };
};

test("a closed season refuses sign-ups, hosting and joining", async () => {
  const r = await registry(CollectorRegistry);
  for (const op of ["register", "host", "join"])
    assert.deepEqual(await call(r, "collector", op), {
      status: 400,
      data: { error: SEASON_CLOSED_TEXT },
    });
});

test("a closed season still shows the leaderboard", async () => {
  const r = await registry(CollectorRegistry);
  assert.equal((await call(r, "collector", "leaderboard")).status, 200);
});

test("Draft Duels are not part of the season", async () => {
  const r = await registry(DraftRegistry);
  const { data } = await call(r, "draft", "register", { version: "0.2.70" });
  assert.notEqual(data.error, SEASON_CLOSED_TEXT);
});
