// The demo models work-order closeout. Human approval covers that order only.
const HOMES = [
  {
    id: "maple", address: "142 Maple Avenue", city: "Raleigh, NC",
    owner: "Homes project manager", target: "Friday, 12:00 PM",
    scope: [{ id: "kitchen", label: "Kitchen flooring" }, { id: "hallway", label: "Hallway transition" }],
    independent: "Exterior photography",
  },
  {
    id: "cedar", address: "86 Cedar Lane", city: "Durham, NC",
    owner: "Homes project manager", target: "Friday, 3:00 PM",
    scope: [{ id: "entry", label: "Entry paint" }, { id: "trim", label: "Door trim" }],
    independent: "Exterior photography",
  },
  {
    id: "oak", address: "307 Oak Street", city: "Cary, NC",
    owner: "Homes project manager", target: "Monday, 10:00 AM",
    scope: [{ id: "bathroom", label: "Bathroom tile" }],
    independent: "Exterior photography",
  },
];

const DEFAULT_TEXT = {
  completion: "Contractor reported the assigned work complete.",
  "kitchen-photo": "Kitchen flooring photo supplied for this work order.",
  "hallway-photo": "Hallway transition photo supplied for this work order.",
  delay: "The vendor reports a material backorder. The repair cannot finish as scheduled.",
  resolved: "The vendor confirms materials arrived and the delay has been resolved.",
  "wrong-property": "Vendor correction: the previous update belonged to another property.",
  unclear: "An incoming update needs clarification before a decision.",
  approve: "Operator approved the work order after reviewing the current evidence.",
  "request-evidence": "Operator recorded a simulated request for missing photo evidence.",
  "next-day": "Simulation advanced one day.",
};

export function initialState() {
  const state = { version: 1, day: 0, homes: structuredClone(HOMES), events: [] };
  const seed = (homeId, type, text, scopeId) => {
    state.events.push({ id: homeId + "-" + (state.events.length + 1), homeId, type, text, day: 0, ...(scopeId ? { scopeId } : {}) });
  };
  seed("maple", "completion", "Flooring complete in the kitchen and adjoining hallway. Ready for review.");
  seed("maple", "kitchen-photo", "Completion photo received: finished kitchen flooring. Hallway is outside the frame.");
  seed("cedar", "completion", "Entry and trim repainted. Sending both completion photos.");
  seed("cedar", "photo", "Completion photo received: painted entry walls.", "entry");
  seed("cedar", "photo", "Completion photo received: finished door trim.", "trim");
  seed("oak", "delay", "Bathroom tile is on backorder. The vendor has not confirmed an arrival date.");
  return state;
}

const PHOTO_SCOPE = { "kitchen-photo": "kitchen", "hallway-photo": "hallway" };
const vendorEvent = e => ["completion", "photo", "kitchen-photo", "hallway-photo", "delay", "resolved", "unclear"].includes(e.type);
const isPhoto = e => e.type === "photo" || Object.hasOwn(PHOTO_SCOPE, e.type);

function factsFor(home, events) {
  const amendments = new Map();
  const retracted = new Set();
  for (const event of events) {
    if (event.type === "wrong-property") {
      retracted.add(event.targetId);
      amendments.set(event.targetId, { amendedBy: event.id, amendmentKind: "retracted" });
    }
  }
  const supersede = (previousId, nextId) => {
    if (previousId) amendments.set(previousId, { amendedBy: nextId, amendmentKind: "superseded" });
  };
  let completion = null, delay = null, clarification = null, approval = null;
  const photos = new Map();
  const pending = new Set();
  for (const event of events) {
    const { type } = event;
    // An approval belongs to its original evidence. Record the first update
    // that invalidated it, even if that update is itself corrected later.
    if (approval && (isPhoto(event) || ["completion", "delay", "unclear", "wrong-property", "approve"].includes(type))) {
      supersede(approval.id, event.id);
      approval = null;
    }
    // Receipt closed the request at the time. Later withdrawal of that photo
    // creates a new gap; it must not resurrect the already fulfilled request.
    if (isPhoto(event)) pending.delete(PHOTO_SCOPE[event.type] || event.scopeId);
    if (retracted.has(event.id)) continue;
    if (type === "request-evidence") {
      for (const id of event.scopeIds) pending.add(id);
    }
    if (type === "completion") {
      supersede(completion, event.id);
      completion = event.id;
    }
    if (isPhoto(event)) {
      const scopeId = PHOTO_SCOPE[type] || event.scopeId;
      supersede(photos.get(scopeId), event.id);
      photos.set(scopeId, event.id);
    }
    if (type === "unclear") clarification = event.id;
    if (type === "clarified") clarification = null;
    if (type === "delay") {
      delay = event.id;
      // New unfinished work supersedes prior completion evidence for this scope.
      supersede(completion, event.id);
      completion = null;
      if (event.scopeId) {
        supersede(photos.get(event.scopeId), event.id);
        photos.delete(event.scopeId);
        pending.delete(event.scopeId);
      } else {
        for (const id of photos.values()) supersede(id, event.id);
        photos.clear();
        pending.clear();
      }
    }
    if (type === "resolved") delay = null;
    if (type === "approve") approval = event;
  }
  const evidence = home.scope.map(item => ({
    ...item, verified: photos.has(item.id), sourceId: photos.get(item.id) || null,
  }));
  const basis = [completion, ...evidence.map(e => e.sourceId)];
  const allPresent = basis.every(Boolean) && !delay && !clarification;
  const approved = allPresent && approval && basis.every((id, i) => id === approval.basis?.[i]);
  const missing = evidence.filter(item => !item.verified);
  const pendingEvidenceIds = missing.filter(item => pending.has(item.id)).map(item => item.id);
  const requestable = delay || clarification ? [] : missing.filter(item => !pending.has(item.id));
  return { retracted, amendments, evidence, completion, delay, clarification, basis, allPresent, approved, pendingEvidenceIds, requestable };
}

export function assessment(state, homeId) {
  const home = state.homes.find(h => h.id === homeId);
  if (!home) throw new Error("Unknown home");
  const events = state.events.filter(e => e.homeId === homeId || e.type === "next-day");
  const { evidence, completion, delay, clarification, approved, allPresent, retracted, amendments, pendingEvidenceIds, requestable } = factsFor(home, events);
  const missing = evidence.filter(e => !e.verified).map(e => e.label.toLowerCase()).join(" and ");
  const status = delay ? "blocked" : approved ? "approved" : allPresent ? "ready" : "review";
  let title, summary, nextAction;
  if (delay) {
    title = "Material delay"; summary = "The vendor reported a delay. The work order needs a revised schedule.";
    nextAction = "Ask the vendor for an updated completion date and assess the impact on the listing target.";
  } else if (clarification) {
    title = "Clarify update"; summary = "An update needs a human interpretation before closeout.";
    nextAction = "Confirm the property, scope and meaning of the update with the vendor.";
  } else if (approved) {
    title = "Work order approved"; summary = "The operator signed off on the current evidence for this work order.";
    nextAction = "Share the verified work-order status with Listings for its separate readiness decision.";
  } else if (allPresent) {
    title = "Ready for QC"; summary = "Completion is reported and each scoped item has a simulated evidence record.";
    nextAction = "Review the evidence and approve the work order if the result meets the agreed scope.";
  } else if (missing) {
    title = "Missing evidence"; summary = "Awaiting completion evidence for " + missing + ".";
    nextAction = requestable.length
      ? "Request a completion photo showing " + requestable.map(item => item.label.toLowerCase()).join(" and ") + "."
      : "Review the requested evidence for " + missing + " when it arrives.";
  } else {
    title = "Completion unconfirmed"; summary = "The evidence is present, but the vendor has not confirmed completion.";
    nextAction = "Ask the vendor to confirm the work order is complete.";
  }
  return {
    status, title, summary, nextAction, owner: home.owner, deadline: home.target,
    continues: [home.independent], pauses: approved ? [] : ["Work-order sign-off"],
    canApprove: status === "ready", canRequestEvidence: requestable.length > 0, pendingEvidenceIds, evidence, day: state.day,
    trace: events.map(e => ({
      ...e,
      retracted: retracted.has(e.id),
      ...(amendments.get(e.id) || { amendedBy: null, amendmentKind: null }),
    })),
  };
}

function newId() { return globalThis.crypto.randomUUID(); }

export function reduce(state, incoming) {
  if (!incoming || typeof incoming !== "object") return state;
  const event = { ...incoming, id: incoming.id || newId(), day: state.day };
  if (state.events.some(e => e.id === event.id)) return state;
  if (event.type === "next-day") {
    return { ...state, day: state.day + 1, events: [...state.events, {
      id: event.id, type: event.type, homeId: null, day: state.day + 1, text: DEFAULT_TEXT["next-day"],
    }] };
  }
  const home = state.homes.find(h => h.id === event.homeId);
  if (!home || !(Object.hasOwn(DEFAULT_TEXT, event.type) || ["photo", "clarified"].includes(event.type))) return state;
  const scopeId = PHOTO_SCOPE[event.type] || event.scopeId;
  if ((isPhoto(event) || scopeId) && !home.scope.some(item => item.id === scopeId)) return state;
  const events = state.events.filter(e => e.homeId === home.id);
  const facts = factsFor(home, events);
  if (event.type === "request-evidence") {
    if (!facts.requestable.length) return state;
    event.scopeIds = facts.requestable.map(item => item.id);
    event.text = "Simulated request for completion evidence: " + facts.requestable.map(item => item.label).join(", ") + ".";
  }
  if (event.type === "wrong-property") {
    const candidates = events.filter(e => vendorEvent(e) && !facts.retracted.has(e.id));
    const target = event.targetId ? candidates.find(e => e.id === event.targetId) : candidates.at(-1);
    if (!target) return state;
    event.targetId = target.id;
  }
  if (event.type === "approve") {
    if (!facts.allPresent || facts.approved) return state;
    event.basis = facts.basis;
  }
  event.text = event.text || DEFAULT_TEXT[event.type] || (event.type === "clarified" ? "Operator clarified the vendor update." : "Completion photo supplied.");
  return { ...state, events: [...state.events, event] };
}

// Deliberately conservative, visible demo parser. Free text cannot grant approval.
export function interpret(text, homeId) {
  const raw = String(text || "").trim();
  const note = raw.toLowerCase().replace(/[’]/g, "'");
  const home = HOMES.find(h => h.id === homeId);
  const scopes = (home?.scope || []).filter(s => note.includes(s.id));
  let type = "unclear", scopeId;
  if (/\?|\b(if|maybe|possibly|probably|unless|might|unsure)\b|\b(not|never) (the |a )?(wrong|delayed|backordered)|\b(no|without) (a )?(delay|backorder)/.test(note)) {
    type = "unclear";
  } else if (/wrong (property|house|address)|belong(?:s|ed)? to another (property|house)/.test(note)) {
    type = "wrong-property";
  } else if (/no longer (?:on )?backorder|delay (?:is )?resolved|materials (?:have )?arrived/.test(note)) {
    type = "resolved";
  } else if (/backorder|on hold|(?:is |are |been )delayed|won't arrive|will be late/.test(note)) {
    type = "delay";
    if (scopes.length === 1) scopeId = scopes[0].id;
  } else if (/\?|\b(no|not|missing|need|needs|requested|awaiting|pending|without|cannot|unclear)\b|n't\b/.test(note)) {
    type = "unclear";
  } else if (/^(?:work|work order|all work|all repairs|flooring|the work) (?:is |are )?(?:complete|completed|finished|done)[.!]?$/.test(note)) {
    type = "completion";
  }
  return { id: newId(), homeId, type, text: raw, ...(scopeId ? { scopeId } : {}) };
}
