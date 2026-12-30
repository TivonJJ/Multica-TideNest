// Only the bundled macOS WebView supplies this restricted message handler.
// Normal browsers continue to use Web Audio and HTMLAudioElement.
function bridge() {
  return globalThis.window?.webkit?.messageHandlers?.tideAudio;
}
export function desktopAudio() {
  return typeof bridge()?.postMessage === "function";
}
export async function sendAudio(message) {
  try {
    return (await bridge()?.postMessage(message)) === true;
  } catch {
    return false;
  }
}

let serial = 0;
export async function desktopVoice(options, done) {
  if (!desktopAudio()) return;
  const id = ++serial;
  const remove = () => window.removeEventListener("tidenest-voice-end", ended);
  function ended(event) {
    if (event.detail !== id) return;
    remove();
    done();
  }
  window.addEventListener("tidenest-voice-end", ended);
  if (!(await sendAudio({ action: "voice", id, ...options }))) {
    remove();
    return;
  }
  return {
    pause() {
      remove();
      void sendAudio({ action: "stop", id });
    },
    set volume(level) {
      void sendAudio({ action: "volume", id, level });
    },
  };
}
