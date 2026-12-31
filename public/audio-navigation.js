// Keep the document owning an active utterance or an explicitly chosen stream
// alive. Only mount a second view for internal navigation during playback.
export function audioNavigation(radio) {
  if (window !== top) return;
  const original = new URL(location.href);
  let frame, placeholder, saved;
  const samePage = (url) =>
    url.pathname === original.pathname && url.search === original.search;
  const notify = () => window.dispatchEvent(new Event("tidenest-window"));
  function mode() {
    const child = frame?.contentWindow;
    if (!child) return;
    child.tideFullscreen = window.tideFullscreen;
    child.tideWindowMode = window.tideWindowMode;
    child.dispatchEvent(new child.Event("tidenest-window"));
  }
  window.addEventListener("tidenest-window", mode);
  for (const event of ["tidenest-motion", "tidenest-release"])
    window.addEventListener(event, (e) => {
      const child = frame?.contentWindow;
      if (child)
        child.dispatchEvent(new child.CustomEvent(event, { detail: e.detail }));
    });
  function restore() {
    if (!frame) return;
    radio.attachPlayback(null);
    placeholder.replaceWith(radio.root);
    frame.remove();
    frame = null;
    document.documentElement.removeAttribute("data-audio-host");
    notify();
  }
  function show(url, push = true) {
    if (!frame) {
      saved = new URL(location.href);
      frame = document.createElement("iframe");
      frame.id = "tideView";
      frame.title = "TideNest";
      frame.onload = mode;
      frame.allow = "autoplay; fullscreen";
      placeholder = document.createElement("span");
      radio.root.before(placeholder);
      document.documentElement.dataset.audioHost = "true";
      notify();
      frame.src = url.href;
      document.body.append(frame);
    } else {
      frame.contentWindow.location.replace(url.href);
    }
    if (push) history.pushState({ tideView: true }, "", url);
  }
  const voices = new Set();
  window.tidePlayer = {
    voice(source) {
      if (source !== window && source !== frame?.contentWindow) return;
      const line = {};
      if (!voices.size) radio.speech(true);
      voices.add(line);
      const release = () => {
        source.removeEventListener("pagehide", release);
        if (voices.delete(line) && !voices.size) radio.speech(false);
      };
      source.addEventListener("pagehide", release, { once: true });
      return release;
    },
    attach(root, child, onPlayback) {
      if (child !== frame?.contentWindow) return;
      root.replaceWith(radio.root);
      radio.attachPlayback(onPlayback);
      return radio;
    },
    navigate(url) {
      if (
        url.origin !== location.origin ||
        !["/villa.html", "/dashboard.html"].includes(url.pathname)
      )
        return false;
      if (samePage(url) && frame && !frame.contentWindow.tideSpeaking) {
        restore();
        history.replaceState(null, "", url.hash ? url : saved);
        if (url.hash) window.dispatchEvent(new Event("hashchange"));
        return true;
      }
      if (
        !frame &&
        ((!window.tideSpeaking && !radio.explicit()) || samePage(url))
      )
        return false;
      show(url);
      return true;
    },
  };
  window.addEventListener("popstate", () => {
    if (samePage(location)) restore();
    else if (history.state?.tideView) show(new URL(location.href), false);
  });
}

// AppKit consumes the original Escape before it can exit the full-screen
// Space. Dispatch only to the visible view, including during continuous FM.
function desktopEscape() {
  const view = document.getElementById("tideView")?.contentWindow;
  if (view) return view.tideEscape?.();
  const focus = document.activeElement || document.body;
  const popover = document.querySelector(":popover-open");
  if (popover) return popover.hidePopover();
  const dialog =
    document.querySelector("#desk[open]") ||
    focus.closest("dialog[open]") ||
    [...document.querySelectorAll("dialog[open]")].at(-1);
  const key = new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    cancelable: true,
  });
  if (!focus.dispatchEvent(key) || !dialog?.open) return;
  if (dialog.requestClose) dialog.requestClose();
  else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true })))
    dialog.close();
}

export function bindNavigation() {
  if (window !== parent && window.frameElement?.id !== "tideView") return;
  if (parent.webkit?.messageHandlers?.tideWindow)
    window.tideEscape = desktopEscape;
  document.addEventListener(
    "click",
    (e) => {
      const link = e.target.closest(".homeLinks a, #home, #villa");
      if (
        !link ||
        e.defaultPrevented ||
        e.button ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const href =
        link.getAttribute("href") || (link.id === "home" ? "/" : "/villa.html");
      const url = new URL(
        href === "/" ? "/villa.html?view=house" : href,
        location.href,
      );
      if (
        url.origin !== location.origin ||
        (url.pathname === location.pathname && url.search === location.search)
      )
        return;
      if (parent.tidePlayer?.navigate(url)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
}
