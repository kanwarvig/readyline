// Measure on the stationary hit area and move only decorative image layers.
export function attachPointerDepth(root) {
  if (navigator.maxTouchPoints > 0) return;
  const enabled = matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  const selector =
    ".portfolio-hit,.rl-hero,.rl-preview,.journal-photo,.rl-map-fixture,.rl-replay-negative";
  const states = new Map();
  let active = null;
  let frame = 0;
  let lastTime = 0;

  function reset(state) {
    state.photo?.style.removeProperty("transform");
    state.glint?.style.removeProperty("transform");
    state.surface.classList.remove("has-depth");
    states.delete(state.surface);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = lastTime = 0;
    for (const state of states.values()) reset(state);
    active = null;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  // Exact critically damped spring step, clamped at its target so a change of
  // direction cannot carry the layer past the pointer or its resting position.
  function step(axis, target, dt) {
    const omega = 52; // Settles a full-depth hover in about 200 ms.
    const offset = axis.value - target;
    const c = axis.velocity + omega * offset;
    const decay = Math.exp(-omega * dt);
    const next = target + (offset + c * dt) * decay;
    const velocity = (axis.velocity - omega * c * dt) * decay;
    if ((offset > 0 && next < target) || (offset < 0 && next > target)) {
      axis.value = target;
      axis.velocity = 0;
    } else {
      axis.value = next;
      axis.velocity = velocity;
    }
    if (
      Math.abs(axis.value - target) < 0.001 &&
      Math.abs(axis.velocity) < 0.05
    ) {
      axis.value = target;
      axis.velocity = 0;
    }
    return axis.value !== target || axis.velocity !== 0;
  }

  function tick(time) {
    frame = 0;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60;
    lastTime = time;
    let moving = false;
    for (const state of states.values()) {
      if (!state.surface.isConnected) {
        reset(state);
        if (active === state) active = null;
        continue;
      }
      const xMoving = step(state.x, state.targetX, dt);
      const yMoving = step(state.y, state.targetY, dt);
      const depthMoving = step(state.depth, state.targetDepth, dt);
      const x = state.x.value,
        y = state.y.value,
        depth = state.depth.value;
      if (state.glint) {
        // Limit the tilt across both axes, including at diagonal corners.
        const degrees = 4 / Math.max(1, Math.hypot(x, y));
        state.photo.style.transform = `perspective(1000px) rotateX(${-y * degrees}deg) rotateY(${x * degrees}deg) scale(${1 + depth * 0.06})`;
        state.glint.style.transform = `translate3d(${x * 50}%, ${y * 50}%, 0)`;
      } else if (state.photo) {
        state.photo.style.transform = `perspective(1100px) translate3d(${-x * 10}px,${-y * 7}px,0) rotateX(${-y * 3}deg) rotateY(${x * 3}deg) scale(${1 + depth * 0.13})`;
      }
      if (!state.targetDepth && !xMoving && !yMoving && !depthMoving)
        reset(state);
      else moving ||= xMoving || yMoving || depthMoving;
    }
    if (moving) schedule();
    else lastTime = 0;
  }

  function release() {
    if (!active) return;
    active.targetX = active.targetY = active.targetDepth = 0;
    active.surface.classList.remove("has-depth");
    active = null;
    schedule();
  }

  root.addEventListener(
    "pointermove",
    (event) => {
      if (!enabled.matches || event.pointerType !== "mouse") return;
      const surface = event.target.closest?.(selector);
      if (!surface || !root.contains(surface)) return release();
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return release();
      if (active?.surface !== surface) {
        release();
        let state = states.get(surface);
        if (!state) {
          const axis = () => ({ value: 0, velocity: 0 });
          state = {
            surface,
            photo: surface.querySelector("img"),
            glint: surface.querySelector(".photo-glint"),
            x: axis(),
            y: axis(),
            depth: axis(),
            targetX: 0,
            targetY: 0,
            targetDepth: 0,
          };
          states.set(surface, state);
        }
        active = state;
        surface.classList.add("has-depth");
      }
      active.targetX = Math.max(
        -1,
        Math.min(1, (2 * (event.clientX - rect.left)) / rect.width - 1),
      );
      active.targetY = Math.max(
        -1,
        Math.min(1, (2 * (event.clientY - rect.top)) / rect.height - 1),
      );
      active.targetDepth = 1;
      schedule();
    },
    { passive: true },
  );
  root.addEventListener("pointerout", (event) => {
    if (active && !active.surface.contains(event.relatedTarget)) release();
  });
  root.addEventListener("pointercancel", release);
  window.addEventListener("blur", release);
  window.addEventListener("scroll", release, { passive: true, capture: true });
  enabled.addEventListener("change", clear);
}
