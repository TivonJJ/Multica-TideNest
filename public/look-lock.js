import { tr } from "./i18n.js";
// Separate player intent from the browser's actual lock. A menu temporarily
// borrows the pointer. A browser Escape or explicit unlock revokes that intent.
export function lookLock(canvas, active, blocked, stop) {
  const restore = document.getElementById("restoreLook");
  const tip = document.getElementById("lockTip");
  const hint = document.getElementById("lookHint");
  const locked = () => document.pointerLockElement === canvas;
  let wanted = false,
    pending = false,
    releasing = false,
    observedLock = false,
    timer;
  function flash(message) {
    clearTimeout(timer);
    tip.textContent = message;
    tip.hidden = false;
    timer = setTimeout(() => (tip.hidden = true), 3200);
  }
  function retry(error) {
    pending = false;
    wanted = false;
    if (!active()) return;
    hint.textContent = tr("鼠标未锁定 · 按 L 接管或拖动环视");
    if (!canvas.requestPointerLock) return flash(tr("请按住鼠标拖动环视"));
    restore.hidden = false;
    flash(
      error?.name === "NotAllowedError"
        ? tr("浏览器暂未允许接管 · 稍后按 L 重试")
        : tr("可拖动环视 · 点击恢复或按 L"),
    );
  }
  function suspend(manual = false) {
    if (manual) wanted = false;
    if (locked() && !releasing) {
      // The lock can succeed and be released before either queued change
      // event fires. Both callbacks then observe an unlocked canvas.
      pending = false;
      releasing = true;
      document.exitPointerLock();
    }
  }
  async function resume() {
    if (
      !wanted ||
      !active() ||
      blocked() ||
      document.hidden ||
      pending ||
      releasing ||
      locked()
    )
      return;
    if (!canvas.requestPointerLock) return retry();
    pending = true;
    canvas.focus({ preventScroll: true });
    try {
      await canvas.requestPointerLock();
      if (locked()) pending = false;
    } catch (error) {
      if (pending) retry(error);
    }
  }
  function reconcile() {
    if (!active()) return;
    if (blocked()) suspend();
    else resume();
  }
  document.addEventListener("pointerlockerror", () => {
    if (pending) retry();
  });
  document.addEventListener("pointerlockchange", () => {
    if (locked()) {
      restore.hidden = true;
      observedLock = true;
      pending = false;
      if (!active() || !wanted || blocked()) return suspend();
      hint.textContent = tr("移动鼠标环视 · Esc / L 释放鼠标");
      flash(tr("E 互动　X 系统　Tab 释放鼠标"));
    } else {
      // Rapid open/close can deliver two identical unlock notifications.
      // Only a transition out of a confirmed lock counts as browser Escape.
      if (!releasing && !observedLock) return;
      const borrowed = releasing;
      releasing = observedLock = false;
      if (!active()) return;
      if (!borrowed) {
        wanted = false;
        stop();
      }
      tip.hidden = true;
      hint.textContent = tr("按 L 锁定鼠标 · 拖动环视");
      if (borrowed && wanted) resume();
      else if (!blocked()) flash(tr("L 恢复环视 · I 退出漫游"));
    }
  });
  // Covers keyboard, click, nested panels and programmatic dismissal.
  const observer = new MutationObserver(reconcile);
  for (const element of document.querySelectorAll(
    "dialog,#directions,#inspection,#chat,#duel",
  ))
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["open", "hidden"],
    });
  observer.observe(canvas, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("close", reconcile, true);
  function request() {
    wanted = true;
    return resume();
  }
  restore.onclick = request;
  return {
    locked,
    suspend,
    resume,
    flash,
    request,
    clear() {
      suspend(true);
      pending = false;
      restore.hidden = true;
      tip.hidden = true;
      clearTimeout(timer);
    },
  };
}
