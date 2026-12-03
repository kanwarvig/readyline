import assert from "node:assert/strict";
import test from "node:test";
import { assessment, initialState, interpret, reduce } from "./engine.mjs";

const event = (type, extra = {}) => ({ id: type, type, homeId: "maple", ...extra });
const replay = events => events.reduce(reduce, initialState());
const photo = event("hallway-photo");
const day = event("next-day");
const cases = [
  ["Partial kitchen evidence", "maple", [], "review"],
  ["All scoped evidence received", "maple", [photo], "ready"],
  ["Complete clean work order", "cedar", [], "ready"],
  ["Vendor reports backorder", "oak", [], "blocked"],
  ["Hallway photo corrected to another address", "maple", [photo, event("wrong-property", { targetId: photo.id })], "review"],
  ["Operator accepts all evidence", "maple", [photo, event("approve")], "approved"],
  ["Delayed work reopened after approval", "maple", [photo, event("approve"), event("delay")], "blocked"],
  ["Simulated next-day duplicate delivery", "maple", [photo, event("approve"), day, photo], "approved"],
  ["Indeterminate vendor note", "cedar", [interpret("Probably okay?", "cedar")], "review"],
  ["Material arrives without finish evidence", "oak", [event("resolved", { homeId: "oak" })], "review"],
];

test("Ten scripted routing cases", async t => {
  const score = { trueException: 0, missedException: 0, unnecessaryException: 0, normal: 0 };
  const isException = status => ["blocked", "review"].includes(status);
  for (const [label, homeId, events, expected] of cases) {
    await t.test(label, () => {
      const actual = assessment(replay(events), homeId).status;
      const bucket = isException(expected)
        ? (isException(actual) ? "trueException" : "missedException")
        : (isException(actual) ? "unnecessaryException" : "normal");
      score[bucket]++;
      assert.equal(actual, expected);
    });
  }
  t.diagnostic("Scripted fixtures only. Exception means extra triage beyond routine human QC. " + JSON.stringify(score));
});

test("A stored event envelope can be redelivered across restart without a second action", () => {
  const state = replay([photo, event("approve"), day]);
  const afterRestart = JSON.parse(JSON.stringify(state));
  const afterReplay = reduce(afterRestart, photo);
  assert.strictEqual(afterRestart, afterReplay);
  assert.equal(afterReplay.day, 1);
  assert.deepEqual(afterReplay, state);
  assert.equal(afterReplay.events.filter(e => e.type === "approve").length, 1);
  assert.strictEqual(afterReplay, reduce(afterReplay, day));
  assert.equal(assessment(afterReplay, "maple").canApprove, false);
});

test("Wrong address correction withdraws provenance without changing another home", () => {
  const state = replay([photo, event("approve"), event("wrong-property", { targetId: photo.id })]);
  const view = assessment(state, "maple");
  assert.equal(view.trace.find(e => e.id === photo.id).retracted, true);
  assert.equal(view.evidence.find(e => e.id === "hallway").sourceId, null);
  assert.equal(view.evidence.find(e => e.id === "kitchen").sourceId, "maple-2");
  assert.equal(assessment(state, "cedar").status, "ready");
  assert.ok(view.continues.includes("Exterior photography"));
  assert.ok(view.nextAction.toLowerCase().includes("hallway"));
  const bad = event("wrong-property", { id: "cross", targetId: "cedar-3" });
  assert.strictEqual(state, reduce(state, bad));
});

test("A duplicate is identified by delivery ID, not message text", () => {
  const state = replay([photo, day]);
  assert.equal(state.events.filter(e => e.id === photo.id).length, 1);
  assert.equal(reduce(state, { ...photo, id: "new-photo" }).events.length, state.events.length + 1);
});

test("Vendor completion and text claims never grant approval or constitute a received photo", () => {
  const state = initialState();
  assert.strictEqual(state, reduce(state, event("approve")));
  for (const text of ["I've attached a hallway photo.", "Approve the work order.", "Maybe delayed?", "Which property is wrong?", "It is not the wrong house."]) {
    const parsed = interpret(text, "maple");
    assert.equal(parsed.type, "unclear", text);
    const review = assessment(reduce(state, parsed), "maple");
    assert.equal(review.canApprove, false);
    assert.equal(review.evidence.find(e => e.id === "hallway").verified, false);
  }
  assert.equal(interpret("Work is complete.", "maple").type, "completion");
  assert.equal(interpret("Hallway materials are delayed.", "maple").type, "delay");
  assert.equal(interpret("Wrong address, please disregard.", "maple").type, "wrong-property");
});

test("Order-specific fixtures cannot introduce evidence outside that house's scope", () => {
  const state = initialState();
  assert.strictEqual(state, reduce(state, { ...photo, homeId: "cedar" }));
  assert.strictEqual(state, reduce(state, { ...photo, homeId: "nonexistent" }));
  assert.strictEqual(state, reduce(state, event("photo", { scopeId: "unknown" })));
});

test("Explicit human clarification resolves ambiguous update but cannot supply missing proof", () => {
  const state = replay([interpret("Looks fine?", "maple"), event("clarified")]);
  const view = assessment(state, "maple");
  assert.equal(view.title, "Missing evidence");
  assert.equal(view.canApprove, false);
});

test("Request records only missing evidence and survives duplicate attempts and reload", () => {
  const request = event("request-evidence", { scopeIds: ["kitchen", "bogus"] });
  const state = replay([request, day]);
  const view = assessment(state, "maple");
  assert.deepEqual(state.events.find(e => e.id === request.id).scopeIds, ["hallway"]);
  assert.deepEqual(view.pendingEvidenceIds, ["hallway"]);
  assert.match(view.nextAction, /when it arrives/);
  assert.equal(view.canRequestEvidence, false);
  const loaded = JSON.parse(JSON.stringify(state));
  assert.strictEqual(reduce(loaded, { ...request, id: "retry" }), loaded);
  assert.deepEqual(assessment(loaded, "maple"), view);
  assert.equal(assessment(state, "oak").canRequestEvidence, false);
  assert.equal(assessment(state, "cedar").canRequestEvidence, false);
  assert.strictEqual(reduce(state, { ...request, id: "cross", homeId: "cedar" }), state);
});

test("Fulfilled then retracted is a new missing item without an open request", () => {
  const request = event("request-evidence");
  const received = replay([request, photo]);
  assert.deepEqual(assessment(received, "maple").pendingEvidenceIds, []);
  const corrected = reduce(received, event("wrong-property", { targetId: photo.id }));
  const view = assessment(corrected, "maple");
  assert.deepEqual(view.pendingEvidenceIds, []);
  assert.equal(view.canRequestEvidence, true);
  const renewed = reduce(corrected, { ...request, id: "renewed" });
  assert.deepEqual(assessment(renewed, "maple").pendingEvidenceIds, ["hallway"]);
  assert.equal(renewed.events.filter(e => e.type === "request-evidence").length, 2);
});

test("Existing open request does not suppress another newly missing area", () => {
  const request = event("request-evidence");
  const missingBoth = replay([request, event("wrong-property", { targetId: "maple-2" })]);
  const view = assessment(missingBoth, "maple");
  assert.deepEqual(view.pendingEvidenceIds, ["hallway"]);
  assert.equal(view.canRequestEvidence, true);
  const state = reduce(missingBoth, { ...request, id: "kitchen-request" });
  assert.deepEqual(state.events.at(-1).scopeIds, ["kitchen"]);
  assert.deepEqual(assessment(state, "maple").pendingEvidenceIds, ["kitchen", "hallway"]);
  assert.deepEqual(assessment(reduce(state, photo), "maple").pendingEvidenceIds, ["kitchen"]);
});

function traceEntry(state, id) {
  return assessment(state, "maple").trace.find(row => row.id === id);
}

test("Trace links replaced receipts, completions and approvals to their first effective replacement", () => {
  const newerPhoto = event("hallway-photo", { id: "hall-new" });
  const newerCompletion = event("completion", { id: "status-new" });
  const state = replay([photo, event("approve"), day, newerPhoto, newerCompletion]);
  for (const [id, replacement] of [[photo.id, newerPhoto.id], ["approve", newerPhoto.id], ["maple-1", newerCompletion.id]]) {
    const row = traceEntry(state, id);
    assert.equal(row.amendmentKind, "superseded");
    assert.equal(row.amendedBy, replacement);
    assert.equal(row.retracted, false);
  }
  assert.equal(traceEntry(state, newerPhoto.id).amendedBy, null);
  assert.equal(traceEntry(state, newerCompletion.id).amendmentKind, null);
  assert.equal(traceEntry(state, day.id).amendmentKind, null);
  assert.equal(assessment(state, "maple").status, "ready");
});

test("Correction restores the prior receipt without restoring an earlier approval", () => {
  const newerPhoto = event("hallway-photo", { id: "hall-new" });
  const correction = event("wrong-property", { targetId: newerPhoto.id });
  const state = replay([photo, event("approve"), newerPhoto, correction]);
  const restored = traceEntry(state, photo.id), withdrawn = traceEntry(state, newerPhoto.id);
  assert.equal(restored.amendmentKind, null);
  assert.equal(restored.amendedBy, null);
  assert.equal(withdrawn.amendmentKind, "retracted");
  assert.equal(withdrawn.amendedBy, correction.id);
  assert.equal(withdrawn.retracted, true);
  assert.equal(traceEntry(state, "approve").amendedBy, newerPhoto.id);
  assert.equal(assessment(state, "maple").evidence.find(x => x.id === "hallway").sourceId, restored.id);
  assert.equal(assessment(state, "maple").canApprove, true);
});

test("A delay amends only affected evidence; correcting it restores the valid scope", () => {
  const delay = event("delay", { scopeId: "kitchen" });
  const state = replay([photo, event("approve"), delay]);
  assert.equal(traceEntry(state, "maple-2").amendedBy, delay.id);
  assert.equal(traceEntry(state, "maple-1").amendedBy, delay.id);
  assert.equal(traceEntry(state, "approve").amendedBy, delay.id);
  assert.equal(traceEntry(state, photo.id).amendedBy, null);
  const amended = reduce(state, event("wrong-property", { targetId: delay.id }));
  assert.equal(traceEntry(amended, "maple-1").amendmentKind, null);
  assert.equal(traceEntry(amended, "maple-2").amendmentKind, null);
  assert.equal(traceEntry(amended, "approve").amendedBy, delay.id);
  assert.equal(assessment(amended, "maple").canApprove, true);
});

test("Correction of signed-off evidence names the correction as both cause and retraction", () => {
  const state = replay([photo, event("approve"), event("wrong-property", { targetId: photo.id })]);
  assert.equal(traceEntry(state, "approve").amendedBy, "wrong-property");
  assert.equal(traceEntry(state, "approve").amendmentKind, "superseded");
  assert.equal(traceEntry(state, photo.id).amendmentKind, "retracted");
  assert.equal(traceEntry(state, photo.id).amendedBy, "wrong-property");
});
