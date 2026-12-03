const definitions = [
  {
    name: "property",
    host: ".portfolio-queue-list",
    target: '.portfolio-hit[aria-pressed="true"] .portfolio-property',
    key: ".portfolio-hit",
    attribute: "home",
  },
  {
    name: "tab",
    host: ".rl-tabs",
    target: '.rl-tabs button[aria-pressed="true"]',
    key: "button",
    attribute: "view",
  },
];
const rails = new Map();
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let resizeObserver;

function rect(element) {
  if (!element || !element.getClientRects().length) return null;
  const r = element.getBoundingClientRect();
  return r.width && r.height ? r : null;
}
function relativeRect(element, host) {
  const r = rect(element),
    h = rect(host);
  return r && h
    ? {
        left: r.left - h.left + host.scrollLeft,
        top: r.top - h.top + host.scrollTop,
        width: r.width,
        height: r.height,
      }
    : null;
}
function cancel(rail) {
  rail.getAnimations().forEach((animation) => animation.cancel());
}
motionPreference.addEventListener("change", (event) => {
  if (event.matches) for (const rail of rails.values()) cancel(rail);
});

// Preserve the currently displayed, potentially interrupted position in host coordinates.
export function captureRails() {
  return Object.fromEntries(
    definitions.map(({ name, host: selector, target, key, attribute }) => {
      const host = document.querySelector(selector);
      const selected = host?.querySelector(target);
      return [
        name,
        {
          rect: host && relativeRect(rails.get(name), host),
          value: selected?.closest(key)?.dataset[attribute],
          horizontal:
            name === "tab" || !window.matchMedia("(min-width: 1200px)").matches,
        },
      ];
    }),
  );
}
function placeRail(host, target, rail, name) {
  const t = relativeRect(target, host);
  if (!t) return;
  const horizontal =
    name === "tab" || !window.matchMedia("(min-width: 1200px)").matches;
  Object.assign(
    rail.style,
    horizontal
      ? {
          left: `${t.left}px`,
          top: `${t.top + t.height - 3}px`,
          width: `${t.width}px`,
          height: "3px",
        }
      : {
          left: `${t.left}px`,
          top: `${t.top}px`,
          width: "3px",
          height: `${t.height}px`,
        },
  );
}
function realign() {
  for (const { name, host: selector, target: targetSelector } of definitions) {
    const host = document.querySelector(selector),
      target = host?.querySelector(targetSelector),
      rail = rails.get(name);
    if (host && target && rail?.parentElement === host) {
      cancel(rail);
      placeRail(host, target, rail, name);
    }
  }
}
window.addEventListener("resize", realign);
document.fonts?.addEventListener("loadingdone", realign);

export function syncRails(snapshot = {}, animate = true) {
  resizeObserver?.disconnect();
  const sizes = new WeakMap();
  resizeObserver =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver((entries) => {
          let changed = false;
          for (const entry of entries) {
            const old = sizes.get(entry.target),
              next = [entry.contentRect.width, entry.contentRect.height];
            sizes.set(entry.target, next);
            if (old && (old[0] !== next[0] || old[1] !== next[1]))
              changed = true;
          }
          if (changed) realign();
        });
  for (const {
    name,
    host: selector,
    target: targetSelector,
    key,
    attribute,
  } of definitions) {
    const host = document.querySelector(selector),
      target = host?.querySelector(targetSelector);
    if (!host || !rect(target)) continue;
    let rail = rails.get(name);
    if (!rail) {
      rail = document.createElement(name === "property" ? "li" : "span");
      rail.className = `selection-rail selection-rail--${name}`;
      rail.setAttribute("aria-hidden", "true");
      rails.set(name, rail);
    }
    cancel(rail);
    host.append(rail);
    host.classList.add("has-selection-rail");
    placeRail(host, target, rail, name);
    const previous = snapshot[name],
      end = relativeRect(rail, host);
    const value = target.closest(key)?.dataset[attribute];
    const horizontal =
      name === "tab" || !window.matchMedia("(min-width: 1200px)").matches;
    if (
      animate &&
      !motionPreference.matches &&
      previous?.rect &&
      previous.value !== value &&
      previous.horizontal === horizontal &&
      end &&
      rail.animate
    ) {
      const start = previous.rect;
      const styles = getComputedStyle(document.documentElement);
      const durationValue = styles.getPropertyValue("--motion-view").trim();
      const duration = durationValue.endsWith("ms")
        ? parseFloat(durationValue)
        : parseFloat(durationValue) * 1000;
      rail.animate(
        [
          {
            transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})`,
          },
          { transform: "translate(0, 0) scale(1, 1)" },
        ],
        {
          duration: Number.isFinite(duration) ? duration : 320,
          easing: styles.getPropertyValue("--ease-out").trim() || "ease-out",
        },
      );
    }
    resizeObserver?.observe(host);
    resizeObserver?.observe(target);
  }
}
