// Classic script loaded from index.html (not a module) before the game scripts. It shows a Retry button on the
// ".loading" screen if a game file fails to load or boot hangs, so a player is never stuck on a blank loading screen.
// Exposes window.startupFailed(message), which later boot code can call too.
(() => {
  // The loading tip is a button too (loading-tips.js), so it does not count as the way out.
  const RETRY_OR_CHOICE = "button:not(.loading-tip)";
  // How long the loading screen runs before it offers a Retry button. Phones and tablets get it sooner (Discord Dec 26).
  const SLOW_LOAD_MS = 45000;
  const SLOW_LOAD_TOUCH_MS = 20000;
  let failed = false;
  window.startupFailed = (message) => {
    if (failed || !document.querySelector(".loading")) return;
    failed = true;
    const status = document.querySelector("#loading-status");
    if (status) status.textContent = "Could not finish loading: " + message;
    const section = document.querySelector(".loading");
    if (section && !section.querySelector(RETRY_OR_CHOICE)) {
      const button = document.createElement("button");
      button.textContent = "Retry loading";
      button.onclick = () => location.reload();
      section.append(button);
    }
  };
  addEventListener("error", (e) => {
    if (document.querySelector(".loading"))
      window.startupFailed(e.message || "A required game file could not load.");
  });
  addEventListener("unhandledrejection", (e) => {
    if (document.querySelector(".loading"))
      window.startupFailed(e.reason?.message || "Connection interrupted.");
  });
  // After a while on the loading screen, offer a Retry button even if no error was reported (slow or stalled connection).
  const touch = !!window.matchMedia?.("(pointer: coarse)").matches;
  setTimeout(
    () => {
      const section = document.querySelector(".loading");
      if (section && !section.querySelector(RETRY_OR_CHOICE)) {
        const button = document.createElement("button");
        button.textContent = "Loading taking too long? Retry";
        button.onclick = () => location.reload();
        section.append(button);
      }
    },
    touch ? SLOW_LOAD_TOUCH_MS : SLOW_LOAD_MS,
  );
})();
