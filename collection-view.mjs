import { escapeHTML as e, dayLabel, eventTitles } from "./ui.mjs";

const photoScope = (event) =>
  event?.scopeId ||
  (event?.type === "kitchen-photo"
    ? "kitchen"
    : event?.type === "hallway-photo"
      ? "hallway"
      : null);
const isReceipt = (event) =>
  event.type === "photo" || event.type.endsWith("-photo");

function openHome(home, label = "Open work order") {
  return `<button type="button" class="journal-link" data-open-home="${e(home.id)}" aria-label="${e(label === home.address ? label : label + " for " + home.address)}">${e(label)} <span aria-hidden="true">↗</span></button>`;
}

function thumbnail(homeId, scope, label, receiptId) {
  if (homeId !== "maple" || !["kitchen", "hallway"].includes(scope)) return "";
  return `<button class="journal-thumbnail journal-photo" type="button" data-photo="${scope}" data-receipt="${e(receiptId)}" aria-label="Inspect ${e(label)} simulated photo"><img src="./${scope}.jpg" alt="" width="80" height="60" decoding="async"><i class="photo-glint" aria-hidden="true"></i><span aria-hidden="true">↗</span></button>`;
}

function entryLink(number) {
  const label = String(number).padStart(3, "0");
  return `<a class="journal-link" href="#activity/entry-${number}">Entry ${label}</a>`;
}

function makeIndex(assessed, state) {
  const records = new Map(
    state.events.map((event, i) => [
      event.id,
      { event, number: i + 1, amends: [] },
    ]),
  );
  for (const { a } of assessed) {
    for (const event of a.trace) {
      const record = records.get(event.id);
      record.event = event;
      if (event.amendedBy)
        records.get(event.amendedBy)?.amends.push(record.number);
    }
  }
  return records;
}

function annotation(record, index) {
  if (!record) return "";
  const { event, amends } = record;
  const later = index.get(event.amendedBy);
  const lines = [];
  if (later) {
    const kind =
      event.amendmentKind === "retracted" ? "Retracted" : "Superseded";
    lines.push(
      `${kind} by ${entryLink(later.number)} · ${e(dayLabel(later.event.day))}`,
    );
  }
  if (amends.length) lines.push("Amends " + amends.map(entryLink).join(", "));
  return lines
    .map((line) => `<p class="journal-amendment">${line}</p>`)
    .join("");
}

function row({
  record,
  index,
  title,
  copy,
  thumb = "",
  meta,
  date,
  metaLabel,
  dateLabel,
  activity = false,
  current = false,
}) {
  const archived = Boolean(record?.event.amendedBy);
  const number = record && String(record.number).padStart(3, "0");
  const id = activity
    ? ` id="journal-entry-${record.number}" tabindex="-1"`
    : "";
  return `<li class="journal-row"${current ? ' aria-current="true"' : ""}${id}${archived ? ' data-archived="true"' : ""}>
    <span class="journal-ref" aria-label="${number ? "Entry " + number : "No entry yet"}">${number || "—"}</span>
    <div class="journal-entry"><h4>${e(title)}</h4><div class="journal-content">${thumb}<p>${archived ? "<del>" + e(copy) + "</del>" : e(copy)}</p></div>${annotation(record, index)}</div>
    <div class="journal-meta-value" data-label="${metaLabel}">${meta}</div><div class="journal-date" data-label="${dateLabel}">${e(date)}</div></li>`;
}

function sheet(labels, rows, ordered = false) {
  const tag = ordered ? "ol" : "ul";
  return `<div class="journal-sheet"><div class="journal-columns" aria-hidden="true">${labels.map((label) => "<span>" + label + "</span>").join("")}</div><${tag} class="journal-entries">${rows}</${tag}></div>`;
}

function evidenceLibrary(assessed, index, selection) {
  let total = 0,
    received = 0;
  const groups = assessed
    .map(({ home, a }) => {
      const count = a.evidence.filter((item) => item.verified).length;
      total += a.evidence.length;
      received += count;
      const rows = a.evidence
        .map((item) => {
          const record = index.get(item.sourceId);
          const history = a.trace
            .filter(
              (ev) =>
                ev.amendedBy && isReceipt(ev) && photoScope(ev) === item.id,
            )
            .reverse();
          const current = row({
            current: home.id === selection?.homeId && item.id === selection.scopeId,
            record,
            index,
            title: item.label,
            copy:
              record?.event.text ||
              "A completion photo is still needed for this item.",
            thumb: record ? thumbnail(home.id, item.id, item.label, item.sourceId) : "",
            meta: item.verified
              ? "Received"
              : a.pendingEvidenceIds.includes(item.id)
                ? "Requested"
                : "Awaiting evidence",
            date: record ? dayLabel(record.event.day) : "—",
            metaLabel: "Status",
            dateLabel: "Filed",
          });
          return (
            current +
            history
              .map((ev) =>
                row({
                  record: index.get(ev.id),
                  index,
                  title: item.label,
                  copy: ev.text,
                  thumb: thumbnail(home.id, item.id, item.label, ev.id),
                  meta:
                    ev.amendmentKind === "retracted"
                      ? "Retracted"
                      : "Superseded",
                  date: dayLabel(ev.day),
                  metaLabel: "Status",
                  dateLabel: "Filed",
                }),
              )
              .join("")
          );
        })
        .join("");
      return `<section class="journal-group"><header class="journal-group-label"><h3>${e(home.address)}</h3><p>${e(home.city)} · ${count} of ${a.evidence.length} received</p>${openHome(home)}</header>${sheet(["Entry", "Scope and source", "Status", "Filed"], rows)}</section>`;
    })
    .join("");
  return `<div class="field-journal"><header class="journal-mast"><h2>Scope evidence</h2><p>${received} of ${total} items received</p></header>${groups}</div>`;
}

function activityLog(assessed, state, index) {
  const homes = new Map(assessed.map(({ home }) => [home.id, home]));
  const days = new Map();
  for (const event of [...state.events].reverse()) {
    if (!days.has(event.day)) days.set(event.day, []);
    days.get(event.day).push(event);
  }
  const groups = [...days]
    .map(([day, events]) => {
      const rows = events
        .map((ev) => {
          const home = homes.get(ev.homeId),
            record = index.get(ev.id),
            kind = record.event.amendmentKind;
          return row({
            record,
            index,
            title: eventTitles[ev.type] || "Vendor update",
            copy: ev.text,
            thumb: isReceipt(ev)
              ? thumbnail(
                  ev.homeId,
                  photoScope(ev),
                  photoScope(ev) || "evidence",
                  ev.id,
                )
              : "",
            meta: home ? openHome(home, home.address) : "Portfolio",
            date:
              kind === "retracted"
                ? "Retracted"
                : kind === "superseded"
                  ? "Superseded"
                  : ev.type === "wrong-property"
                    ? "Correction"
                    : "Recorded",
            metaLabel: "Property",
            dateLabel: "Standing",
            activity: true,
          });
        })
        .join("");
      return `<section class="journal-group"><header class="journal-group-label"><h3>${e(dayLabel(day))}</h3><p>${events.length} ${events.length === 1 ? "entry" : "entries"}</p></header>${sheet(["Entry", "Event and source", "Property", "Standing"], rows, true)}</section>`;
    })
    .join("");
  return `<div class="field-journal field-journal-log"><header class="journal-mast"><h2>Portfolio activity</h2><p>${state.events.length} entries · Latest first</p></header>${groups}</div>`;
}
export function renderCollection(page, assessed, state, selection) {
  const index = makeIndex(assessed, state);
  return page === "activity"
    ? activityLog(assessed, state, index)
    : evidenceLibrary(assessed, index, selection);
}
