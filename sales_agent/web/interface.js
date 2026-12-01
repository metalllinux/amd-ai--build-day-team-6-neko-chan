const element = (id) => document.getElementById(id);
const currency = new Intl.NumberFormat("en-JP", { style: "currency", currency: "JPY" });
const stageNames = ["Pain Point Confirmed", "Evaluation Team Confirmed", "Proposal & Evaluation",
  "Quote & Internal Approval", "Contracting", "Won", "Lost"];
const state = { seed: [], activities: [], fixture: null, ledger: null, selected: "D04", busy: false };

function node(tag, content, classes) {
  const result = document.createElement(tag);
  if (content !== undefined) result.textContent = content;
  if (classes) result.className = classes;
  return result;
}

async function request(path, payload, binary = false) {
  const response = await fetch(path, payload === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error((await response.json()).error);
  return binary ? response.blob() : response.json();
}

function setMessage(text, error = false) {
  element("message").textContent = text;
  element("message").classList.toggle("error", error);
}

function updateControls() {
  const imported = new Set(state.activities.map(a => a.id));
  const hasBaseline = state.fixture?.baseline.every(a => imported.has(a.id));
  element("baseline").disabled = state.busy || !state.fixture || hasBaseline;
  element("sample").disabled = state.busy || !hasBaseline || imported.has(state.fixture.sample.id);
  element("export").disabled = state.busy || !state.ledger;
  for (const id of ["seed", "files", "as-of", "model"]) element(id).disabled = state.busy;
}

async function work(label, fn) {
  if (state.busy) return;
  state.busy = true;
  updateControls();
  setMessage(label);
  try {
    await fn();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    state.busy = false;
    updateControls();
  }
}

async function run(seed, activities) {
  const ledger = await request("/api/run", {
    seed, activities, as_of: element("as-of").value, model: element("model").checked,
  });
  Object.assign(state, { seed, activities, ledger });
  render();
}

function render() {
  const { ledger } = state;
  if (!ledger) return;
  element("reported").textContent = currency.format(ledger.reported_weighted);
  element("weighted").textContent = currency.format(ledger.evidence_weighted);
  element("gap").textContent = currency.format(ledger.gap);
  element("deal-count").textContent = `${ledger.deals.length} deals`;
  const rows = ledger.deals.map(deal => {
    const row = node("tr");
    row.classList.toggle("selected", deal.id === state.selected);
    const identity = node("td");
    const open = node("button", deal.customer, "deal");
    open.setAttribute("aria-pressed", String(deal.id === state.selected));
    open.onclick = () => {
      state.selected = deal.id;
      for (const button of element("rows").querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button === open));
        button.closest("tr").classList.toggle("selected", button === open);
      }
      showDetail(deal);
    };
    identity.append(open, node("div", `${deal.id} · ${deal.name}`, "deal-meta"));
    const stage = node("td");
    stage.append(node("span", `${deal.stage} · ${deal.stage_name}`, "stage"));
    if (deal.reported > deal.stage && deal.stage < 6) stage.append(node("span", "Reported stage ahead", "muted"));
    row.append(identity, node("td", `${deal.reported} · ${stageNames[deal.reported - 1]}`), stage,
      node("td", currency.format(deal.gap), deal.gap > 0 ? "money ahead" : "money"));
    return row;
  });
  element("rows").replaceChildren(...rows);
  showDetail(ledger.deals.find(d => d.id === state.selected) || ledger.deals[0]);
  const pending = ledger.activities.filter(a => a.status === "Needs review").length;
  element("activity-count").textContent = `${ledger.activities.length} records · ${pending} need review`;
  element("activities").replaceChildren(...ledger.activities.slice().reverse().map(renderActivity));
}

function showDetail(deal) {
  const target = element("detail");
  if (!deal) return target.replaceChildren(node("p", "Import a seed workbook to view evidence."));
  const header = node("div", undefined, "detail-header");
  header.append(node("h2", deal.customer), node("span", deal.id, "tag"));
  const commitments = node("div", undefined, "commitments");
  commitments.append(node("h3", "Commitments"));
  for (const c of deal.commitments) {
    const item = node("p", undefined, "commitment");
    item.append(node("strong", `${c.completed ? "Completed" : c.due} · ${c.owner} `), document.createTextNode(c.quote));
    commitments.append(item);
  }
  if (!deal.commitments.length) commitments.append(node("p", "No dated commitments recorded.", "muted"));
  const alerts = node("div", undefined, "commitments");
  for (const label of deal.alerts) alerts.append(node("span", label, "tag flag"));
  target.replaceChildren(header, node("p", deal.name, "muted"),
    node("h3", `${deal.stage} · ${deal.stage_name}`), node("blockquote", deal.evidence),
    node("p", `Evidence source · ${deal.source}`, "muted"), commitments, alerts);
}

function renderActivity(activity) {
  const item = node("article", undefined, "activity-item");
  item.append(node("strong", `${activity.id} · ${activity.subject}`),
    node("p", [activity.kind, activity.deal_id, activity.status].filter(Boolean).join(" · "), "muted"));
  if (activity.reason) item.append(node("p", activity.reason));
  const raw = node("details");
  raw.append(node("summary", "View source text"), node("blockquote", activity.body));
  item.append(raw);
  if (activity.status === "Needs review" && !activity.deal_id) {
    const controls = node("div", undefined, "review-controls");
    const select = node("select");
    select.setAttribute("aria-label", `Deal for ${activity.id}`);
    const prompt = node("option", "Choose deal");
    prompt.value = "";
    select.append(prompt);
    for (const d of state.seed) {
      const option = node("option", `${d.id} · ${d.customer} · ${d.name}`);
      option.value = d.id;
      select.append(option);
    }
    const confirm = node("button", "Confirm match");
    confirm.disabled = true;
    select.onchange = () => { confirm.disabled = !select.value; };
    confirm.onclick = () => work("Applying the confirmed match…", async () => {
      const actual = state.activities.map(a => a.id === activity.id ? { ...a, confirmed_deal: select.value } : a);
      state.selected = select.value;
      await run(state.seed, actual);
      setMessage(`${activity.id} matched to ${select.value}.`);
    });
    controls.append(select, confirm);
    item.append(controls);
  }
  return item;
}

async function add(records, label) {
  if (!state.seed.length) throw new Error("Import a seed workbook first.");
  const prior = state.ledger.deals.find(d => d.id === "D04")?.stage;
  const merged = new Map(state.activities.map(a => [a.id, a]));
  let added = 0;
  for (const record of records) {
    if (merged.has(record.id)) continue;
    merged.set(record.id, record);
    added++;
  }
  if (!added) return setMessage("These source IDs were already imported.");
  if (records.some(a => a.id === "S031")) state.selected = "D04";
  await run(state.seed, [...merged.values()]);
  const after = state.ledger.deals.find(d => d.id === "D04")?.stage;
  const comparison = prior !== undefined && after !== prior ? ` D04 evidence stage ${prior} → ${after}.` : "";
  setMessage(`${label}: ${added} ${added === 1 ? "record" : "records"} imported.${comparison}`);
}

element("baseline").onclick = () => work("Processing baseline activities…", () => add(state.fixture.baseline, "Baseline"));
element("sample").onclick = () => work("Processing S031…", () => add([state.fixture.sample], "S031"));
element("as-of").onchange = () => work("Recalculating reminders…", async () => {
  await run(state.seed, state.activities);
  setMessage("Reminders recalculated.");
});
element("model").onchange = () => work("Processing activities…", async () => {
  await run(state.seed, state.activities);
  element("engine").textContent = element("model").checked ? "Configured model" : "Local rules";
  setMessage("Activities processed.");
});
element("seed").onchange = () => work("Reading seed workbook…", async () => {
  const file = element("seed").files[0];
  if (!file) return setMessage("");
  if (state.activities.length && !window.confirm("Replace the ledger and start a new activity run?")) {
    element("seed").value = "";
    return setMessage("Existing ledger kept.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  const seed = await request("/api/seed", { data: btoa(parts.join("")) });
  state.selected = seed[0].id;
  await run(seed, []);
  element("seed").value = "";
  setMessage(`${seed.length} starting deals loaded.`);
});
element("files").onchange = () => work("Reading activity files…", async () => {
  const files = [...element("files").files];
  element("files").value = "";
  if (!files.length) return setMessage("");
  const records = [];
  for (const file of files) {
    records.push(...await request("/api/activities", { name: file.name, content: await file.text() }));
  }
  await add(records, "Activity files");
});
element("export").onclick = () => work("Preparing Excel…", async () => {
  const xlsx = await request("/api/export", { ledger: state.ledger }, true);
  const url = URL.createObjectURL(xlsx);
  const link = node("a");
  link.href = url;
  link.download = "sales-ledger.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setMessage("Excel exported.");
});

work("Loading seed deals…", async () => {
  state.fixture = await request("/api/demo");
  element("model-label").hidden = !state.fixture.model_available;
  element("engine").textContent = "Local rules";
  await run(state.fixture.seed, []);
  setMessage("Seed loaded. Load the baseline to establish each deal’s evidence stage.");
});
