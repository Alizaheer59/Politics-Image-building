"use strict";
/* Office admin dashboard — role-aware UI over /api/admin/* (server enforces RBAC). */
const $ = (id) => document.getElementById(id);
let ME = null;
let lastReport = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || "-");
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
function fmtDate(key) {
  if (!key) return "—";
  const d = new Date(key.length === 10 ? key + "T00:00:00" : key);
  return Number.isNaN(d.getTime()) ? String(key) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
let bannerTimer = null;
function showBanner(msg) {
  const b = $("topBanner");
  $("topBannerText").textContent = msg;
  b.hidden = false;
  requestAnimationFrame(() => b.classList.add("show"));
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.classList.remove("show"); setTimeout(() => { b.hidden = true; }, 380); }, 2600);
}
async function api(path, opts) {
  if (window.PoliticianDemoApi) return window.PoliticianDemoApi.fetch(path, opts || {});
  const res = await fetch(path, { credentials: "same-origin", headers: { "Content-Type": "application/json" }, ...(opts || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}
function field(labelText, node) {
  const lb = document.createElement("label");
  lb.appendChild(document.createTextNode(labelText));
  lb.appendChild(node);
  return lb;
}
function inp(type, value, placeholder) {
  const i = document.createElement("input");
  i.type = type || "text";
  if (value != null) i.value = value;
  if (placeholder) i.placeholder = placeholder;
  return i;
}
function area(value, rows) {
  const t = document.createElement("textarea");
  t.rows = rows || 3;
  if (value != null) t.value = value;
  return t;
}
function sel(options, value) {
  const s = document.createElement("select");
  for (const o of options) {
    const opt = document.createElement("option");
    if (typeof o === "string") { opt.value = o; opt.textContent = o; }
    else { opt.value = o.value; opt.textContent = o.label; }
    if (value != null && String(opt.value) === String(value)) opt.selected = true;
    s.appendChild(opt);
  }
  return s;
}
function grid2(a, b) { const g = document.createElement("div"); g.className = "grid2"; g.append(a, b); return g; }
function errNode() { return el("p", "form-error"); }
function openModal(title, bodyNode, actions) {
  $("modalTitle").textContent = title;
  const body = $("modalBody");
  body.innerHTML = "";
  if (bodyNode) body.appendChild(bodyNode);
  const act = $("modalActions");
  act.innerHTML = "";
  for (const a of actions || []) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = a.label;
    b.className = a.cls || "btn btn-ghost";
    b.addEventListener("click", async () => { if (a.onClick) await a.onClick(); if (!a.keepOpen) closeModal(); });
    act.appendChild(b);
  }
  $("modalOverlay").hidden = false;
}
function closeModal() { $("modalOverlay").hidden = true; }
function statusBadge(status) {
  const map = {
    draft: ["grey", "Draft"], pending: ["amber", "Pending approval"], approved: ["blue", "Approved"],
    rejected: ["red", "Rejected"], published: ["green", "Published"],
    Submitted: ["purple", "Submitted"], Received: ["amber", "Received"], Assigned: ["blue", "Assigned"],
    "In Progress": ["amber", "In Progress"], Resolved: ["green", "Resolved"], Closed: ["grey", "Closed"],
    Planned: ["grey", "Planned"], Completed: ["green", "Completed"], Delayed: ["red", "Delayed"],
  };
  const [cls, label] = map[status] || ["grey", status];
  return el("span", "badge " + cls, label);
}

/* ---------- auth ---------- */
async function trySession() {
  try {
    const me = await api("/api/auth/me");
    ME = me.user;
    enterAdmin();
    return true;
  } catch (e) { return false; }
}
function enterAdmin() {
  $("loginScreen").hidden = true;
  $("adminApp").hidden = false;
  $("adminUserLine").textContent = `${ME.name} · ${ME.role.replaceAll("_", " ")}`;
  loadAll();
}
async function doLogin() {
  const err = $("loginError");
  err.textContent = "";
  try {
    const out = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: $("loginEmail").value.trim(), password: $("loginPassword").value }) });
    ME = out.user;
    enterAdmin();
    showBanner("Welcome, " + ME.name);
  } catch (e) { err.textContent = e.message; }
}
async function doLogout() {
  try { await api("/api/auth/logout", { method: "POST" }); } catch (e) {}
  ME = null;
  $("adminApp").hidden = true;
  $("loginScreen").hidden = false;
  $("loginPassword").value = "";
}

/* ---------- dashboard ---------- */
async function loadDashboard() {
  try {
    const s = await api("/api/admin/stats");
    const cards = [
      ["Posts this month", String(s.postsThisMonth), "stat-orange"],
      ["Grievances received", String(s.grievancesTotal), "stat-purple"],
      ["Resolved", String(s.grievancesResolved), "stat-green"],
      ["Avg. review", s.avgRating ? s.avgRating + " ★" : "—", "stat-gold"],
      ["Pending grievances", String(s.grievancesPending), "stat-purple"],
      ["Pending > 7 days", String(s.staleGrivances), "stat-orange"],
      ["Posts awaiting approval", String(s.pendingApprovals), "stat-gold"],
      ["Reviews to moderate", String(s.reviewsPending), "stat-green"],
    ];
    const grid = $("statGrid");
    grid.innerHTML = "";
    for (const [label, val, cls] of cards) {
      const c = el("div", "stat-card tilt " + cls);
      c.dataset.tiltMax = "4";
      c.appendChild(el("b", null, val));
      c.appendChild(el("span", null, label));
      grid.appendChild(c);
    }
    const attn = $("attentionList");
    attn.innerHTML = "";
    const items = [
      ["#ef4444", `${s.staleGrivances} issue(s) pending more than 7 days`],
      ["#f59e0b", `${s.pendingApprovals} post(s) waiting for approval`],
      ["#7c6cf0", `${s.reviewsPending} new review(s) to moderate`],
      ["#14b8a6", `${s.upcomingEvents} upcoming event(s)`],
    ];
    for (const [color, text] of items) {
      const row = document.createElement("div"); row.className = "attn-row";
      const dot = el("span", "dot"); dot.style.background = color;
      row.append(dot, el("span", null, text));
      attn.appendChild(row);
    }
    const wards = await api("/api/wards").catch(() => []);
    const wb = $("wardBars");
    wb.innerHTML = "";
    const max = Math.max(1, ...wards.map((w) => w.total));
    for (const w of wards) {
      const row = document.createElement("div"); row.className = "bar-row";
      row.appendChild(el("span", null, w.ward));
      const track = el("div", "bar-track");
      const fill = el("div", "bar-fill");
      fill.style.width = Math.round((w.total / max) * 100) + "%";
      track.appendChild(fill);
      row.append(track, el("b", null, String(w.total)));
      wb.appendChild(row);
    }
    if (!wards.length) wb.appendChild(el("p", "muted", "No grievance data yet."));
    const acts = await api("/api/admin/activities").catch(() => []);
    const ra = $("recentActivities");
    ra.innerHTML = "";
    acts.slice(0, 5).forEach((a) => {
      const row = document.createElement("div"); row.className = "row-item";
      const m = document.createElement("div"); m.className = "row-main";
      m.appendChild(el("div", "row-title", a.titleEn || a.titleTe || "Activity"));
      m.appendChild(el("div", "row-sub", `${a.category} · ${fmtDate(a.dateKey)}`));
      const badge = statusBadge(a.status);
      row.append(m, badge);
      ra.appendChild(row);
    });
    if (!acts.length) ra.appendChild(el("p", "muted", "No activities yet."));
    const evs = await api("/api/admin/events").catch(() => []);
    const ue = $("upcomingEvents");
    ue.innerHTML = "";
    evs.slice(0, 5).forEach((e) => {
      const row = document.createElement("div"); row.className = "row-item";
      const m = document.createElement("div"); m.className = "row-main";
      m.appendChild(el("div", "row-title", e.titleEn || e.titleTe));
      m.appendChild(el("div", "row-sub", `${fmtDate(e.dateKey)}${e.time ? " · " + e.time : ""} · ${e.venue || ""}`));
      row.appendChild(m);
      ue.appendChild(row);
    });
    if (!evs.length) ue.appendChild(el("p", "muted", "No upcoming events."));
  } catch (e) {
    $("statGrid").innerHTML = `<p class="form-error">${e.message}</p>`;
  }
  setupTilt(document);
}

/* ---------- activities ---------- */
function mediaFromWrap(wrap) {
  return [...wrap.querySelectorAll("[data-media-row]")].map((row) => ({
    kind: row.querySelector("[data-mk]").value,
    name: row.querySelector("[data-mn]").value.trim(),
    url: row.querySelector("[data-mu]").value.trim(),
  })).filter((m) => m.name || m.url);
}
function mediaEditor(initial) {
  const wrap = document.createElement("div");
  const addRow = (m) => {
    const row = document.createElement("div");
    row.dataset.mediaRow = "1";
    row.style.cssText = "display:grid;grid-template-columns:110px 1fr 1fr auto;gap:8px;margin-bottom:8px";
    const k = sel(["image", "video"], (m && m.kind) || "image"); k.dataset.mk = "1";
    const nm = inp("text", m ? m.name : "", "File name"); nm.dataset.mn = "1";
    const ur = inp("text", m ? m.url : "", "URL (optional)"); ur.dataset.mu = "1";
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "btn btn-ghost small"; rm.textContent = "✕";
    rm.addEventListener("click", () => row.remove());
    row.append(field("Type", k), field("Name", nm), field("URL", ur), rm);
    wrap.appendChild(row);
  };
  (initial && initial.length ? initial : [{ kind: "image", name: "", url: "" }]).forEach(addRow);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "btn btn-ghost small"; btn.textContent = "＋ Add media row";
  btn.addEventListener("click", () => addRow(null));
  wrap.appendChild(btn);
  return wrap;
}
function activityForm(existing) {
  const wrap = document.createElement("div");
  const titleEn = inp("text", existing ? existing.titleEn : "", "English title");
  const titleTe = inp("text", existing ? existing.titleTe : "", "Telugu title");
  const bodyEn = area(existing ? existing.bodyEn : "", 3);
  const bodyTe = area(existing ? existing.bodyTe : "", 3);
  const dateI = inp("date", existing ? existing.dateKey : new Date().toISOString().slice(0, 10));
  const locI = inp("text", existing ? existing.location : "", "Location");
  const catS = sel(["Public meeting", "Road inspection", "Development project", "School visit", "Health camp", "Public event", "Community initiative", "Announcement"], existing ? existing.category : "Public meeting");
  const projI = inp("text", existing ? existing.projectRef : "", "Related promise (optional)");
  const media = mediaEditor(existing ? existing.media : []);
  wrap.append(
    field("Title (English) *", titleEn),
    field("Title (Telugu)", titleTe),
    field("Description (English)", bodyEn),
    field("Description (Telugu)", bodyTe),
    grid2(field("Date", dateI), field("Location", locI)),
    grid2(field("Category", catS), field("Related manifesto promise", projI)),
    field("Media (image/video rows)", media)
  );
  const err = errNode(); wrap.appendChild(err);
  const payload = () => ({
    titleEn: titleEn.value, titleTe: titleTe.value, bodyEn: bodyEn.value, bodyTe: bodyTe.value,
    dateKey: dateI.value, location: locI.value, category: catS.value, projectRef: projI.value,
    media: mediaFromWrap(media),
  });
  openModal(existing ? "Edit activity" : "New activity", wrap, [
    { label: "Cancel", cls: "btn btn-ghost" },
    {
      label: existing ? "Save changes" : "Save as draft", cls: "btn btn-primary", keepOpen: true,
      onClick: async () => {
        try {
          if (existing) await api(`/api/admin/activities/${existing.id}/update`, { method: "POST", body: JSON.stringify(payload()) });
          else await api("/api/admin/activities", { method: "POST", body: JSON.stringify(payload()) });
          closeModal();
          showBanner(existing ? "Activity updated ✓" : "Draft saved ✓");
          loadActivitiesAdmin(); loadDashboard();
        } catch (e) { err.textContent = e.message; }
      },
    },
  ]);
}
async function activityAction(id, action) {
  try {
    await api(`/api/admin/activities/${id}/${action}`, { method: "POST", body: "{}" });
    showBanner("Activity " + action + " ✓");
    loadActivitiesAdmin(); loadDashboard();
  } catch (e) { showBanner(e.message); }
}
async function loadActivitiesAdmin() {
  const box = $("activitiesAdmin");
  try {
    const list = await api("/api/admin/activities");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No activities yet. Create the first draft."));
    for (const a of list) {
      const card = document.createElement("div"); card.className = "row-item card"; card.style.margin = "10px 0";
      const main = document.createElement("div"); main.className = "row-main";
      main.appendChild(el("div", "row-title", a.titleEn || a.titleTe || "Untitled"));
      main.appendChild(el("div", "row-sub", `${a.category} · ${fmtDate(a.dateKey)} · by ${a.createdByName || ""}`));
      const meta = el("div", "chip-row");
      meta.appendChild(statusBadge(a.status));
      if (a.approvedByName) {
        const c = el("span", "mini-chip", `Approved by ${a.approvedByName}`);
        meta.appendChild(c);
      }
      main.appendChild(meta);
      const acts = document.createElement("div"); acts.className = "row-actions";
      const mk = (label, cls, fn) => { const b = el("button", "btn small " + cls, label); b.type = "button"; b.addEventListener("click", fn); return b; };
      if (a.status === "draft" || a.status === "rejected") {
        acts.append(mk("Edit", "btn-ghost", () => activityForm(a)));
        acts.append(mk("Submit for approval", "btn-primary", () => activityAction(a.id, "submit")));
      }
      if (a.status === "pending") {
        acts.append(mk("Approve", "btn-primary", () => activityAction(a.id, "approve")));
        acts.append(mk("Reject", "btn danger", () => activityAction(a.id, "reject")));
      }
      if (a.status === "approved") acts.append(mk("Publish", "btn-primary", () => activityAction(a.id, "publish")));
      if (a.status === "published") acts.append(mk("Unpublish", "btn-ghost", () => activityAction(a.id, "unpublish")));
      card.append(main, acts);
      box.appendChild(card);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}

/* ---------- grievances admin ---------- */
async function loadGrievancesAdmin() {
  const box = $("grievancesAdmin");
  try {
    const status = $("grievanceStatusFilter").value;
    const list = await api("/api/admin/grievances" + (status ? "?status=" + encodeURIComponent(status) : ""));
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No grievances match."));
    for (const g of list) {
      const card = document.createElement("div"); card.className = "row-item card"; card.style.margin = "10px 0";
      const main = document.createElement("div"); main.className = "row-main";
      main.appendChild(el("div", "row-title", `${g.ticket} · ${g.category} · ${g.ward}`));
      main.appendChild(el("div", "row-sub", `${g.description}`));
      const chips = el("div", "chip-row");
      chips.appendChild(statusBadge(g.status));
      const pr = el("span", "mini-chip", g.priority === "High" ? "⚠ High priority" : "Normal");
      chips.appendChild(pr);
      if (g.assignee) chips.appendChild(el("span", "mini-chip", "→ " + g.assignee));
      const who = el("span", "mini-chip", `${g.name} · ${g.phone}`);
      chips.appendChild(who);
      main.appendChild(chips);
      const btn = el("button", "btn btn-primary small", "Open");
      btn.type = "button";
      btn.addEventListener("click", () => showGrievanceDetail(g.id));
      card.append(main, btn);
      box.appendChild(card);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}
function showGrievanceDetail(id) {
  api("/api/admin/grievances").then(async (list) => {
    const g = list.find((x) => x.id === id);
    if (!g) return;
    const wrap = document.createElement("div");
    const grid = el("div", "detail-grid");
    const pairs = [
      ["Ticket", g.ticket], ["Citizen", `${g.name} · ${g.phone}`], ["Ward", g.ward],
      ["Category", g.category], ["Priority", g.priority], ["Status", g.status],
      ["Assignee", g.assignee || "—"], ["Submitted", fmtDateTime(g.createdAt)],
    ];
    for (const [k, v] of pairs) {
      grid.appendChild(el("span", "kv-label", k));
      grid.appendChild(el("b", null, String(v)));
    }
    wrap.appendChild(grid);
    wrap.appendChild(el("p", null, g.description));
    if (g.photoName) wrap.appendChild(el("p", "muted", "📷 Photo: " + g.photoName));
    if (g.locationNote) wrap.appendChild(el("p", "muted", "Location: " + g.locationNote));

    const statusS = sel(["Submitted", "Received", "Assigned", "In Progress", "Resolved", "Closed"], g.status);
    const assigneeI = inp("text", g.assignee || "", "Assign to (name)");
    const priorityS = sel(["Normal", "High"], g.priority);
    const resolutionT = area(g.resolutionNote || "", 2);
    const internalT = area("", 2);
    wrap.append(
      grid2(field("Status", statusS), field("Priority", priorityS)),
      field("Assign to", assigneeI),
      field("Resolution note (shown to citizen on tracking)", resolutionT),
      field("Internal note (never public)", internalT)
    );
    const err = errNode(); wrap.appendChild(err);
    openModal(`Grievance ${g.ticket}`, wrap, [
      { label: "Close", cls: "btn btn-ghost" },
      {
        label: "Save update", cls: "btn btn-primary", keepOpen: true,
        onClick: async () => {
          try {
            await api(`/api/admin/grievances/${g.id}`, {
              method: "PATCH",
              body: JSON.stringify({ status: statusS.value, assignee: assigneeI.value, priority: priorityS.value, resolutionNote: resolutionT.value, internalNote: internalT.value }),
            });
            closeModal();
            showBanner("Grievance updated ✓");
            loadGrievancesAdmin(); loadDashboard();
          } catch (e) { err.textContent = e.message; }
        },
      },
    ]);
  }).catch((e) => showBanner(e.message));
}

/* ---------- reviews admin ---------- */
async function loadReviewsAdmin() {
  const box = $("reviewsAdmin");
  try {
    const list = await api("/api/admin/reviews");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No reviews yet."));
    for (const r of list) {
      const card = document.createElement("div"); card.className = "row-item card"; card.style.margin = "10px 0";
      const main = document.createElement("div"); main.className = "row-main";
      main.appendChild(el("div", "stars", "★".repeat(r.rating) + "☆".repeat(5 - r.rating)));
      main.appendChild(el("div", "row-title", `“${r.text}”`));
      main.appendChild(el("div", "row-sub", `${r.name}${r.ward ? " · " + r.ward : ""} · ${fmtDateTime(r.createdAt)}`));
      const badge = el("span", "badge " + (r.status === "approved" ? "green" : r.status === "rejected" ? "red" : "amber"), r.status);
      main.appendChild(badge);
      const acts = document.createElement("div"); acts.className = "row-actions";
      if (r.status !== "approved") {
        const ap = el("button", "btn btn-primary small", "Approve");
        ap.type = "button";
        ap.addEventListener("click", () => moderate(r.id, "approve"));
        acts.appendChild(ap);
      }
      if (r.status !== "rejected") {
        const rj = el("button", "btn danger small", "Reject");
        rj.type = "button";
        rj.addEventListener("click", () => moderate(r.id, "reject"));
        acts.appendChild(rj);
      }
      card.append(main, acts);
      box.appendChild(card);
    }
    async function moderate(id, decision) {
      try {
        await api(`/api/admin/reviews/${id}/moderate`, { method: "POST", body: JSON.stringify({ decision }) });
        showBanner("Review " + decision + "d ✓");
        loadReviewsAdmin(); loadDashboard();
      } catch (e) { showBanner(e.message); }
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}

/* ---------- manifesto admin ---------- */
function manifestoForm(existing) {
  const wrap = document.createElement("div");
  const titleEn = inp("text", existing ? existing.titleEn : "", "Promise title (English)");
  const titleTe = inp("text", existing ? existing.titleTe : "", "Promise title (Telugu)");
  const descEn = area(existing ? existing.descriptionEn : "", 2);
  const descTe = area(existing ? existing.descriptionTe : "", 2);
  const catI = inp("text", existing ? existing.category : "", "Roads / Water / Health…");
  const areaI = inp("text", existing ? existing.targetArea : "", "Target area");
  const dateI = inp("date", existing ? existing.plannedDate : "");
  const statusS = sel(["Planned", "In Progress", "Completed", "Delayed"], existing ? existing.status : "Planned");
  const pctI = inp("number", existing ? existing.progressPct : "0"); pctI.min = "0"; pctI.max = "100";
  const evidenceI = inp("text", existing ? (existing.evidence || []).map((e) => e.name).join(", ") : "", "Evidence file names (comma separated)");
  wrap.append(
    field("Title (English) *", titleEn), field("Title (Telugu)", titleTe),
    field("Description (English)", descEn), field("Description (Telugu)", descTe),
    grid2(field("Category", catI), field("Target area", areaI)),
    grid2(field("Planned date", dateI), field("Status", statusS)),
    grid2(field("Progress %", pctI), field("Evidence (names)", evidenceI))
  );
  const err = errNode(); wrap.appendChild(err);
  openModal(existing ? "Edit promise" : "Add promise", wrap, [
    { label: "Cancel", cls: "btn btn-ghost" },
    {
      label: "Save promise", cls: "btn btn-primary", keepOpen: true,
      onClick: async () => {
        try {
          await api("/api/admin/manifesto", {
            method: "POST",
            body: JSON.stringify({
              id: existing ? existing.id : "",
              titleEn: titleEn.value, titleTe: titleTe.value, descriptionEn: descEn.value, descriptionTe: descTe.value,
              category: catI.value, targetArea: areaI.value, plannedDate: dateI.value,
              status: statusS.value, progressPct: pctI.value,
              evidence: evidenceI.value.split(",").map((x) => x.trim()).filter(Boolean).map((name) => ({ name, url: "" })),
            }),
          });
          closeModal();
          showBanner("Promise saved ✓");
          loadManifestoAdmin();
        } catch (e) { err.textContent = e.message; }
      },
    },
  ]);
}
async function loadManifestoAdmin() {
  const box = $("manifestoAdmin");
  try {
    const list = await api("/api/admin/manifesto");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No promises yet."));
    for (const m of list) {
      const card = document.createElement("div"); card.className = "row-item card"; card.style.margin = "10px 0";
      const main = document.createElement("div"); main.className = "row-main";
      main.appendChild(el("div", "row-title", m.titleEn || m.titleTe));
      main.appendChild(el("div", "row-sub", `${m.category} · ${m.targetArea || ""} · Target ${fmtDate(m.plannedDate)} · ${m.progressPct || 0}%`));
      const chips = el("div", "chip-row");
      chips.appendChild(statusBadge(m.status));
      if ((m.evidence || []).length) chips.appendChild(el("span", "mini-chip", `${m.evidence.length} evidence item(s)`));
      main.appendChild(chips);
      const edit = el("button", "btn btn-ghost small", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => manifestoForm(m));
      card.append(main, edit);
      box.appendChild(card);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}

/* ---------- events / volunteers / kb / users / audit ---------- */
function eventForm() {
  const wrap = document.createElement("div");
  const titleEn = inp("text", "", "Event title (English)");
  const titleTe = inp("text", "", "Event title (Telugu)");
  const dateI = inp("date", new Date().toISOString().slice(0, 10));
  const timeI = inp("text", "", "9:00 AM");
  const venueI = inp("text", "", "Venue");
  const descEn = area("", 2);
  const descTe = area("", 2);
  wrap.append(
    field("Title (English) *", titleEn), field("Title (Telugu)", titleTe),
    grid2(field("Date", dateI), field("Time", timeI)),
    field("Venue", venueI), field("Description (English)", descEn), field("Description (Telugu)", descTe)
  );
  const err = errNode(); wrap.appendChild(err);
  openModal("Add event", wrap, [
    { label: "Cancel", cls: "btn btn-ghost" },
    {
      label: "Save event", cls: "btn btn-primary", keepOpen: true,
      onClick: async () => {
        try {
          await api("/api/admin/events", { method: "POST", body: JSON.stringify({ titleEn: titleEn.value, titleTe: titleTe.value, dateKey: dateI.value, time: timeI.value, venue: venueI.value, descriptionEn: descEn.value, descriptionTe: descTe.value }) });
          closeModal(); showBanner("Event saved ✓"); loadEventsAdmin(); loadDashboard();
        } catch (e) { err.textContent = e.message; }
      },
    },
  ]);
}
async function loadEventsAdmin() {
  const box = $("eventsAdmin");
  try {
    const list = await api("/api/admin/events");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No events yet."));
    for (const e of list) box.appendChild(el("p", null, `${fmtDate(e.dateKey)}${e.time ? " · " + e.time : ""} — ${e.titleEn || e.titleTe} (${e.venue || ""})`));
  } catch (err) { box.innerHTML = `<p class="form-error">${err.message}</p>`; }
}
async function loadVolunteersAdmin() {
  const box = $("volunteersAdmin");
  try {
    const list = await api("/api/admin/volunteers");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No volunteer registrations yet."));
    for (const v of list) {
      const row = document.createElement("div"); row.className = "row-item";
      const m = document.createElement("div"); m.className = "row-main";
      m.appendChild(el("div", "row-title", `${v.name} · ${v.phone}`));
      m.appendChild(el("div", "row-sub", `${v.area || ""}${v.interest ? " · " + v.interest : ""} · ${fmtDateTime(v.createdAt)}`));
      row.appendChild(m);
      box.appendChild(row);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}
function kbForm(existing) {
  const wrap = document.createElement("div");
  const qEn = inp("text", existing ? existing.questionEn : "", "Question (English)");
  const qTe = inp("text", existing ? existing.questionTe : "", "Question (Telugu)");
  const kwI = inp("text", existing ? (existing.keywords || []).join(", ") : "", "Keywords separated by commas");
  const aEn = area(existing ? existing.answerEn : "", 3);
  const aTe = area(existing ? existing.answerTe : "", 3);
  const actS = sel(["", "grievance", "track", "manifesto", "contact", "reviews"], existing ? existing.action : "");
  wrap.append(
    field("Question (English)", qEn), field("Question (Telugu)", qTe),
    field("Trigger keywords *", kwI),
    field("Answer (English) *", aEn), field("Answer (Telugu)", aTe),
    field("Suggested action button", actS)
  );
  const err = errNode(); wrap.appendChild(err);
  openModal(existing ? "Edit answer" : "Add answer", wrap, [
    { label: "Cancel", cls: "btn btn-ghost" },
    {
      label: "Save answer", cls: "btn btn-primary", keepOpen: true,
      onClick: async () => {
        try {
          await api("/api/admin/kb", { method: "POST", body: JSON.stringify({ id: existing ? existing.id : "", questionEn: qEn.value, questionTe: qTe.value, keywords: kwI.value, answerEn: aEn.value, answerTe: aTe.value, action: actS.value }) });
          closeModal(); showBanner("Knowledge saved ✓"); loadKbAdmin();
        } catch (e) { err.textContent = e.message; }
      },
    },
  ]);
}
async function loadKbAdmin() {
  const box = $("kbAdmin");
  try {
    const list = await api("/api/admin/kb");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No knowledge entries yet — the assistant will say it doesn't know."));
    for (const k of list) {
      const card = document.createElement("div"); card.className = "row-item card"; card.style.margin = "10px 0";
      const m = document.createElement("div"); m.className = "row-main";
      m.appendChild(el("div", "row-title", k.questionEn || k.questionTe));
      m.appendChild(el("div", "row-sub", "Keywords: " + (k.keywords || []).join(", ")));
      m.appendChild(el("p", "muted", k.answerEn || k.answerTe));
      const edit = el("button", "btn btn-ghost small", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => kbForm(k));
      card.append(m, edit);
      box.appendChild(card);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}
async function loadUsersAdmin() {
  const box = $("usersAdmin");
  try {
    const list = await api("/api/admin/users");
    box.innerHTML = "";
    for (const u of list) box.appendChild(el("p", null, `${u.name} · ${u.email} · ${u.role}`));
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}
function userForm() {
  const wrap = document.createElement("div");
  const nameI = inp("text", "", "Full name");
  const emailI = inp("email", "", "email@office.local");
  const pwI = inp("password", "", "At least 8 characters");
  const roleS = sel(["super_admin", "approver", "office_manager", "content_editor", "grievance_officer", "analyst"], "content_editor");
  wrap.append(field("Name", nameI), field("Email", emailI), grid2(field("Password", pwI), field("Role", roleS)));
  const err = errNode(); wrap.appendChild(err);
  openModal("Add office user", wrap, [
    { label: "Cancel", cls: "btn btn-ghost" },
    {
      label: "Create user", cls: "btn btn-primary", keepOpen: true,
      onClick: async () => {
        try {
          await api("/api/admin/users", { method: "POST", body: JSON.stringify({ name: nameI.value, email: emailI.value, password: pwI.value, role: roleS.value }) });
          closeModal(); showBanner("User created ✓"); loadUsersAdmin();
        } catch (e) { err.textContent = e.message; }
      },
    },
  ]);
}
async function loadAuditAdmin() {
  const box = $("auditAdmin");
  try {
    const list = await api("/api/admin/audit");
    box.innerHTML = "";
    if (!list.length) box.appendChild(el("p", "muted", "No audit entries yet."));
    for (const a of list) {
      const row = document.createElement("div"); row.className = "row-item";
      const m = document.createElement("div"); m.className = "row-main";
      m.appendChild(el("div", "row-title", `${a.action} — ${a.target || ""}`));
      m.appendChild(el("div", "row-sub", `${a.actorName} (${a.role}) · ${fmtDateTime(a.at)}${a.details ? " · " + a.details : ""}`));
      row.appendChild(m);
      box.appendChild(row);
    }
  } catch (e) { box.innerHTML = `<p class="form-error">${e.message}</p>`; }
}

/* ---------- settings / social / report ---------- */
async function loadSettingsAdmin() {
  try {
    const s = await api("/api/settings");
    $("setRepName").value = s.representativeName || "";
    $("setDesignation").value = s.designation || "";
    $("setConstituency").value = s.constituency || "";
    $("setPhone").value = s.officePhone || "";
    $("setWhatsapp").value = s.whatsappNumber || "";
    $("setEmail").value = s.email || "";
    $("setAddress").value = s.address || "";
    $("setHours").value = s.officeHours || "";
    $("setWelcomeEn").value = s.welcomeEn || "";
    $("setWelcomeTe").value = s.welcomeTe || "";
    $("setVideo").value = s.videoIntroUrl || "";
    $("setFb").value = (s.social && s.social.facebook) || "";
    $("setIg").value = (s.social && s.social.instagram) || "";
    $("setX").value = (s.social && s.social.x) || "";
    $("setYt").value = (s.social && s.social.youtube) || "";
  } catch (e) {}
}
async function saveSettingsAdmin() {
  const err = $("settingsError");
  err.textContent = "";
  try {
    await api("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({
        representativeName: $("setRepName").value, designation: $("setDesignation").value, constituency: $("setConstituency").value,
        officePhone: $("setPhone").value, whatsappNumber: $("setWhatsapp").value.replace(/\D/g, ""), email: $("setEmail").value,
        address: $("setAddress").value, officeHours: $("setHours").value,
        welcomeEn: $("setWelcomeEn").value, welcomeTe: $("setWelcomeTe").value, videoIntroUrl: $("setVideo").value,
        social: { facebook: $("setFb").value, instagram: $("setIg").value, x: $("setX").value, youtube: $("setYt").value },
      }),
    });
    showBanner("Settings saved ✓ Public site updated");
  } catch (e) { err.textContent = e.message; }
}
async function loadSocialOptions() {
  try {
    const acts = await api("/api/admin/activities");
    const selNode = $("socialActivity");
    selNode.innerHTML = "";
    const published = acts.filter((a) => a.status === "published");
    for (const a of published) {
      const o = document.createElement("option");
      o.value = a.id; o.textContent = (a.titleEn || a.titleTe || a.id).slice(0, 70);
      selNode.appendChild(o);
    }
    if (!published.length) selNode.appendChild(new Option("No published activities yet", ""));
  } catch (e) {}
}
function postizSaved() {
  try { return JSON.parse(localStorage.getItem("pp.postiz") || "{}"); } catch (e) { return {}; }
}
function postizStatusEl() { return $("postizStatus"); }
async function refreshPostizStatus() {
  const elx = postizStatusEl();
  if (!elx) return;
  try {
    const st = await api("/api/admin/postiz/status");
    if (st.mode === "browser-demo") {
      const saved = postizSaved();
      elx.textContent = saved.apiKey ? `Browser demo: key saved in this browser · ${saved.base || "https://api.postiz.com"}` : "Browser demo: no Postiz key saved yet — paste one above (or use the server build with POSTIZ_API_KEY).";
    } else {
      elx.textContent = st.configured ? `Connected via server key · ${st.base}` : "Server has no POSTIZ_API_KEY yet — set it in host env vars, or paste a key above for this browser demo.";
    }
    const baseI = $("postizBase"), keyI = $("postizKey");
    const saved = postizSaved();
    if (baseI && saved.base) baseI.value = saved.base;
    if (keyI && saved.apiKey) keyI.value = saved.apiKey;
  } catch (e) {
    if (elx) elx.textContent = e.message;
  }
}
async function loadPostizChannels() {
  const statusEl = postizStatusEl();
  const selNode = $("socialChannel"), chips = $("postizChannels");
  try {
    if (statusEl) statusEl.textContent = "Loading channels from Postiz…";
    const list = await api("/api/admin/postiz/integrations");
    selNode.innerHTML = "";
    chips.innerHTML = "";
    if (!list.length) {
      selNode.appendChild(new Option("No channels connected in Postiz yet — connect one below", ""));
      if (statusEl) statusEl.textContent = "Connected to Postiz, but no channels yet. Use “Connect …” buttons below, finish approval there, then reload channels.";
      return;
    }
    for (const c of list) {
      const o = document.createElement("option");
      o.value = c.id;
      o.textContent = `${c.name || c.identifier}${c.profile ? " (@" + c.profile + ")" : ""} · ${c.identifier}${c.refreshNeeded ? " · reconnect needed" : ""}${c.disabled ? " · disabled" : ""}`;
      o.dataset.identifier = c.identifier || "";
      selNode.appendChild(o);
      const chip = el("span", "mini-chip", `${c.name || c.identifier} · ${c.identifier}`);
      chips.appendChild(chip);
    }
    if (statusEl) statusEl.textContent = `✓ ${list.length} channel(s) loaded from Postiz. Pick one below and post.`;
    showBanner(`${list.length} Postiz channel(s) loaded ✓`);
  } catch (e) {
    if (statusEl) statusEl.textContent = e.message;
    showBanner(e.message);
  }
}
async function postizConnect(identifier) {
  try {
    const out = await api("/api/admin/postiz/connect-url?integration=" + encodeURIComponent(identifier));
    if (out.url) window.open(out.url, "_blank", "noopener");
    else showBanner("Postiz did not return a connect link. Open postiz.com and connect the channel there.");
  } catch (e) { showBanner(e.message); }
}
async function publishSocial(mode) {
  const note = $("socialNote");
  const selNode = $("socialChannel");
  const chosen = selNode && selNode.options[selNode.selectedIndex];
  const payload = {
    activityId: $("socialActivity").value,
    integrationId: selNode.value || "",
    identifier: chosen ? (chosen.dataset.identifier || "") : "",
    text: $("socialText").value,
    mode,
    date: $("socialDate").value || "",
  };
  try {
    const out = await api("/api/admin/social/publish", { method: "POST", body: JSON.stringify(payload) });
    note.textContent = out.note || "Done ✓";
    showBanner(out.note || "Done ✓");
  } catch (e) { note.textContent = e.message; }
}
function queueSocial() { return publishSocial("draft"); }
async function buildReport() {
  const month = $("reportMonth").value || new Date().toISOString().slice(0, 7);
  try {
    lastReport = await api("/api/admin/report?month=" + encodeURIComponent(month));
    const out = $("reportOut");
    out.innerHTML = "";
    const card = document.createElement("div"); card.className = "card tilt"; card.dataset.tiltMax = "2";
    card.appendChild(el("h3", null, `Monthly work report — ${lastReport.month}`));
    const grid = el("div", "detail-grid");
    const pairs = [
      ["Activities published", String(lastReport.activities)],
      ["Grievances received", String(lastReport.grievancesReceived)],
      ["Grievances resolved", String(lastReport.grievancesResolved)],
      ["Pending now", String(lastReport.grievancesPending)],
      ["Promises completed", `${lastReport.manifesto.filter((m) => m.status === "Completed").length}/${lastReport.manifesto.length}`],
    ];
    for (const [k, v] of pairs) {
      grid.appendChild(el("span", "kv-label", k));
      grid.appendChild(el("b", null, v));
    }
    card.appendChild(grid);
    card.appendChild(el("h4", null, "Manifesto progress"));
    for (const m of lastReport.manifesto) card.appendChild(el("p", "muted", `${m.titleEn || m.titleTe} — ${m.status} (${m.progressPct || 0}%)`));
    out.appendChild(card);
    $("downloadReportBtn").disabled = false;
    setupTilt(document);
  } catch (e) { showBanner(e.message); }
}
async function downloadReportPdf() {
  if (!lastReport) return;
  await loadJsPdfTop();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const safe = (s) => String(s || "").replace(/[^\x20-\x7E]/g, "-");
  let y = 18;
  const add = (text, size, bold) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size || 11);
    doc.splitTextToSize(safe(text), 180).forEach((line) => {
      if (y > 275) { doc.addPage(); y = 18; }
      doc.text(line, 15, y); y += 6;
    });
    y += 1.5;
  };
  doc.setFillColor(22, 41, 77); doc.rect(0, 0, 210, 26, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(17);
  doc.text(safe(`Monthly Work Report - ${lastReport.month}`), 15, 11);
  doc.setFontSize(10); doc.setFont("helvetica", "normal");
  doc.text(safe(`Generated ${new Date(lastReport.generatedAt).toLocaleDateString("en-IN")}`), 15, 20);
  doc.setTextColor(20, 20, 20);
  y = 38;
  add(`Activities published: ${lastReport.activities}`, 12, true);
  add(`Grievances received: ${lastReport.grievancesReceived} | Resolved: ${lastReport.grievancesResolved} | Pending now: ${lastReport.grievancesPending}`, 11, false);
  add("Manifesto progress:", 12, true);
  for (const m of lastReport.manifesto) add(`- ${m.titleEn || m.titleTe}: ${m.status} (${m.progressPct || 0}%)`, 11, false);
  add("Grievances by ward (public counts only):", 12, true);
  for (const w of lastReport.byWard || []) add(`- ${w.ward}: ${w.total} total, ${w.resolved} resolved, ${w.open} open`, 11, false);
  const filename = `monthly-work-report-${lastReport.month}.pdf`;
  const bridge = window.AndroidBridge;
  if (bridge && typeof bridge.saveAndOpenPdfBase64 === "function") {
    const opened = bridge.saveAndOpenPdfBase64(filename, doc.output("datauristring"));
    if (opened) { showBanner("Report saved ✓ Opening now…"); return; }
  }
  doc.save(filename);
  showBanner("Report PDF downloaded ✓");
}
function loadJsPdfTop() {
  return new Promise((resolve) => {
    if (window.jspdf) return resolve();
    const done = () => resolve();
    const iv = setInterval(() => { if (window.jspdf) { clearInterval(iv); done(); } }, 100);
    setTimeout(() => { clearInterval(iv); done(); }, 8000);
  });
}

/* ---------- tabs / init ---------- */
function switchAdminTab(name) {
  document.querySelectorAll(".atab").forEach((v) => v.classList.toggle("active", v.id === "atab-" + name));
  document.querySelectorAll("[data-atab]").forEach((b) => b.classList.toggle("active", b.dataset.atab === name));
  if (name === "dashboard") loadDashboard();
  if (name === "activities") loadActivitiesAdmin();
  if (name === "grievances") loadGrievancesAdmin();
  if (name === "reviews") loadReviewsAdmin();
  if (name === "manifesto") loadManifestoAdmin();
  if (name === "events") loadEventsAdmin();
  if (name === "volunteers") loadVolunteersAdmin();
  if (name === "kb") loadKbAdmin();
  if (name === "social") { loadSocialOptions(); refreshPostizStatus(); }
  if (name === "settings") loadSettingsAdmin();
  if (name === "users") loadUsersAdmin();
  if (name === "audit") loadAuditAdmin();
}
async function loadAll() {
  loadDashboard(); loadActivitiesAdmin(); loadGrievancesAdmin(); loadReviewsAdmin();
  loadManifestoAdmin(); loadEventsAdmin(); loadVolunteersAdmin(); loadKbAdmin();
  loadSocialOptions(); loadSettingsAdmin(); loadUsersAdmin(); loadAuditAdmin();
  const rm = $("reportMonth");
  if (rm && !rm.value) rm.value = new Date().toISOString().slice(0, 7);
}
function setupTilt(scope) {
  const root = scope || document;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(hover: none)").matches) return;
  root.querySelectorAll(".tilt").forEach((node) => {
    if (node.dataset.tiltBound) return;
    node.dataset.tiltBound = "1";
    const max = parseFloat(node.dataset.tiltMax || "5");
    node.addEventListener("pointermove", (e) => {
      if (e.target.closest && e.target.closest("input, select, textarea, a, button")) return;
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      node.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateY(-2px)`;
      node.style.setProperty("--mx", ((px + 0.5) * 100).toFixed(1) + "%");
      node.style.setProperty("--my", ((py + 0.5) * 100).toFixed(1) + "%");
    });
    node.addEventListener("pointerleave", () => { node.style.transform = ""; });
  });
}
function init() {
  $("loginBtn").addEventListener("click", doLogin);
  $("loginPassword").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
  $("logoutBtn").addEventListener("click", doLogout);
  $("modalClose").addEventListener("click", closeModal);
  $("modalOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeModal(); });
  document.querySelectorAll("[data-atab]").forEach((b) => b.addEventListener("click", () => switchAdminTab(b.dataset.atab)));
  $("newActivityBtn").addEventListener("click", () => activityForm(null));
  $("newManifestoBtn").addEventListener("click", () => manifestoForm(null));
  $("newEventBtn").addEventListener("click", eventForm);
  $("newKbBtn").addEventListener("click", () => kbForm(null));
  $("newUserBtn").addEventListener("click", userForm);
  $("grievanceStatusFilter").addEventListener("change", loadGrievancesAdmin);
  $("saveSettingsBtn").addEventListener("click", saveSettingsAdmin);
  const savePostizBtn = $("postizSaveBtn");
  if (savePostizBtn) savePostizBtn.addEventListener("click", () => {
    const base = ($("postizBase").value || "https://api.postiz.com").trim().replace(/\/$/, "");
    const apiKey = $("postizKey").value.trim();
    localStorage.setItem("pp.postiz", JSON.stringify({ base, apiKey }));
    refreshPostizStatus();
    showBanner(apiKey ? "Postiz key saved in this browser ✓ Now tap “Load my channels”" : "Cleared browser Postiz key");
  });
  const loadPostizBtn = $("postizLoadBtn");
  if (loadPostizBtn) loadPostizBtn.addEventListener("click", loadPostizChannels);
  const nowBtn = $("socialNowBtn");
  if (nowBtn) nowBtn.addEventListener("click", () => publishSocial("now"));
  const schedBtn = $("socialScheduleBtn");
  if (schedBtn) schedBtn.addEventListener("click", () => publishSocial("schedule"));
  const draftBtn = $("socialDraftBtn");
  if (draftBtn) draftBtn.addEventListener("click", () => publishSocial("draft"));
  document.querySelectorAll("[data-connect]").forEach((b) => {
    b.addEventListener("click", () => postizConnect(b.dataset.connect));
  });
  $("buildReportBtn").addEventListener("click", buildReport);
  $("downloadReportBtn").addEventListener("click", downloadReportPdf);
  $("socialActivity").addEventListener("change", async () => {
    try {
      const acts = await api("/api/admin/activities");
      const a = acts.find((x) => x.id === $("socialActivity").value);
      if (a) $("socialText").value = `${a.titleEn || a.titleTe}\n\n${a.bodyEn || a.bodyTe}`;
    } catch (e) {}
  });
  trySession();
}
document.addEventListener("DOMContentLoaded", init);
