// The room code field of the Join screens (user, 2026-12-25, UI idea 55.2): five boxes show how long a code is, Paste
// takes the code out of a copied message, and the fifth letter joins without another tap. Used by tag-ui.js and
// collector-ui.js (Ultimate Collector and Draft Duels).
//
// One real text field lies invisibly over the five boxes, so phone keyboards, Backspace, Ctrl+V and a phone's own
// Paste menu work as in any field; the boxes only show what it holds. The screen marks its Join and Spectate buttons
// with CODE_JOIN and CODE_WATCH: the last letter presses Join, or Spectate after the player chose that one first.
// The listeners are on document and installed once, so a screen that is drawn again needs no wiring.
export const CODE_LENGTH = 5;
// Attributes of the two buttons that use the typed code. The value is what to say while the code is not complete.
export const CODE_JOIN = 'data-code-go="Enter the five-character room code."';
export const CODE_WATCH =
  'data-code-go="Enter the code of the room you want to watch."';

const NO_CODE_COPIED = "The copied text has no room code in it.";
const CLIPBOARD_BLOCKED =
  "The clipboard could not be read. Hold the code field and choose Paste.";

// Room codes use A-Z and 2-9 (multiplayer/cloudflare/registry.mjs); everything else that is typed is dropped.
export const cleanCode = (text) =>
  String(text ?? "")
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, "")
    .slice(0, CODE_LENGTH);
export const isCode = (text) => /^[A-Z2-9]{5}$/.test(text);

// The room code inside a copied text: the text itself, or one five-character word of a message. A word in capitals
// with a digit is surely a code, one in capitals most likely; a plain word only counts when it is the only one.
export function codeInText(text) {
  const whole = String(text ?? "").trim();
  if (isCode(whole.toUpperCase())) return whole.toUpperCase();
  const words = whole
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => /^[A-Za-z2-9]{5}$/.test(word));
  const capitals = words.filter((word) => word === word.toUpperCase());
  const found =
    capitals.find((word) => /\d/.test(word)) ||
    capitals[0] ||
    words.find((word) => /\d/.test(word)) ||
    (words.length === 1 ? words[0] : "");
  return found.toUpperCase();
}

const boxClass = (code, i) =>
  `code-box${i < code.length ? " filled" : ""}${i === Math.min(code.length, CODE_LENGTH - 1) ? " current" : ""}`;

// Markup of the field. id: the text field's id; value: the code typed so far; attrs: more attributes for the field;
// note: a message under it, e.g. why the last code did not work (already escaped).
export function codeField({ id, value = "", attrs = "", note = "" }) {
  const code = cleanCode(value);
  return `<div class="code-field"><div class="code-boxes"><input id="${id}" class="code-input" maxlength="${CODE_LENGTH}" value="${code}" autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" aria-label="Room code" ${attrs}>${Array.from({ length: CODE_LENGTH }, (_, i) => `<b class="${boxClass(code, i)}" aria-hidden="true" data-no-i18n>${code[i] || ""}</b>`).join("")}</div><button type="button" class="main-action code-paste" data-code-paste ${canPaste ? "" : "hidden"}>Paste</button></div><p class="code-note" role="status">${note}</p>`;
}

const inputOf = (el) =>
  el.closest(".tag-join-screen")?.querySelector(".code-input");
const goButtons = (input) => [
  ...input.closest(".tag-join-screen").querySelectorAll("[data-code-go]"),
];
// The button the last letter presses: the one the player chose, else the first (Join).
const goButton = (input) => {
  const buttons = goButtons(input);
  return (
    buttons.find((button) => button.classList.contains("code-chosen")) ||
    buttons[0]
  );
};

function setNote(input, text) {
  const note = input.closest(".tag-join-screen").querySelector(".code-note");
  if (note) note.textContent = text;
}

// Puts the caret behind the last letter: the letters under it are drawn by the boxes, so a caret between them would
// not be seen.
function caretToEnd(input) {
  if (input.readOnly || document.activeElement !== input) return;
  input.setSelectionRange(input.value.length, input.value.length);
}

export function focusCodeField(root) {
  const input = root?.querySelector(".code-input");
  if (!input) return;
  input.focus({ preventScroll: true });
  caretToEnd(input);
}

// Shows a message under the field and lets the player correct the code. Returns false when `root` has no field.
export function codeFieldError(root, text) {
  const input = root?.querySelector(".code-input");
  if (!input) return false;
  setNote(input, text);
  focusCodeField(root);
  return true;
}

// Draws the typed letters into the boxes; the fifth one presses Join (or Spectate).
function showCode(input) {
  const code = cleanCode(input.value),
    boxes = input.parentElement.querySelectorAll(".code-box"),
    complete = code.length === CODE_LENGTH && input.dataset.code !== code;
  if (input.value !== code) input.value = code;
  boxes.forEach((box, i) => {
    box.textContent = code[i] || "";
    box.className = boxClass(code, i);
  });
  input.dataset.code = code;
  setNote(input, "");
  if (complete) goButton(input)?.click();
}

// Fills the field with a pasted text's code and tells every listener, as if it had been typed.
function pasteText(input, text) {
  const code = codeInText(text);
  if (!code) {
    setNote(input, NO_CODE_COPIED);
    return;
  }
  input.value = code;
  delete input.dataset.code;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

// Reading the clipboard needs a browser that offers it and does not refuse it from the start, as Android's WebView does.
let canPaste = false;
async function checkClipboard() {
  if (typeof globalThis.navigator?.clipboard?.readText !== "function") return;
  const permission = await navigator.permissions
    ?.query({ name: "clipboard-read" })
    .catch(() => null); // Firefox and Safari do not know the name; they ask when it is read
  canPaste = permission?.state !== "denied";
  for (const button of document.querySelectorAll("[data-code-paste]"))
    button.hidden = !canPaste;
}

async function pasteFromClipboard(input) {
  try {
    pasteText(input, await navigator.clipboard.readText());
  } catch {
    setNote(input, CLIPBOARD_BLOCKED);
    focusCodeField(input.closest(".tag-join-screen"));
  }
}

function install() {
  document.addEventListener("input", (event) => {
    if (event.target?.classList?.contains("code-input")) showCode(event.target);
  });
  // The field takes five letters, so a pasted message has to be read before the browser cuts it off.
  document.addEventListener("paste", (event) => {
    const input = event.target;
    if (!input?.classList?.contains("code-input")) return;
    event.preventDefault();
    if (!input.readOnly)
      pasteText(input, event.clipboardData?.getData("text") || "");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    if (!event.target?.classList?.contains("code-input")) return;
    event.preventDefault();
    goButton(event.target)?.click();
  });
  for (const name of ["focusin", "pointerup", "keyup"])
    document.addEventListener(name, (event) => {
      if (event.target?.classList?.contains("code-input"))
        caretToEnd(event.target);
    });
  // Before the screens' own click handlers: Join and Spectate with a half-typed code ask for the rest of it.
  document.addEventListener(
    "click",
    (event) => {
      const paste = event.target?.closest?.("[data-code-paste]"),
        go = event.target?.closest?.("[data-code-go]");
      const input = (paste || go) && inputOf(paste || go);
      if (!input) return;
      if (paste) {
        event.stopImmediatePropagation();
        void pasteFromClipboard(input);
        return;
      }
      if (go.disabled) return;
      if (isCode(cleanCode(input.value))) {
        if (go === goButtons(input)[0]) setNote(input, "Joining…");
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      for (const button of goButtons(input))
        button.classList.toggle("code-chosen", button === go);
      codeFieldError(input.closest(".tag-join-screen"), go.dataset.codeGo);
    },
    true,
  );
  void checkClipboard();
}
if (typeof document !== "undefined") install();
