// Whether the game must restart before the installed mods play as the Mods window shows them. Mods are merged into the
// game's files while it starts (mod-loader.js), so every change waits for the next start. Imported by mod-manager.js.
import { usesOwnSave } from "./mod-loader.js";
import { optionValues } from "./mod-options.js";

// What a start makes of the installed mods: the ones it loads, in order, with everything that changes how they play.
// Mods that are off, or have code the player has not trusted, do not load, so changing them needs no restart.
export const startSet = (mods) =>
  JSON.stringify(
    mods
      .filter((mod) => mod.enabled && (!mod.code?.length || mod.trusted))
      .map((mod) => [
        mod.id,
        mod.hash || mod.manifest.version,
        usesOwnSave(mod),
        optionValues(mod),
      ]),
  );

// Remembers the mods as they were when the Mods window first opened. needed(mods, loaded): something differs from then,
// or an update that installed itself before that is not the version this start loaded ({id, version} of modsInfo).
export function restartWatch() {
  let before = null;
  return {
    needed(mods, loaded = []) {
      before ??= startSet(mods);
      const installed = new Map(
        mods.map((mod) => [mod.id, mod.manifest.version]),
      );
      return (
        startSet(mods) !== before ||
        loaded.some(
          (mod) =>
            installed.has(mod.id) && installed.get(mod.id) !== mod.version,
        )
      );
    },
  };
}
