// Cloud saves spread over several objects (2026-12-28): the saves made before that stay readable, keep their password, and
// are never answered as "no save" while the old object does not respond.
import test from "node:test";
import assert from "node:assert/strict";
import { BackupRegistry, OLD_OBJECT, backupRoute } from "./backup.mjs";

const hex = (n) => n.toString(16).padStart(8, "0").repeat(8);
const blob = (letter) => `ygo1g.${"B".repeat(16)}.${letter.repeat(100)}`;
const ID = hex(5),
  AUTH = hex(9);
let clock = 1900000000000;
Date.now = () => clock;
const later = () => (clock += 60000);

function memoryStorage() {
  const rows = new Map();
  const storage = {
    rows,
    get: async (key) => structuredClone(rows.get(key)),
    put: async (key, value) => void rows.set(key, structuredClone(value)),
    delete: async (key) => rows.delete(key),
    transaction: (work) => work(storage),
    getAlarm: async () => 1,
    setAlarm: async () => {},
  };
  return storage;
}
function setup() {
  const objects = new Map(),
    env = {};
  env.BACKUP = {
    idFromName: (name) => name,
    get(name) {
      if (!objects.has(name))
        objects.set(
          name,
          new BackupRegistry({ storage: memoryStorage() }, env),
        );
      return objects.get(name);
    },
  };
  let address = 0;
  const request = (op, body, headers = {}) =>
    new Request("https://t/backup/" + op, {
      method: "POST",
      headers: { "CF-Connecting-IP": "ip" + address++, ...headers },
      body: JSON.stringify(body),
    });
  const answer = async (response) => ({
    status: response.status,
    ...(await response.json()),
  });
  return {
    objects,
    old: env.BACKUP.get(OLD_OBJECT),
    call: async (op, body, headers) =>
      answer(await backupRoute(request(op, body, headers), env)),
    // As the server did before the shards: straight to the old object.
    callOld: async (op, body) =>
      answer(await env.BACKUP.get(OLD_OBJECT).fetch(request(op, body))),
  };
}

test("a save from before loads, and its next upload moves it to its shard", async () => {
  const { call, callOld, old, objects } = setup();
  await callOld("save", { id: ID, auth: AUTH, blob: blob("A") });
  const savedAt = clock;
  later();
  assert.deepEqual(await call("load", { id: ID, auth: AUTH }), {
    status: 200,
    savedAt,
    blob: blob("A"),
  });
  assert.equal(
    (await call("save", { id: ID, auth: AUTH, blob: blob("D") })).status,
    200,
  );
  assert.equal((await call("load", { id: ID, auth: AUTH })).blob, blob("D"));
  // The old copy is not touched, and not asked for again.
  assert.equal(old.ctx.storage.rows.get("one:" + ID).blob, blob("A"));
  old.fetch = () => assert.fail("the shard has this save");
  assert.equal((await call("load", { id: ID, auth: AUTH })).blob, blob("D"));
  assert.equal(objects.size, 2);
});

test("a wrong password neither reads, replaces nor deletes a save from before", async () => {
  const { call, callOld } = setup();
  await callOld("save", { id: ID, auth: AUTH, blob: blob("A") });
  later();
  const wrong = { id: ID, auth: hex(3), blob: blob("C") };
  assert.equal((await call("load", wrong)).status, 404);
  assert.equal((await call("save", wrong)).status, 409);
  assert.equal((await call("delete", wrong)).status, 404);
  assert.equal((await call("load", { id: ID, auth: AUTH })).blob, blob("A"));
});

test("while the old object does not answer, a save is never reported missing or replaced", async () => {
  const { call, callOld, old } = setup();
  await callOld("save", { id: ID, auth: AUTH, blob: blob("A") });
  later();
  const { fetch } = old;
  old.fetch = async () => {
    throw Error("overloaded");
  };
  assert.equal((await call("load", { id: ID, auth: AUTH })).status, 500);
  assert.equal(
    (await call("save", { id: ID, auth: AUTH, blob: blob("D") })).status,
    500,
  );
  old.fetch = fetch;
  assert.equal((await call("load", { id: ID, auth: AUTH })).blob, blob("A"));
});

test("a delete removes both copies", async () => {
  const { call, callOld, old } = setup();
  await callOld("save", { id: ID, auth: AUTH, blob: blob("A") });
  later();
  await call("save", { id: ID, auth: AUTH, blob: blob("D") });
  assert.equal((await call("delete", { id: ID, auth: AUTH })).deleted, true);
  assert.equal((await call("load", { id: ID, auth: AUTH })).status, 404);
  assert.equal(old.ctx.storage.rows.size, 0);
});

test("saves spread over the shards, and new players start there", async () => {
  const { call, objects } = setup();
  for (let n = 1; n <= 64; n++)
    assert.equal(
      (await call("save", { id: hex(n), auth: AUTH, blob: blob("A") })).status,
      200,
    );
  assert.equal(objects.size, 17);
  assert.equal(objects.get(OLD_OBJECT).ctx.storage.rows.size, 0);
  assert.equal((await call("load", { id: hex(64), auth: AUTH })).status, 200);
});

test("clients cannot reach the questions between the objects", async () => {
  const { call } = setup();
  assert.equal((await call("old-save", { id: ID })).status, 404);
  assert.equal((await call("save", { id: "x", auth: AUTH })).status, 400);
});
