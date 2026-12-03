// Pointer depth applies to artwork only. Labels, controls, and hit areas stay fixed.
export function attachPointerDepth(root) {
  const enabled = matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  let surface,
    layer,
    frame = 0,
    x = 0,
    y = 0;
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (layer) layer.style.removeProperty("transform");
    if (surface) surface.classList.remove("has-depth");
    surface = layer = undefined;
  }
  function paint() {
    frame = 0;
    if (!surface?.isConnected) {
      clear();
      return;
    }
    const r = surface.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1));
    layer.style.transform =
      "perspective(900px) rotateX(" +
      -ny * 2 +
      "deg) rotateY(" +
      nx * 2.6 +
      "deg) scale(1.065)";
  }
  root.addEventListener(
    "pointermove",
    (e) => {
      if (!enabled.matches || e.pointerType !== "mouse") return;
      const next = e.target.closest(".rl-hero, .rl-preview, .library-photo");
      if (!next) {
        if (surface) clear();
        return;
      }
      if (next !== surface) {
        clear();
        layer = next.querySelector("img");
        if (!layer) return;
        surface = next;
        surface.classList.add("has-depth");
      }
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );
  root.addEventListener("pointerout", (e) => {
    if (surface && !surface.contains(e.relatedTarget)) clear();
  });
  enabled.addEventListener("change", clear);
  window.addEventListener("blur", clear);
}
