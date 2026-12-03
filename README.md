# Readyline

[Try the live simulator](https://kanwarvig.github.io/readyline/) · [Replay the six-step case](https://kanwarvig.github.io/readyline/#replay) · [Open the interactive Maple inspection](https://kanwarvig.github.io/readyline/#inspect/maple)

[![Renovation desk showing the selected property, outstanding decision, and interactive floor plan](assets/workspace-preview.webp)](https://kanwarvig.github.io/readyline/)

A contractor says a flooring job is finished. The work order includes a kitchen and a hallway, but the completion photo only covers the kitchen. What should the operator approve?

Readyline is an independent portfolio project about repair closeout. Three fictional homes have different evidence and deadlines. An event log connects vendor notes, scope-specific evidence, corrections and human approval. The simulation records a work-order decision; a separate Listings team would decide whether to list the home.

## Try the two-minute case

1. Open Maple’s scope map, select the hallway, and compare the contractor's completion claim with the two items in the agreed scope.
2. Log the outstanding evidence request, then supply the simulated hallway evidence. Review the evidence and approve the work order.
3. Enter a correction that the last vendor update was for the wrong property. See which evidence and approval are now invalid.
4. Advance the simulation a day and reload. The decision history survives in the same browser. Replay a delivery to check that the event is recorded only once.

The demo stores scenario data in browser local storage. The clock is simulated and advances on demand. All properties and work orders are fictional. Property portraits are generated fictional exteriors. The two Maple completion images are synthetic illustrations of supplied evidence. Scope associations are fixture metadata; the program does not inspect pixels or certify repair quality.

## How it works

- **Interpretation:** The public demo uses a conservative, deterministic message parser. Unknown or ambiguous messages request clarification. Vendor text cannot grant approval or create an evidence attachment.
- **Decision:** An event reducer evaluates the record for one property. Completion, scope-specific evidence, unresolved exceptions and a human decision all matter. Approval refers to the evidence available at the time.
- **Recovery:** Corrections retract a specific update without erasing the history. Delivery IDs support replay without duplicate effects. The portfolio, clock and event log persist locally. There are no real bookings or vendor messages.

## Operator workspace

The renovation desk pairs a property portrait with the decision awaiting its operator. Switch homes in the property index or choose a room on the floor plan to see the source of its evidence. The six-step replay runs the same decision engine in an isolated session, including an overnight correction and a duplicate delivery. Evidence opens a portfolio-wide library with full-size fixture inspection. Activity log shows corrections, approvals and day changes across homes and links each entry back to its work order.

The page shell owns navigation and dialogs. Portfolio, case and collection modules render views from the same assessment and event history. Shared UI tokens define typography, surfaces, spacing and interactive colors. Each home also has an illustrative isometric scope map. Select a work area to inspect its evidence, change perspective, or log a missing-evidence request. The photo inspector offers full-frame and double magnification. Browser routes support direct links to individual inspection maps, evidence and activity. Pointer-dependent effects switch off on touch and with reduced motion. Saved scenarios from version one remain compatible.

## Run locally

Requires Node.js 22 or later. No packages or API keys are needed.

```sh
node server.mjs
node --test engine.test.mjs model-review.test.mjs
```

Open http://127.0.0.1:4173. To explore optional model-assisted interpretation, run a local Ollama service with a chat model already installed, set the environment variable `READYLINE_MODEL` to its installed model name, and restart the server. A first inference proposes an event with a supporting quotation. A second checks that interpretation. Both use the same selected model; the reducer retains control of evidence and approvals. The GitHub Pages version runs entirely in the browser. Local model quality varies by model; unit tests exercise the review contract using controlled responses.

## Evaluation

Ten authored scenarios cover routine approvals, missing evidence and exceptions. Additional checks exercise provenance, duplicate delivery, retractions, partial evidence and human approval. The fixture results measure expected behavior on these cases, not accuracy on real vendor traffic.

## Workflow research

The design draws on Opendoor's [Homes Project Manager responsibilities](https://www.opendoor.com/careers/open-positions/jobs/homes-project-manager-31767849-dbef-484a-8928-29cd33436f62), [vendor work-order guide](https://cdn.opendoor.com/OpendoorVendorWorkOrderCategories.pdf) and [description of resale preparation](https://help.opendoor.com/closing-moving/moving-out/after-you-sell). The simulated records, rules and UI are the author's design. This project has no affiliation with Opendoor.

## Visual conventions

Use Instrument Serif for property addresses, room titles and primary operational decisions. Use DM Sans for navigation, controls, identifiers, metadata and ledger entries. Keep warm off-white paper, deep navy ink and cobalt actions. Separate records with one-pixel rules. Convey depth through the photographed property and the lifted room geometry. Report conflicts with these conventions when extending the interface.
