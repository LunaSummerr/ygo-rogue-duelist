// Fallbacks for old Android WebViews (pending input 2026-12-27, item 58). The client already needs Chrome 85 (it is
// written with ??= and ?.), but some phones never update their WebView past that, and a few newer built-ins the game
// calls made whole screens fail there with "is not a function". Each one is added only when it is missing, so an up to
// date WebView or browser runs nothing here but the checks. Imported first by mobile.js; the functions are exported for
// tests/js/webview_fallbacks.test.mjs. CSS has its own fallbacks
// (tools/build_styles.mjs: dvh/svh units).

// Array.prototype.at (Chrome 92): the item at an index, counted from the end when negative.
export function at(index) {
  const length = this.length >>> 0;
  let position = Math.trunc(index) || 0;
  if (position < 0) position += length;
  return position < 0 || position >= length ? undefined : this[position];
}

// Array.prototype.findLast / findLastIndex (Chrome 97): the last item (or its index) that passes the test.
export function findLastIndex(test, thisArg) {
  for (let i = this.length - 1; i >= 0; i--)
    if (test.call(thisArg, this[i], i, this)) return i;
  return -1;
}
export function findLast(test, thisArg) {
  const index = findLastIndex.call(this, test, thisArg);
  return index < 0 ? undefined : this[index];
}

// Adds a method to a prototype the way built-ins are: not enumerable, so for...in loops never see it.
function addMethod(target, name, method) {
  if (target && typeof target[name] !== "function")
    Object.defineProperty(target, name, {
      value: method,
      writable: true,
      configurable: true,
    });
}

// structuredClone (Chrome 98): a deep copy. The game clones plain data (decks, runs, settings), which JSON copies the
// same way; Maps, Sets and Dates are not cloned by the game.
export function cloneData(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

// AbortSignal.timeout (Chrome 103): a signal that aborts after `ms`, used for network timeouts.
function timeoutSignal(ms) {
  const controller = new AbortController();
  setTimeout(
    () => controller.abort(new DOMException("Timed out", "TimeoutError")),
    ms,
  );
  return controller.signal;
}

// crypto.randomUUID (Chrome 92): a random version 4 UUID from getRandomValues.
const UUID_VERSION_BYTE = 6;
const UUID_VARIANT_BYTE = 8;
export function randomUUID() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[UUID_VERSION_BYTE] = (bytes[UUID_VERSION_BYTE] & 0x0f) | 0x40;
  bytes[UUID_VARIANT_BYTE] = (bytes[UUID_VARIANT_BYTE] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

// The typed arrays share one parent class (%TypedArray%), reached through Int8Array.
const TypedArray = Object.getPrototypeOf(Int8Array);
for (const type of [Array, String, TypedArray])
  addMethod(type.prototype, "at", at);
addMethod(Array.prototype, "findLast", findLast);
addMethod(Array.prototype, "findLastIndex", findLastIndex);
addMethod(Object, "hasOwn", (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key),
);
if (typeof globalThis.structuredClone !== "function")
  globalThis.structuredClone = cloneData;
if (globalThis.AbortSignal) addMethod(AbortSignal, "timeout", timeoutSignal);
if (globalThis.crypto?.getRandomValues)
  addMethod(globalThis.crypto, "randomUUID", randomUUID);
