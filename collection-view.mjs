import { escapeHTML as e, dayLabel, eventTitles, icon } from "./ui.mjs";

const photoFixtures = new Set(["kitchen", "hallway"]);
const isPhotoEvent = (type) => type === "photo" || type.endsWith("-photo");

function thumbnail(photo, label, glyph) {
  if (photo) {
    return `<button type="button" class="journal-thumbnail journal-photo" data-photo="${e(photo)}" aria-label="Inspect ${e(label.toLowerCase())} simulated photo">
      <img src="./${e(photo)}.jpg" alt="" width="96" height="68" loading="lazy" decoding="async">
      <span aria-hidden="true">↗</span>
    </button>`;
  }
  return `<span class="journal-thumbnail journal-glyph" aria-hidden="true">${icon(glyph)}</span>`;
}

function fixtureFor(homeId, item) {
  return homeId === "maple" && item.verified && photoFixtures.has(item.id)
    ? item.id
    : "";
}

function openHome(home, label = "Open work order") {
  return `<button type="button" class="journal-link" data-open-home="${e(home.id)}" aria-label="${e(label === home.address ? label : `${label} for ${home.address}`)}">
    ${e(label)} <span aria-hidden="true">↗</span>
  </button>`;
}

function evidenceLibrary(assessed) {
  let totalItems = 0;
  let receivedItems = 0;
  const groups = assessed
    .map(({ home, a }) => {
      const evidence = a.evidence;
      const received = evidence.filter((item) => item.verified).length;
      const sourceEvents = new Map(a.trace.map((event) => [event.id, event]));
      totalItems += evidence.length;
      receivedItems += received;
      const items = evidence
        .map((item) => {
          const source = sourceEvents.get(item.sourceId);
          const photo = fixtureFor(home.id, item);
          const caption = item.verified
            ? source?.text || "A completion evidence record is linked."
            : "A completion photo is still needed for this item.";
          const state = item.verified ? "received" : "pending";
          return `<li class="journal-row">
        ${thumbnail(photo, item.label, item.verified ? "file" : "evidence")}
        <div class="journal-entry">
          <h4>${e(item.label)}</h4>
          <p>${e(caption)}</p>
        </div>
        <div class="journal-row-meta">
          <span class="journal-state" data-state="${state}">${item.verified ? "Received" : "Awaiting evidence"}</span>
          ${source ? `<span>${e(dayLabel(source.day))}</span>` : ""}
        </div>
      </li>`;
        })
        .join("");
      return `<section class="journal-group" aria-labelledby="journal-home-${e(home.id)}">
      <header class="journal-group-label">
        <h3 id="journal-home-${e(home.id)}">${e(home.address)}</h3>
        <p>${e(home.city)} <span aria-hidden="true">·</span> ${received} of ${evidence.length} received</p>
        ${openHome(home)}
      </header>
      <ul class="journal-entries" aria-label="Scope items">${items}</ul>
    </section>`;
    })
    .join("");
  return `<div class="field-journal">
    <header class="journal-mast"><h2>Scope evidence</h2><p>${receivedItems} of ${totalItems} items received</p></header>
    ${groups || '<p class="journal-empty">No scope evidence to show.</p>'}
  </div>`;
}

function activityLog(assessed, state) {
  const homes = new Map(
    assessed.map(({ home, a }) => [
      home.id,
      {
        home,
        verifiedPhotos: new Map(
          a.evidence
            .filter((item) => fixtureFor(home.id, item))
            .map((item) => [item.sourceId, item]),
        ),
        retracted: new Set(
          a.trace.filter((ev) => ev.retracted).map((ev) => ev.id),
        ),
      },
    ]),
  );
  const days = new Map();
  for (const event of [...state.events].reverse()) {
    const sameDay = days.get(event.day) ?? [];
    sameDay.push(event);
    days.set(event.day, sameDay);
  }
  const groups = [...days]
    .map(([day, events]) => {
      const rows = events
        .map((event) => {
          const info = homes.get(event.homeId);
          const retracted = info?.retracted.has(event.id);
          const photo = info?.verifiedPhotos.get(event.id);
          const glyph =
            event.type === "next-day"
              ? "clock"
              : isPhotoEvent(event.type)
                ? "evidence"
                : "activity";
          return `<li class="journal-row">
        ${thumbnail(photo?.id, photo?.label, glyph)}
        <div class="journal-entry">
          <h4>${e(eventTitles[event.type] || "Vendor update")}</h4>
          <p>${e(event.text)}</p>
        </div>
        <div class="journal-row-meta">
          ${info ? openHome(info.home, info.home.address) : "<span>Portfolio</span>"}
          ${retracted ? '<span class="journal-state" data-state="retracted">Retracted</span>' : ""}
        </div>
      </li>`;
        })
        .join("");
      return `<section class="journal-group" aria-labelledby="journal-day-${e(day)}">
      <header class="journal-group-label">
        <h3 id="journal-day-${e(day)}">${e(dayLabel(day))}</h3>
        <p>${events.length} ${events.length === 1 ? "event" : "events"}</p>
      </header>
      <ol class="journal-entries" aria-label="Most recent first">${rows}</ol>
    </section>`;
    })
    .join("");
  const count = state.events.length;
  return `<div class="field-journal field-journal-log">
    <header class="journal-mast"><h2>Portfolio activity</h2><p>${count} ${count === 1 ? "event" : "events"}</p></header>
    ${groups || '<p class="journal-empty">No activity has been recorded.</p>'}
  </div>`;
}

export function renderCollection(page, assessed, state) {
  return page === "activity"
    ? activityLog(assessed, state)
    : evidenceLibrary(assessed);
}
