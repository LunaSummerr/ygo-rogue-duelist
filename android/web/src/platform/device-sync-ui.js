// The Link devices window (Settings › Devices & App): what is shared as two short lists, then one box for each of the two
// devices (user, 2026-12-25, UI ideas 89.1 and 89.2). Imported by mobile.js; the work behind the buttons is device-sync.js.
import { translateWith } from "../cards/card-links.js";

// What progress_sync.py merges, and what it leaves alone.
const SHARED = [
  "Characters and achievements",
  "Card sleeves and challenge levels",
];
const SHARED_BETTING = "Shadow Betting (most progress wins)";
const OWN = [
  "Your current run and its cards",
  "Ultimate Collector duelists",
  "Device statistics",
];

const list = (cls, title, items) =>
  `<section class="link-list ${cls}"><h3>${title}</h3><ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul></section>`;

// The first box: makes a code, or shows the one just made.
const makeCodeBox = (code, linked, btn, esc) =>
  `<section class="link-box"><h3>${linked ? "Add another device" : "This is my first device"}</h3>${
    code
      ? `<p>Enter this code on your other device:</p><p class="device-link-code" data-no-i18n>${esc(code)}</p><p class="muted">Expires in 24 hours. Each code can be used once.</p>`
      : `<p>Make a code here and type it on the other one.</p>${btn("Generate code", "device-sync-create", "", linked ? "" : "main-action")}`
  }</section>`;
// The second box: takes the code of the other device.
const typeCodeBox = (linked, btn) =>
  `<section class="link-box"><h3>I have a code</h3>${linked ? "<p>Or join another device's link with its code</p>" : ""}<label for="device-link-code">Code from your other device</label><input id="device-link-code" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go">${btn("Link Devices", "device-sync-join")}</section>`;
// A linked device: its link, the last sync and the two buttons for it.
const linkedBox = ({ id, when, error }, btn, esc) =>
  `<section class="link-box link-state"><p>This device is linked. Unlocks sync automatically while online in menus.</p><p class="muted" data-no-i18n>${translateWith("Link ID {0} · Last sync {1}", esc(id), esc(when))}${error ? `<br>${translateWith("Last error: {0}", esc(error))}` : ""}</p><div class="link-actions">${btn("Sync now", "device-sync-now", "", "main-action")}${btn("Disconnect this device", "device-sync-unlink")}</div></section>`;

// link: null, or {id, when, error} of the link this device is on. code: a code made just now. message: how the last button
// went. betting: Shadow Betting is unlocked, so its save is shared too.
export function linkDevicesMarkup(
  { link, code = "", message = "", betting = false },
  btn,
  esc,
) {
  return `${message ? `<p class="link-message" role="status">${esc(message)}</p>` : ""}${link ? linkedBox(link, btn, esc) : ""}<div class="link-columns">${makeCodeBox(code, !!link, btn, esc)}${typeCodeBox(!!link, btn)}</div><div class="link-columns link-lists">${list("link-shared", "Shared", betting ? [...SHARED, SHARED_BETTING] : SHARED)}${list("link-own", "Stays on this device", OWN)}</div>`;
}
