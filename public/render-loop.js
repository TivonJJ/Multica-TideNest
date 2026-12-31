// Stop Three's scheduler, not the SSE connection or native audio bridge.
export function renderLoop(renderer, draw, resume, page = document, host = window) {
  let running;
  const sync = () => {
    const visible = !page.documentElement?.dataset?.audioHost && !page.hidden && host.tideWindowMode !== "hidden";
    if (running === visible) return;
    if (visible && running === false) resume?.();
    running = visible;
    renderer.setAnimationLoop(visible ? draw : null);
  };
  page.addEventListener("visibilitychange", sync);
  host.addEventListener("tidenest-window", sync);
  sync();
}
