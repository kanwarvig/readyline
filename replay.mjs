import { assessment, initialState, reduce } from "./engine.mjs";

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
      <figure class="rl-play-scene"><img data-r="image" alt=""><figcaption data-r="caption"></figcaption></figure>
      <span class="rl-play-day" data-r="day"></span><h3 data-r="heading"></h3><p data-r="description"></p>
    </section>
    <div class="rl-play-facts">
      <section><h4>Decision</h4><div class="rl-play-comparison"><span data-r="before"></span><span data-r="arrow" aria-hidden="true">→</span><strong data-r="after"></strong></div><p data-r="decision"></p></section>
      <section><h4>Scope evidence</h4><ul data-r="evidence"></ul></section>
    </div>
    <div class="rl-play-log"><span>Event log</span><strong data-r="log"></strong></div>
  </div>
  <footer class="rl-play-controls"><button type="button" data-r="back">← Back</button><button type="button" data-r="next"></button></footer>`;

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

  function show(index) {
    position = index;
    const step = steps[index],
      frame = frames[index],
      view = frame.view;
    markers.forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    el("day").textContent =
      (frame.day === 0 ? "Thursday" : "Friday") +
      " · Step " +
      (index + 1) +
      " of " +
      steps.length;
    const showHallway = index >= 2;
    el("image").src = showHallway ? "./hallway.jpg" : "./kitchen.jpg";
    el("caption").textContent = showHallway
      ? view.evidence.find((item) => item.id === "hallway")?.verified
        ? "Hallway · received"
        : "Hallway · retracted"
      : "Kitchen · received";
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
