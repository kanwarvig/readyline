import { assessment, initialState, reduce } from "./engine.mjs";

import { dayLabel, eventTitles } from "./ui.mjs";

const house = "maple";
const event = (id, type, details = {}) => ({
  homeId: house,
  id,
  type,
  ...details,
});
const hallway = event("walk-photo", "hallway-photo");
const steps = [
  {
    short: "Gap",
    heading: "The report says complete. One photo is missing.",
    description:
      "The work order covers the kitchen and hallway. The contractor reported both complete, but the only evidence shows the kitchen.",
    action: "Request the hallway photo",
  },
  {
    short: "Request",
    heading: "One request goes on record.",
    description:
      "The operator records a simulated request for the hallway transition. A second request is suppressed while the first is pending.",
    apply: (state) => reduce(state, event("walk-request", "request-evidence")),
    action: "Receive hallway photo",
  },
  {
    short: "Receipt",
    heading: "The missing evidence arrives.",
    description:
      "The simulated vendor receipt now covers the hallway. Both scoped items have evidence, so the operator can review the order.",
    apply: (state) => reduce(state, hallway),
    action: "Approve the work order",
  },
  {
    short: "Approval",
    heading: "The operator signs off.",
    description:
      "Approval records the evidence used for this work order. The final home-listing decision belongs to Listings.",
    apply: (state) => reduce(state, event("walk-approve", "approve")),
    action: "Receive Friday’s correction",
  },
  {
    short: "Correction",
    heading: "Friday brings a different address.",
    description:
      "The vendor says the hallway photo was for another home. After an overnight restart, the correction withdraws that receipt and reopens the order.",
    apply: (state) => {
      const persisted = reduce(state, event("walk-friday", "next-day"));
      return reduce(
        JSON.parse(JSON.stringify(persisted)),
        event("walk-correction", "wrong-property", { targetId: hallway.id }),
      );
    },
    action: "Replay the original receipt",
  },
  {
    short: "Replay",
    heading: "A duplicate cannot restore the approval.",
    description:
      "The original hallway receipt arrives again with the same delivery ID. The decision engine ignores it. The operator still needs valid evidence for this address.",
    apply: (state) => reduce(state, hallway),
    action: "Run again",
  },
];

function makeFrames() {
  const frames = [];
  let state = initialState();
  for (const step of steps) {
    const previous = state;
    if (step.apply) state = step.apply(state);
    frames.push({
      view: assessment(state, house),
      before: assessment(previous, house),
      added: state.events.length - previous.events.length,
      day: state.day,
    });
  }
  return frames;
}

const sections = `
  <div class="rl-play-top"><span class="rl-play-product">Readyline <span>/ Case replay</span></span><button type="button" data-r="close" aria-label="Close case replay">×</button></div>
  <div class="rl-play-body">
    <h2 id="rl-walk-name">Follow a flooring work order</h2>
    <p class="rl-play-address">142 Maple Avenue · Raleigh, NC · Fictional case</p>
    <nav class="rl-play-steps" aria-label="Case replay steps"></nav>
    <section class="rl-play-story" aria-live="polite" aria-atomic="true">
      <figure class="rl-play-scene"><div class="rl-replay-print" data-r="print"><div class="rl-replay-negative"><img data-r="image" alt=""><i class="photo-glint" aria-hidden="true"></i></div></div><figcaption data-r="caption"></figcaption></figure>
      <span class="rl-play-day" data-r="day"></span><h3 data-r="heading"></h3><p data-r="description"></p>
    </section>
    <section class="rl-play-register" aria-labelledby="replay-ledger-heading">
      <div class="rl-play-log"><h4 id="replay-ledger-heading">Event ledger</h4><strong data-r="log"></strong></div>
      <ol data-r="ledger" class="replay-entries" aria-labelledby="replay-ledger-heading"></ol>
    </section>
    <div class="rl-play-facts">
      <section><h4>Decision</h4><div class="rl-play-comparison"><span data-r="before"></span><span data-r="arrow" aria-hidden="true">→</span><strong data-r="after"></strong></div><p data-r="decision"></p></section>
      <section><h4>Scope evidence</h4><ul data-r="evidence"></ul></section>
    </div>
  </div>
  <footer class="rl-play-controls"><button type="button" data-r="back">← Back</button><button type="button" data-r="next"></button></footer>`;

// Keep evidence identity stable so its amendment is drawn on the original entry.
function updateLedger(list, trace, forward) {
  const motion =
    forward && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const easing = getComputedStyle(list).getPropertyValue("--ease-out").trim();
  const timing = { duration: 320, easing };
  const previous = new Map();
  const listTop = list.getBoundingClientRect().top;
  for (const row of list.children) {
    previous.set(row.dataset.eventId, {
      row,
      top: row.getBoundingClientRect().top - listTop,
      standing: row.dataset.standing,
    });
  }
  const ids = new Set(trace.map((event) => event.id));
  for (const [id, { row }] of previous) {
    if (!ids.has(id)) row.remove();
    else if (!forward)
      row
        .getAnimations({ subtree: true })
        .forEach((animation) => animation.cancel());
  }

  // Prepending in chronological order leaves the latest receipt at the top.
  for (const event of trace) {
    const old = previous.get(event.id);
    const row = old?.row || document.createElement("li");
    if (!old) {
      row.dataset.eventId = event.id;
      row.innerHTML =
        '<span class="replay-wash" aria-hidden="true"></span><span class="replay-day"></span><span class="replay-title"><span class="replay-ink" aria-hidden="true"></span></span><span class="replay-standing"></span>';
      row.querySelector(".replay-day").textContent = dayLabel(event.day);
      const title =
        {
          "kitchen-photo": "Kitchen photo received",
          "hallway-photo": "Hallway photo received",
        }[event.type] || eventTitles[event.type];
      row
        .querySelector(".replay-title")
        .prepend(document.createTextNode(title));
      list.prepend(row);
    }
    const standing = event.amendmentKind || "";
    row.dataset.standing = standing;
    row.querySelector(".replay-standing").textContent =
      standing === "retracted"
        ? "Retracted"
        : standing === "superseded"
          ? "Superseded"
          : "";
    if (motion && !old) {
      row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing });
      row
        .querySelector(".replay-wash")
        .animate(
          [{ opacity: 0 }, { opacity: 0.11, offset: 0.3 }, { opacity: 0 }],
          timing,
        );
    }
    if (motion && standing && standing !== old?.standing) {
      row
        .querySelector(".replay-ink")
        .animate(
          [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          timing,
        );
    }
  }

  if (!motion || trace.every((event) => previous.has(event.id))) return;
  const newTop = list.getBoundingClientRect().top;
  for (const { row, top } of previous.values()) {
    if (!row.isConnected) continue;
    row
      .getAnimations()
      .filter((a) => a.id === "ledger-shift")
      .forEach((a) => a.cancel());
    const delta = top - (row.getBoundingClientRect().top - newTop);
    if (Math.abs(delta) > 0.25)
      row.animate(
        [
          { transform: `translateY(${delta}px)` },
          { transform: "translateY(0)" },
        ],
        { ...timing, id: "ledger-shift" },
      );
  }
}

export function setupReplay() {
  if (document.getElementById("rl-case-replay")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "rl-case-replay";
  dialog.className = "rl-play";
  dialog.setAttribute("aria-labelledby", "rl-walk-name");
  dialog.innerHTML = sections;
  document.body.append(dialog);
  const el = (name) => dialog.querySelector('[data-r="' + name + '"]');
  const nav = dialog.querySelector("nav");
  let frames = [],
    position = 0,
    launcher = null;

  const markers = steps.map((step, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = step.short;
    button.setAttribute(
      "aria-label",
      "Step " + (index + 1) + " of " + steps.length + ": " + step.short,
    );
    button.addEventListener("click", () => show(index));
    nav.append(button);
    return button;
  });

  const indicator = document.createElement("span");
  indicator.className = "rl-play-step-indicator";
  indicator.setAttribute("aria-hidden", "true");
  nav.append(indicator);

  function placeIndicator(animate = true) {
    if (!dialog.open) return;
    const target = markers[position];
    indicator.classList.toggle("is-instant", !animate);
    indicator.style.width = `${target.offsetWidth}px`;
    indicator.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`;
    indicator.hidden = false;
  }
  indicator.hidden = true;
  new ResizeObserver(() => placeIndicator(false)).observe(nav);

  const ledger = el("ledger");
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
    "change",
    (event) => {
      if (event.matches) {
        el("print")
          .getAnimations()
          .forEach((animation) => animation.cancel());
        ledger
          .getAnimations({ subtree: true })
          .forEach((animation) => animation.cancel());
      }
    },
  );

  function show(index) {
    const forward = dialog.open && index > position;
    position = index;
    const step = steps[index],
      frame = frames[index],
      view = frame.view;
    markers.forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    placeIndicator();
    el("day").textContent =
      (frame.day === 0 ? "Thursday" : "Friday") +
      " · Step " +
      (index + 1) +
      " of " +
      steps.length;
    const photo = index >= 2 ? "hallway" : "kitchen";
    const received = view.evidence.find((item) => item.id === photo)?.verified;
    const print = el("print");
    const receiptState = photo + (received ? "-received" : "-retracted");
    if (print.dataset.receipt !== receiptState) {
      print.dataset.receipt = receiptState;
      print.getAnimations().forEach((animation) => animation.cancel());
      el("image").src = "./" + photo + ".jpg";
      el("caption").textContent =
        (photo === "hallway" ? "Hallway" : "Kitchen") +
        (received ? " · received" : " · retracted");
      if (
        dialog.open &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const spatial =
          navigator.maxTouchPoints === 0 &&
          matchMedia("(hover: hover) and (pointer: fine)").matches;
        const start = spatial
          ? `perspective(1000px) translate3d(0, 6px, 12px) rotateY(${forward ? -4 : 4}deg)`
          : "translateY(6px)";
        print.animate(
          [
            { opacity: 0, transform: start },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 320,
            easing: getComputedStyle(print)
              .getPropertyValue("--ease-out")
              .trim(),
          },
        );
      }
    }
    el("heading").textContent = step.heading;
    el("description").textContent = step.description;
    const decisionChanged = frame.before.title !== view.title;
    el("before").hidden = el("arrow").hidden = !decisionChanged;
    el("before").textContent = frame.before.title;
    el("after").textContent = view.title;
    el("after").dataset.status = view.status;
    el("decision").textContent = view.nextAction;
    const list = el("evidence");
    list.replaceChildren();
    for (const item of view.evidence) {
      const row = document.createElement("li"),
        label = document.createElement("span"),
        status = document.createElement("strong");
      label.textContent = item.label;
      status.textContent = item.verified
        ? "Received"
        : view.pendingEvidenceIds.includes(item.id)
          ? "Requested"
          : "Missing";
      status.dataset.verified = String(item.verified);
      row.append(label, status);
      list.append(row);
    }
    updateLedger(ledger, view.trace, forward);
    el("log").textContent =
      view.trace.length +
      " entries · " +
      (index === 0 ? "Initial case" : frame.added + " new");
    el("back").disabled = index === 0;
    el("next").textContent =
      step.action + (index === steps.length - 1 ? " ↻" : " →");
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest?.("#launch-replay");
    if (!trigger || dialog.open) return;
    launcher = trigger;
    frames = makeFrames();
    show(0);
    dialog.showModal();
    placeIndicator(false);
    el("next").focus({ preventScroll: true });
  });
  el("close").addEventListener("click", () => dialog.close());
  el("back").addEventListener("click", () => show(Math.max(position - 1, 0)));
  el("next").addEventListener("click", () =>
    show((position + 1) % steps.length),
  );
  dialog.addEventListener("close", () =>
    launcher?.focus({ preventScroll: true }),
  );
}
