// The buttons of the Language window (main menu flag, Settings > Display). Imported by mobile.js.
import { LANGUAGES, currentLanguage, flagSvg } from "../core/i18n.js";

// One button per language, in its own name (never translated); the language in use is filled and has a tick.
export function languageListMarkup() {
  const current = currentLanguage();
  return `<div class="language-list">${LANGUAGES.map(([code, name]) =>
    code === current
      ? `<button data-do="set-language" data-lang="${code}" class="active main-action" aria-current="true">${flagSvg(code)}<span><span data-no-i18n>${name}</span><small>Current</small></span><b class="language-tick" aria-hidden="true">✓</b></button>`
      : `<button data-do="set-language" data-lang="${code}" class="" data-no-i18n>${flagSvg(code)}<span>${name}</span></button>`,
  ).join("")}</div>`;
}
