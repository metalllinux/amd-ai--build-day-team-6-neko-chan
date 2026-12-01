import { scanInbox } from "./inbox.js";

const WATCHER_KEY = Symbol.for("neko-chan.inbox-watcher");

export function startInboxWatcher({ intervalMs = 3000, extract } = {}) {
  if (globalThis[WATCHER_KEY]) return globalThis[WATCHER_KEY];

  let stopped = false;
  let running = false;
  const run = async () => {
    if (stopped || running) return;
    running = true;
    try {
      await scanInbox({ extract });
    } catch (error) {
      console.error("Inbox scan failed:", error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  const initial = setTimeout(run, 0);
  initial.unref?.();

  const controller = {
    stop() {
      stopped = true;
      clearInterval(timer);
      clearTimeout(initial);
      delete globalThis[WATCHER_KEY];
    },
  };
  globalThis[WATCHER_KEY] = controller;
  return controller;
}
