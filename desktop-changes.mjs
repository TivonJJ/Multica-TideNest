import { bayMonitor } from "./public/events.js";
import { inbox } from "./public/inbox.js";

// Use the villa's fresh-message rules, even when its web process is asleep.
export function desktopChanges(emit) {
  const changes = bayMonitor();
  const messages = inbox();
  let reset = true;
  return (data) => {
    if (data.stale || !Number.isFinite(Date.parse(data.updatedAt))) {
      reset = true;
      return;
    }
    const fresh = messages.sync(data, changes(data, reset), reset);
    reset = false;
    if (data.demo) return;
    const top = ["failure", "blocked", "in_review", "done"].find((kind) =>
      fresh.some((item) => item.status === kind),
    );
    if (top) emit(top);
  };
}
