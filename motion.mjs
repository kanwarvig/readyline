// Coordinates are measured on a fixed hit area. Only the visual layers move.
export function attachPointerDepth(root) {
  const enabled = matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  let surface,
    face,
    glint,
    photo,
    frame = 0,
    x = 0,
    y = 0;

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const layer of [face, glint, photo])
      layer?.style.removeProperty("transform");
    surface?.classList.remove("has-depth");
    surface = face = glint = photo = undefined;
  }

  function paint() {
    frame = 0;
    if (!surface?.isConnected) return clear();
    const rect = surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return clear();
    const nx = Math.max(
      -1,
      Math.min(1, (2 * (x - rect.left)) / rect.width - 1),
    );
    const ny = Math.max(
      -1,
      Math.min(1, (2 * (y - rect.top)) / rect.height - 1),
    );
    if (face) {
      face.style.transform = `perspective(760px) translateY(-4px) rotateX(${-ny * 7}deg) rotateY(${nx * 4}deg)`;
    }
    if (photo) {
      photo.style.transform = `perspective(1100px) translate3d(${-nx * 10}px,${-ny * 7}px,0) rotateX(${-ny * 3}deg) rotateY(${nx * 3}deg) scale(1.13)`;
    }
    if (glint)
      glint.style.transform = `translate3d(${nx * 28}%,${ny * 18}%,0) rotate(-18deg)`;
  }

  root.addEventListener(
    "pointermove",
    (event) => {
      if (!enabled.matches || event.pointerType !== "mouse") return;
      const next = event.target.closest(
        ".portfolio-hit,.rl-hero,.rl-preview,.library-photo,.rl-map-fixture",
      );
      if (!next) {
        if (surface) clear();
        return;
      }
      if (next !== surface) {
        clear();
        surface = next;
        face = next.querySelector(".portfolio-property");
        photo = next.querySelector("img");
        glint = next.querySelector(".photo-glint");
        next.classList.add("has-depth");
      }
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );
  root.addEventListener("pointerout", (event) => {
    if (surface && !surface.contains(event.relatedTarget)) clear();
  });
  root.addEventListener("pointercancel", clear);
  window.addEventListener("blur", clear);
  window.addEventListener("scroll", clear, { passive: true, capture: true });
  enabled.addEventListener("change", clear);
}
