// Settings > Devices & App > Automatic Updates in the installed desktop apps (lilleypad13 on Discord, 2026-12-24). The
// launcher keeps the choice (Windows launcher build 15: UpdateChoice.cs), because it checks for updates before the game
// is up. Launchers without autoUpdate/setAutoUpdate, the webapp and Android show no switch: Android only ever asks.
// Imported by mobile.js.
const SWITCH = "data-auto-update";
const bridge = () => {
  const desktop = globalThis.ShadowDesktop;
  return typeof desktop?.autoUpdate === "function" &&
    typeof desktop.setAutoUpdate === "function"
    ? desktop
    : null;
};

// The switch, on until the launcher answers (its default); "" without a launcher that has it.
export const autoUpdateSetting = (settingToggle) =>
  bridge()
    ? settingToggle(
        "Automatic Updates",
        "Downloads new versions in the background. Off, the game only looks for updates when you press Check for Updates. An update that is already downloaded still installs. Online play needs the latest version.",
        SWITCH,
        true,
      )
    : "";

// Shows the launcher's saved choice in the drawn switch.
export async function fillAutoUpdate(root = document) {
  const input = root.querySelector(`[${SWITCH}]`);
  if (!input || !bridge()) return;
  try {
    input.checked = await bridge().autoUpdate();
  } catch {}
}

// Saves a change of the switch; a launcher that could not keep it puts the switch back and `failed` is called.
export async function changeAutoUpdate(input, failed = () => {}) {
  if (!input.matches?.(`[${SWITCH}]`)) return;
  const wanted = input.checked;
  try {
    input.checked = await bridge().setAutoUpdate(wanted);
  } catch {
    input.checked = !wanted;
    failed();
  }
}
