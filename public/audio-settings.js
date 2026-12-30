// Store intent separately from playback. Browsers may require a user gesture
// on every page even when a channel was enabled on the previous one.
const key = (name) => "atm.sound." + name;
export function soundOn(name) {
  try {
    return localStorage.getItem(key(name)) !== "off";
  } catch {
    return true;
  }
}
export function saveSound(name, on) {
  try {
    localStorage.setItem(key(name), on ? "on" : "off");
  } catch {}
}
export function bindSound(input, name = input.id) {
  input.checked = soundOn(name);
  input.addEventListener("change", () => saveSound(name, input.checked));
  window.addEventListener("storage", (e) => {
    if (e.key !== key(name) && e.key !== null) return;
    const on = soundOn(name);
    if (input.checked === on) return;
    input.checked = on;
    input.onchange?.();
  });
}
export function onAudioGesture(callback) {
  function start(e) {
    if (
      !e.isTrusted ||
      e.isComposing ||
      e.repeat ||
      e.key === "Escape" ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    for (const type of ["click", "keydown"])
      window.removeEventListener(type, start, true);
    callback(e);
  }
  for (const type of ["click", "keydown"])
    window.addEventListener(type, start, true);
}
