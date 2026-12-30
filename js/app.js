"use strict";
/* Politician Platform — public citizen app (EN/TE). Offline-tolerant:
 * grievance drafts survive reload; reads fall back to a friendly message. */
const $ = (id) => document.getElementById(id);
const bridge = window.AndroidBridge || null;

const T = {
  en: {
    nav_home: "Home", nav_activities: "Activities", nav_manifesto: "Manifesto", nav_grievance: "Grievance",
    nav_reviews: "Reviews", nav_events: "Events", nav_track: "Track ticket", nav_qr: "QR",
    hero_title: "Your work. Visible. Accountable.",
    hero_kicker: "Public representative • Constituency office",
    cta_raise: "Raise a grievance", cta_activities: "See daily activities", call_office: "Call office",
    flow_post: "Post", flow_post_s: "Office uploads work", flow_approve: "Approve", flow_approve_s: "Authorised check",
    flow_publish: "Publish", flow_publish_s: "Website + social", flow_respond: "Respond", flow_respond_s: "Citizens raise issues",
    flow_report: "Report", flow_report_s: "Dashboard acts",
    latest_activities: "Latest activities", view_all: "View all →", manifesto_progress: "Manifesto progress",
    cta_band_title: "Facing a problem in your area?", cta_band_text: "Submit it here and get a ticket number instantly. Track it any time — no login needed.",
    upcoming_events: "Upcoming events", activities_sub: "Daily work published after approval — meetings, inspections, camps and community initiatives.",
    manifesto_sub: "Every commitment with honest status and progress. Completion is claimed only with evidence.",
    before_after: "Before & after gallery", before_after_text: "Completed works appear here with before/after photos once the office uploads evidence photos to a promise. (Add photos in Admin → Manifesto evidence.)",
    tab_raise: "Raise a grievance", tab_track: "Track ticket",
    f_name: "Full name *", f_mobile: "Mobile number *", f_ward: "Village / Ward *", f_category: "Issue category",
    f_priority: "Priority (office use)", f_description: "Describe the problem *", f_photo: "Photo (optional)",
    f_location: "Location note (optional)", f_consent: "I agree to the office contacting me on this number about my grievance. My details are never shown publicly.",
    submit_grievance: "Submit grievance", grievance_privacy: "Privacy: your mobile number and description are visible only to authorised office staff. Public tracking shows only ticket, category, ward and status.",
    ticket_number: "Ticket number", track_status: "Track status", track_note: "Only the ticket status is shown — your personal details stay private.",
    grievances_by_area: "Grievances by area (public summary)",
    reviews_sub: "Genuine feedback from citizens, shown after moderation. No fake reviews — ever.",
    write_review: "Write your review", your_rating: "Your rating *", your_feedback: "Your feedback *", submit_review: "Submit review",
    events_sub: "Upcoming public meetings, camps and visits.",
    volunteer_title: "Volunteer registration", volunteer_text: "Interested in helping during events and drives? Register your interest — the office will contact you with your consent.",
    volunteer_interest: "Area of interest", f_consent_short: "I agree to be contacted about volunteer work.", register_volunteer: "Register as volunteer",
    qr_title: "Scan to raise a grievance", qr_text: "Print this at events/offices. Scanning opens the grievance form directly.",
    assistant_title: "Citizen Assistant", assistant_sub: "Approved answers only", assistant_help: "Help",
    contact_office: "Office contact", quick_links: "Quick links", phone_label: "Phone", hours_label: "Office hours",
    footer_note: "Your work. Visible. Accountable. Citizen details submitted here are used only to respond to your grievance and are never displayed publicly.",
    posts: "Posts (30d)", received: "Grievances", resolved: "Resolved", avg_review: "Avg. review",
    empty_activities: "No published activities yet. Check back soon.",
    empty_manifesto: "No manifesto commitments published yet.",
    status_planned: "Planned", status_progress: "In Progress", status_completed: "Completed", status_delayed: "Delayed",
  },
  te: {
    nav_home: "హోమ్", nav_activities: "కార్యకలాపాలు", nav_manifesto: "మేనిఫెస్టో", nav_grievance: "ఫిర్యాదులు",
    nav_reviews: "రివ్యూలు", nav_events: "కార్యక్రమాలు", nav_track: "టికెట్ ట్రాక్ చేయండి", nav_qr: "QR",
    hero_title: "మీ పని. కనిపించేలా. జవాబుదారీతనంతో.",
    hero_kicker: "ప్రజా ప్రతినిధి • నియోజకవర్గ కార్యాలయం",
    cta_raise: "ఫిర్యాదు నమోదు చేయండి", cta_activities: "రోజువారీ కార్యకలాపాలు చూడండి", call_office: "కార్యాలయానికి కాల్ చేయండి",
    flow_post: "పోస్ట్ చేయండి", flow_post_s: "కార్యాలయం పని అప్‌లోడ్ చేస్తుంది", flow_approve: "ఆమోదించండి", flow_approve_s: "అధికారిక తనిఖీ",
    flow_publish: "ప్రచురించండి", flow_publish_s: "వెబ్‌సైట్ + సోషల్", flow_respond: "స్పందించండి", flow_respond_s: "ప్రజలు సమస్యలు లేవనెత్తుతారు",
    flow_report: "నివేదిక", flow_report_s: "డ్యాష్‌బోర్డు చర్యలు తీసుకుంటుంది",
    latest_activities: "ఇటీవలి కార్యకలాపాలు", view_all: "అన్నీ చూడండి →", manifesto_progress: "మేనిఫెస్టో పురోగతి",
    cta_band_title: "మీ ప్రాంతంలో సమస్య ఉందా?", cta_band_text: "ఇక్కడ నమోదు చేసి వెంటనే టికెట్ నంబర్ పొందండి. ఎప్పుడైనా ట్రాక్ చేయవచ్చు — లాగిన్ అవసరం లేదు.",
    upcoming_events: "రాబోయే కార్యక్రమాలు", activities_sub: "ఆమోదం తర్వాత ప్రచురించిన రోజువారీ పని — సమావేశాలు, తనిఖీలు, శిబిరాలు మరియు సామాజిక కార్యక్రమాలు.",
    manifesto_sub: "ప్రతి వాగ్దానానికి నిజమైన స్థితి, పురోగతి. ఆధారం ఉంటేనే పూర్తయింది అని చూపిస్తారు.",
    before_after: "ముందు & తర్వాత గ్యాలరీ", before_after_text: "పూర్తయిన పనుల ముందు/తర్వాత ఫోటోలు ఇక్కడ కనిపిస్తాయి — కార్యాలయం ఆధార ఫోటోలు అప్‌లోడ్ చేసిన తర్వాత. (అడ్మిన్ → మేనిఫెస్టో ఆధారాలలో జోడించండి.)",
    tab_raise: "ఫిర్యాదు నమోదు చేయండి", tab_track: "టికెట్ ట్రాక్ చేయండి",
    f_name: "పూర్తి పేరు *", f_mobile: "మొబైల్ నంబర్ *", f_ward: "గ్రామం / వార్డు *", f_category: "సమస్య రకం",
    f_priority: "ప్రాధాన్యత (కార్యాలయం కోసం)", f_description: "సమస్యను వివరించండి *", f_photo: "ఫోటో (ఐచ్ఛికం)",
    f_location: "స్థలం గమనిక (ఐచ్ఛికం)", f_consent: "ఈ ఫిర్యాదు గురించి కార్యాలయం ఈ నంబర్‌కు సంప్రదించడానికి నేను అంగీకరిస్తున్నాను. నా వివరాలు బహిరంగంగా చూపించరు.",
    submit_grievance: "ఫిర్యాదు పంపండి", grievance_privacy: "గోప్యత: మీ మొబైల్ నంబర్, వివరణ అధికార సిబ్బందికి మాత్రమే కనిపిస్తాయి. బహిరంగ ట్రాకింగ్‌లో టికెట్, రకం, వార్డు, స్థితి మాత్రమే కనిపిస్తుంది.",
    ticket_number: "టికెట్ నంబర్", track_status: "స్థితి తెలుసుకోండి", track_note: "టికెట్ స్థితి మాత్రమే కనిపిస్తుంది — మీ వ్యక్తిగత వివరాలు గోప్యంగా ఉంటాయి.",
    grievances_by_area: "ప్రాంతాలవారీ ఫిర్యాదులు (బహిరంగ సారాంశం)",
    reviews_sub: "ప్రజల నిజమైన అభిప్రాయం, మోడరేషన్ తర్వాత చూపిస్తారు. నకిలీ రివ్యూలు ఎప్పుడూ లేవు.",
    write_review: "మీ రివ్యూ రాయండి", your_rating: "మీ రేటింగ్ *", your_feedback: "మీ అభిప్రాయం *", submit_review: "రివ్యూ పంపండి",
    events_sub: "రాబోయే బహిరంగ సమావేశాలు, శిబిరాలు మరియు సందర్శనలు.",
    volunteer_title: "వాలంటీర్ నమోదు", volunteer_text: "కార్యక్రమాలు, డ్రైవ్‌లలో సహాయం చేయాలనుకుంటున్నారా? మీ ఆసక్తిని నమోదు చేయండి — మీ అనుమతితో కార్యాలయం సంప్రదిస్తుంది.",
    volunteer_interest: "ఆసక్తి ఉన్న రంగం", f_consent_short: "వాలంటీర్ పని గురించి సంప్రదించడానికి నేను అంగీకరిస్తున్నాను.", register_volunteer: "వాలంటీర్‌గా నమోదు చేయండి",
    qr_title: "ఫిర్యాదు కోసం స్కాన్ చేయండి", qr_text: "కార్యక్రమాలు/కార్యాలయాల వద్ద ముద్రించండి. స్కాన్ చేస్తే నేరుగా ఫిర్యాదు ఫారం తెరుచుకుంటుంది.",
    assistant_title: "పౌర సహాయకుడు", assistant_sub: "ఆమోదిత సమాధానాలు మాత్రమే", assistant_help: "సహాయం",
    contact_office: "కార్యాలయ సంప్రదింపు", quick_links: "త్వరిత లింకులు", phone_label: "ఫోన్", hours_label: "కార్యాలయ వేళలు",
    footer_note: "మీ పని. కనిపించేలా. జవాబుదారీతనంతో. ఇక్కడ ఇచ్చిన పౌర వివరాలు మీ ఫిర్యాదుకు స్పందించడానికి మాత్రమే వాడతారు, బహిరంగంగా ఎప్పుడూ చూపించరు.",
    posts: "పోస్టులు (30 రోజులు)", received: "ఫిర్యాదులు", resolved: "పరిష్కారమైనవి", avg_review: "సగటు రివ్యూ",
    empty_activities: "ఇంకా ప్రచురించిన కార్యకలాపాలు లేవు. త్వరలో మళ్లీ చూడండి.",
    empty_manifesto: "ఇంకా మేనిఫెస్టో వాగ్దానాలు ప్రచురించలేదు.",
    status_planned: "ప్రణాళిక", status_progress: "ప్రగతిలో ఉంది", status_completed: "పూర్తయింది", status_delayed: "ఆలస్యం",
  },
};

let LANG = localStorage.getItem("pp.lang") || "en";
let SETTINGS = null;
let selectedRating = 0;

function t(key) { return (T[LANG] && T[LANG][key]) || T.en[key] || key; }
function loc(en, te) { return LANG === "te" ? (te || en) : en; }
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function fmtDate(key) {
  if (!key) return "—";
  const d = new Date(key.length === 10 ? key + "T00:00:00" : key);
  if (Number.isNaN(d.getTime())) return String(key);
  return d.toLocaleDateString(LANG === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function statusTag(status) {
  const map = { Planned: "grey", "In Progress": "amber", Completed: "green", Delayed: "red" };
  const labelKey = { Planned: "status_planned", "In Progress": "status_progress", Completed: "status_completed", Delayed: "status_delayed" }[status];
  const s = el("span", "tag " + (map[status] || "grey"), labelKey ? t(labelKey) : status);
  return s;
}
async function api(path, opts) {
  if (window.PoliticianDemoApi) return window.PoliticianDemoApi.fetch(path, opts || {});
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...(opts || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data;
}

/* ---------- language ---------- */
function applyLang() {
  localStorage.setItem("pp.lang", LANG);
  document.documentElement.lang = LANG;
  document.body.dataset.lang = LANG;
  document.querySelectorAll("[data-i18n]").forEach((n) => { n.textContent = t(n.dataset.i18n); });
  $("langToggle").textContent = LANG === "te" ? "తెలుగు | EN" : "EN | తెలుగు";
  if (SETTINGS) applySettings(SETTINGS);
  loadHome();
  loadActivities();
  loadManifesto();
  loadReviews();
  loadEvents();
  loadWards();
  renderStars();
  const inp = $("activitySearch");
  if (inp) inp.placeholder = LANG === "te" ? "కార్యకలాపాలు వెతకండి…" : "Search activities…";
  const ai = $("assistantInput");
  if (ai) ai.placeholder = LANG === "te" ? "కార్యకలాపాలు, ఫిర్యాదులు, మేనిఫెస్టో గురించి అడగండి…" : "Ask about activities, grievances, manifesto…";
}
$("langToggle").addEventListener("click", () => { LANG = LANG === "te" ? "en" : "te"; applyLang(); });

/* ---------- navigation ---------- */
function switchView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.nav === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "grievance") { /* stay */ }
}
document.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.nav)));

/* ---------- settings / hero ---------- */
function applySettings(s) {
  SETTINGS = s;
  $("brandName").textContent = s.representativeName;
  $("brandConstituency").textContent = s.constituency;
  $("heroName").textContent = s.representativeName;
  $("heroDesignation").textContent = s.designation;
  $("heroConstituency").textContent = s.constituency;
  $("heroWelcome").textContent = LANG === "te" ? (s.welcomeTe || s.welcomeEn) : s.welcomeEn;
  $("footerName").textContent = s.representativeName;
  $("footerConstituency").textContent = s.constituency;
  $("footerAddress").textContent = s.address || "";
  $("footerHours").textContent = s.officeHours || "";
  const phone = String(s.officePhone || "").replace(/[^\d+]/g, "");
  $("footerPhone").textContent = s.officePhone || "";
  $("footerPhone").href = "tel:" + phone;
  $("heroCallBtn").href = "tel:" + phone;
  $("assistantCall").href = "tel:" + phone;
  const wa = String(s.whatsappNumber || "").replace(/\D/g, "");
  $("assistantWa").href = wa ? `https://wa.me/${wa}` : "#";
  const socials = [
    ["Facebook", s.social && s.social.facebook], ["Instagram", s.social && s.social.instagram],
    ["X", s.social && s.social.x], ["YouTube", s.social && s.social.youtube],
  ].filter(([, u]) => u);
  for (const holder of [$("socialRow"), $("footerSocial")]) {
    holder.innerHTML = "";
    for (const [name, url] of socials) {
      const a = el("a", "social-chip", name);
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      holder.appendChild(a);
    }
  }
  if (s.videoIntroUrl) {
    const photo = $("heroPhoto");
    photo.innerHTML = "";
    const iframe = document.createElement("iframe");
    iframe.src = s.videoIntroUrl; iframe.title = "Introduction video";
    iframe.style.cssText = "width:100%;height:100%;border:0;border-radius:18px";
    iframe.setAttribute("allow", "accelerometer; autoplay; encrypted-media; picture-in-picture");
    iframe.allowFullscreen = true;
    photo.appendChild(iframe);
  }
}
async function loadSettings() {
  try { applySettings(await api("/api/settings")); }
  catch (e) { /* keep placeholders offline */ }
}

/* ---------- activities ---------- */
function activityCard(a) {
  const card = el("article", "activity-card tilt");
  card.dataset.tiltMax = "3";
  const media = el("div", "activity-media");
  const first = (a.media || [])[0];
  if (first && first.kind === "image" && first.url) {
    const img = document.createElement("img");
    img.src = first.url; img.alt = ""; img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:13px";
    media.appendChild(img);
  } else if (first && first.kind === "video" && first.url) {
    const vid = document.createElement("video");
    vid.src = first.url; vid.controls = true; vid.playsInline = true;
    vid.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:13px";
    media.appendChild(vid);
  } else {
    media.textContent = a.category === "Health camp" ? "🩺" : a.category === "School visit" ? "🏫" : "🛣️";
  }
  card.appendChild(media);
  const tag = el("span", "tag", a.category || (LANG === "te" ? "కార్యకలాపం" : "Activity"));
  card.appendChild(tag);
  card.appendChild(el("h3", null, LANG === "te" ? (a.titleTe || a.titleEn) : (a.titleEn || a.titleTe)));
  card.appendChild(el("p", "muted", LANG === "te" ? (a.bodyTe || a.bodyEn) : (a.bodyEn || a.bodyTe)));
  const meta = el("p", "small muted", `📍 ${a.location || "—"} · ${fmtDate(a.dateKey)}`);
  card.appendChild(meta);
  if (a.projectRef) card.appendChild(el("p", "small", "🔗 " + a.projectRef));
  return card;
}
async function loadActivities() {
  const homeBox = $("homeActivities"), grid = $("activitiesGrid");
  try {
    const cat = grid ? $("activityCategory").value : "";
    const q = grid ? $("activitySearch").value : "";
    const params = new URLSearchParams();
    if (cat) params.set("category", cat);
    if (q) params.set("q", q);
    const list = await api("/api/activities" + (params.toString() ? "?" + params : ""));
    if (homeBox) {
      homeBox.innerHTML = "";
      if (!list.length) homeBox.appendChild(el("p", "muted", t("empty_activities")));
      list.slice(0, 3).forEach((a) => homeBox.appendChild(activityCard(a)));
    }
    if (grid) {
      grid.innerHTML = "";
      if (!list.length) grid.appendChild(el("p", "muted", t("empty_activities")));
      list.forEach((a) => grid.appendChild(activityCard(a)));
      const cats = [...new Set(list.map((a) => a.category).filter(Boolean))];
      const sel = $("activityCategory");
      const current = sel.value;
      sel.innerHTML = `<option value="">${LANG === "te" ? "అన్ని రకాలు" : "All categories"}</option>`;
      for (const c of cats) sel.appendChild(new Option(c, c));
      sel.value = current;
    }
    const heroStats = $("heroStats");
    if (heroStats) {
      heroStats.innerHTML = "";
      const stats = [[String(list.length), LANG === "te" ? "ఈరోజు పోస్టులు" : "Latest posts"]];
      // keep hero stats light: posts count from activities endpoint is current list; refined below in loadHome
      for (const [v, l] of stats) {
        const d = el("div", "hero-stat");
        d.append(el("b", null, v), el("span", null, l));
        heroStats.appendChild(d);
      }
    }
  } catch (e) {
    if (grid) grid.innerHTML = `<p class="muted">${LANG === "te" ? "కార్యకలాపాలు లోడ్ కాలేదు. కొంతసేపటి తర్వాత మళ్లీ ప్రయత్నించండి." : "Activities couldn't load. Please try again in a moment."}</p>`;
  }
  setupTilt(document);
}

/* ---------- manifesto ---------- */
function manifestoCard(m) {
  const card = el("article", "manifesto-card tilt");
  card.dataset.tiltMax = "3";
  const head = document.createElement("div");
  head.style.cssText = "display:flex;justify-content:space-between;gap:10px;align-items:flex-start";
  head.appendChild(el("span", "tag teal", m.category || "Promise"));
  head.appendChild(statusTag(m.status));
  card.appendChild(head);
  card.appendChild(el("h3", null, LANG === "te" ? (m.titleTe || m.titleEn) : (m.titleEn || m.titleTe)));
  card.appendChild(el("p", "muted", LANG === "te" ? (m.descriptionTe || m.descriptionEn) : (m.descriptionEn || m.descriptionTe)));
  const track = el("div", "progress-track");
  const fill = el("div", "progress-fill");
  fill.style.width = (m.progressPct || 0) + "%";
  track.appendChild(fill);
  card.append(track);
  card.appendChild(el("p", "small muted", `${m.progressPct || 0}% · ${m.targetArea || ""} · ${LANG === "te" ? "లక్ష్యం" : "Target"} ${fmtDate(m.plannedDate)} · ${LANG === "te" ? "చివరి నవీకరణ" : "Updated"} ${fmtDate(m.updatedAt)}`));
  const ev = [...(m.evidence || []), ...(m.docs || [])];
  if (ev.length) {
    const row = el("div", "chip-row");
    for (const e of ev) {
      const a = el("a", "chip-btn", "📎 " + (e.name || "Evidence"));
      if (e.url) { a.href = e.url; a.target = "_blank"; a.rel = "noopener"; }
      row.appendChild(a);
    }
    card.appendChild(row);
  }
  return card;
}
async function loadManifesto() {
  try {
    const list = await api("/api/manifesto");
    const status = $("manifestoStatusFilter").value;
    const filtered = list.filter((m) => !status || m.status === status);
    const grid = $("manifestoGrid");
    grid.innerHTML = "";
    if (!filtered.length) grid.appendChild(el("p", "muted", t("empty_manifesto")));
    filtered.forEach((m) => grid.appendChild(manifestoCard(m)));
    const home = $("homeManifesto");
    if (home) {
      home.innerHTML = "";
      list.slice(0, 3).forEach((m) => home.appendChild(manifestoCard(m)));
    }
    const ba = $("beforeAfterGrid");
    if (ba) {
      ba.innerHTML = "";
      const withEvidence = list.filter((m) => m.evidence && m.evidence.length);
      if (!withEvidence.length) ba.appendChild(el("p", "muted", LANG === "te" ? "ఆధార ఫోటోలు అప్‌లోడ్ చేసిన తర్వాత ఇక్కడ కనిపిస్తాయి." : "Evidence photos will appear here once the office uploads them."));
      for (const m of withEvidence) {
        const box = el("div", "ba-box");
        box.textContent = `${LANG === "te" ? (m.titleTe || m.titleEn) : (m.titleEn || m.titleTe)} — ${(m.evidence || []).map((e) => e.name).join(", ")}`;
        ba.appendChild(box);
      }
    }
  } catch (e) { /* placeholders remain */ }
  setupTilt(document);
}

/* ---------- home stats ---------- */
async function loadHome() {
  try {
    const [acts, man, revs] = await Promise.all([
      api("/api/activities").catch(() => []),
      api("/api/manifesto").catch(() => []),
      api("/api/reviews").catch(() => []),
    ]);
    const done = man.filter((m) => m.status === "Completed").length;
    const avg = revs.length ? (revs.reduce((a, r) => a + r.rating, 0) / revs.length).toFixed(1) : "—";
    const box = $("heroStats");
    box.innerHTML = "";
    for (const [v, l] of [[String(acts.length), t("posts")], [String(done) + "/" + String(man.length), LANG === "te" ? "వాగ్దానాలు పూర్తి" : "Promises done"], [avg + " ★", t("avg_review")]]) {
      const d = el("div", "hero-stat");
      d.append(el("b", null, v), el("span", null, l));
      box.appendChild(d);
    }
    const homeActs = $("homeActivities");
    if (homeActs && !homeActs.children.length) {
      acts.slice(0, 3).forEach((a) => homeActs.appendChild(activityCard(a)));
    }
  } catch (e) {}
}

/* ---------- events ---------- */
async function loadEvents() {
  const grid = $("eventsGrid"), home = $("homeEvents");
  try {
    const list = await api("/api/events");
    for (const box of [grid, home]) {
      if (!box) continue;
      box.innerHTML = "";
      if (!list.length) box.appendChild(el("p", "muted", LANG === "te" ? "రాబోయే కార్యక్రమాలు లేవు." : "No upcoming events yet."));
      (box === home ? list.slice(0, 3) : list).forEach((e) => {
        const card = el("article", "event-card tilt");
        card.dataset.tiltMax = "3";
        card.appendChild(el("span", "tag purple", `${fmtDate(e.dateKey)}${e.time ? " · " + e.time : ""}`));
        card.appendChild(el("h3", null, LANG === "te" ? (e.titleTe || e.titleEn) : (e.titleEn || e.titleTe)));
        card.appendChild(el("p", "muted", LANG === "te" ? (e.descriptionTe || e.descriptionEn) : (e.descriptionEn || e.descriptionTe)));
        card.appendChild(el("p", "small muted", "📍 " + (e.venue || "")));
        box.appendChild(card);
      });
    }
  } catch (e) {}
  setupTilt(document);
}

/* ---------- grievance ---------- */
function saveGrievanceDraft() {
  try {
    localStorage.setItem("pp.grievanceDraft", JSON.stringify({
      name: $("gName").value, phone: $("gPhone").value, ward: $("gWard").value,
      category: $("gCategory").value, description: $("gDescription").value,
      locationNote: $("gLocation").value, priority: $("gPriority").value,
    }));
  } catch (e) {}
}
function restoreGrievanceDraft() {
  try {
    const d = JSON.parse(localStorage.getItem("pp.grievanceDraft") || "{}");
    if (d.name) $("gName").value = d.name;
    if (d.phone) $("gPhone").value = d.phone;
    if (d.ward) $("gWard").value = d.ward;
    if (d.category) $("gCategory").value = d.category;
    if (d.description) $("gDescription").value = d.description;
    if (d.locationNote) $("gLocation").value = d.locationNote;
    if (d.priority) $("gPriority").value = d.priority;
  } catch (e) {}
}
async function submitGrievance(ev) {
  ev.preventDefault();
  const err = $("grievanceError");
  err.textContent = "";
  $("grievanceDone").hidden = true;
  const file = $("gPhoto").files && $("gPhoto").files[0];
  try {
    const out = await api("/api/grievances", {
      method: "POST",
      body: JSON.stringify({
        name: $("gName").value, phone: $("gPhone").value, ward: $("gWard").value,
        category: $("gCategory").value, priority: $("gPriority").value,
        description: $("gDescription").value, locationNote: $("gLocation").value,
        photoName: file ? file.name : "", consent: $("gConsent").checked,
      }),
    });
    localStorage.removeItem("pp.grievanceDraft");
    const done = $("grievanceDone");
    done.hidden = false;
    done.innerHTML = "";
    done.appendChild(el("b", null, LANG === "te" ? "ధన్యవాదాలు! మీ ఫిర్యాదు నమోదైంది." : "Thank you! Your grievance is registered."));
    done.appendChild(document.createElement("br"));
    done.appendChild(document.createTextNode(`${LANG === "te" ? "టికెట్ నంబర్" : "Ticket number"}: `));
    const strong = el("b", null, out.ticket);
    done.appendChild(strong);
    done.appendChild(document.createElement("br"));
    done.appendChild(document.createTextNode(LANG === "te" ? "ఈ నంబర్‌ను భద్రపరచుకోండి — పైన “ట్రాక్ టికెట్”లో స్థితి చూడవచ్చు." : "Please save this number — track it under “Track ticket” above."));
    const trackBtn = el("button", "btn btn-primary", LANG === "te" ? "ఇప్పుడే ట్రాక్ చేయండి" : "Track it now");
    trackBtn.type = "button";
    trackBtn.style.marginTop = "10px";
    trackBtn.addEventListener("click", () => { $("segTrack").click(); $("trackTicket").value = out.ticket; doTrack("trackTicket", "trackResult"); });
    done.appendChild(document.createElement("br"));
    done.appendChild(trackBtn);
    $("gDescription").value = "";
    loadWards();
  } catch (e) {
    err.textContent = e.message;
  }
}
async function doTrack(inputId, resultId) {
  const ticket = $(inputId).value.trim();
  const box = $(resultId === "trackResult" ? "trackResult" : "trackResult2");
  box.innerHTML = "";
  if (!ticket) { box.appendChild(el("p", "form-error", LANG === "te" ? "టికెట్ నంబర్ నమోదు చేయండి." : "Enter your ticket number.")); return; }
  try {
    const g = await api("/api/track?ticket=" + encodeURIComponent(ticket));
    const wrap = document.createElement("div");
    wrap.className = "card";
    wrap.appendChild(el("h3", null, `${g.ticket} · ${g.category}`));
    wrap.appendChild(el("p", "muted", `${g.ward} · ${fmtDate(g.createdAt)}`));
    const order = ["Submitted", "Received", "Assigned", "In Progress", "Resolved", "Closed"];
    const currentIdx = order.indexOf(g.status);
    const ul = el("ul", "timeline");
    order.forEach((st, i) => {
      const li = document.createElement("li");
      li.className = i < currentIdx ? "done" : i === currentIdx ? "current" : "";
      const dot = el("span", "dot", i < currentIdx ? "✓" : String(i + 1));
      li.append(dot, el("span", null, st));
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    if (g.resolutionNote) wrap.appendChild(el("p", "muted", (LANG === "te" ? "పరిష్కారం: " : "Resolution: ") + g.resolutionNote));
    box.appendChild(wrap);
  } catch (e) {
    box.appendChild(el("p", "form-error", e.message));
  }
}
async function loadWards() {
  const box = $("wardStats");
  if (!box) return;
  try {
    const rows = await api("/api/wards");
    box.innerHTML = "";
    if (!rows.length) { box.appendChild(el("p", "muted", LANG === "te" ? "ఇంకా డేటా లేదు." : "No grievance data yet.")); return; }
    const max = Math.max(1, ...rows.map((r) => r.total));
    for (const r of rows) {
      const row = document.createElement("div"); row.className = "bar-row";
      row.appendChild(el("span", null, r.ward));
      const track = el("div", "bar-track");
      const fill = el("div", "bar-fill");
      fill.style.width = Math.round((r.total / max) * 100) + "%";
      track.appendChild(fill);
      row.append(track, el("b", null, String(r.total)));
      box.appendChild(row);
    }
    const note = el("p", "small muted", LANG === "te" ? "వ్యక్తిగత వివరాలు చూపించము — సంఖ్యలు మాత్రమే." : "No personal details are shown — counts only.");
    box.appendChild(note);
  } catch (e) {}
}

/* ---------- reviews ---------- */
function renderStars() {
  const row = $("starRow");
  if (!row) return;
  row.innerHTML = "";
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "star-btn" + (i <= selectedRating ? " on" : "");
    b.textContent = "★";
    b.setAttribute("aria-label", i + " stars");
    b.addEventListener("click", () => { selectedRating = i; renderStars(); });
    row.appendChild(b);
  }
}
async function loadReviews() {
  const grid = $("reviewsGrid"), summary = $("reviewsSummary");
  try {
    const list = await api("/api/reviews");
    if (summary) {
      summary.innerHTML = "";
      const avg = list.length ? (list.reduce((a, r) => a + r.rating, 0) / list.length).toFixed(1) : "—";
      summary.appendChild(el("p", null, `${LANG === "te" ? "మొత్తం రివ్యూలు" : "Total reviews"}: ${list.length} · ${LANG === "te" ? "సగటు" : "Average"}: ${avg} ★`));
    }
    if (grid) {
      grid.innerHTML = "";
      if (!list.length) grid.appendChild(el("p", "muted", LANG === "te" ? "ఇంకా ఆమోదించిన రివ్యూలు లేవు. మొదటి వారు మీరే కావచ్చు!" : "No approved reviews yet — be the first!"));
      list.forEach((r) => {
        const card = el("article", "review-card tilt");
        card.dataset.tiltMax = "3";
        card.appendChild(el("div", "stars", "★".repeat(r.rating) + "☆".repeat(5 - r.rating)));
        card.appendChild(el("p", null, "“" + r.text + "”"));
        card.appendChild(el("p", "small muted", `${r.name}${r.ward ? " · " + r.ward : ""} · ${fmtDate(r.createdAt)}`));
        grid.appendChild(card);
      });
    }
  } catch (e) {}
  setupTilt(document);
}
async function submitReview(ev) {
  ev.preventDefault();
  const err = $("reviewError");
  err.textContent = "";
  $("reviewDone").hidden = true;
  try {
    const out = await api("/api/reviews", {
      method: "POST",
      body: JSON.stringify({ rating: selectedRating, text: $("rText").value, name: $("rName").value, ward: $("rWard").value }),
    });
    const done = $("reviewDone");
    done.hidden = false;
    done.textContent = out.message;
    $("rText").value = "";
    selectedRating = 0; renderStars();
    loadReviews();
  } catch (e) { err.textContent = e.message; }
}

/* ---------- volunteer ---------- */
async function submitVolunteer(ev) {
  ev.preventDefault();
  const err = $("volunteerError");
  err.textContent = "";
  $("volunteerDone").hidden = true;
  try {
    const out = await api("/api/volunteers", {
      method: "POST",
      body: JSON.stringify({ name: $("vName").value, phone: $("vPhone").value, area: $("vArea").value, interest: $("vInterest").value, consent: $("vConsent").checked }),
    });
    const done = $("volunteerDone");
    done.hidden = false;
    done.textContent = out.message;
  } catch (e) { err.textContent = e.message; }
}

/* ---------- QR modal ---------- */
function openQrModal() {
  const img = $("grievanceQrImg");
  const url = location.origin + location.pathname.replace(/[^/]*$/, "") + "#/grievance";
  try {
    const holder = document.createElement("div");
    new QRCode(holder, { text: url, width: 640, height: 640, correctLevel: QRCode.CorrectLevel.M });
    const canvas = holder.querySelector("canvas");
    const image = holder.querySelector("img");
    img.src = canvas ? canvas.toDataURL("image/png") : (image ? image.src : "");
  } catch (e) { img.removeAttribute("src"); }
  $("qrModal").hidden = false;
}

/* ---------- assistant ---------- */
const SUGGESTIONS = [
  { en: "How do I report a water problem?", te: "నీటి సమస్యను ఎలా నివేదించాలి?" },
  { en: "How do I track my complaint?", te: "నా ఫిర్యాదు స్థితిని ఎలా తెలుసుకోవాలి?" },
  { en: "Show manifesto progress", te: "మేనిఫెస్టో పురోగతి చూపించండి" },
  { en: "How do I talk to the office?", te: "కార్యాలయంతో ఎలా మాట్లాడాలి?" },
];
function addMsg(text, who, source) {
  const box = $("assistantMessages");
  const m = el("div", "msg " + who, text);
  if (source) {
    const s = el("span", "src", source);
    m.appendChild(document.createElement("br"));
    m.appendChild(s);
  }
  box.appendChild(m);
  box.scrollTop = box.scrollHeight;
  return m;
}
function renderSuggestions() {
  const box = $("assistantSuggestions");
  box.innerHTML = "";
  for (const s of SUGGESTIONS) {
    const b = el("button", "chip-btn", LANG === "te" ? s.te : s.en);
    b.type = "button";
    b.addEventListener("click", () => askAssistant(LANG === "te" ? s.te : s.en));
    box.appendChild(b);
  }
}
async function askAssistant(question) {
  const q = String(question || "").trim();
  if (!q) return;
  addMsg(q, "user");
  $("assistantInput").value = "";
  const pending = addMsg(LANG === "te" ? "ఆలోచిస్తున్నాను…" : "Thinking…", "bot");
  try {
    const out = await api("/api/assistant", { method: "POST", body: JSON.stringify({ question: q, lang: LANG }) });
    pending.textContent = out.text;
    if (out.source) {
      const s = el("span", "src", out.source);
      pending.appendChild(document.createElement("br"));
      pending.appendChild(s);
    }
    if (out.action === "grievance") {
      const b = el("button", "btn btn-primary small", t("cta_raise"));
      b.type = "button"; b.style.marginTop = "8px";
      b.addEventListener("click", () => { switchView("grievance"); $("assistantPanel").hidden = true; });
      pending.appendChild(document.createElement("br"));
      pending.appendChild(b);
    }
  } catch (e) {
    pending.textContent = LANG === "te" ? "క్షమించండి, ఇప్పుడు సమాధానం ఇవ్వలేను. దయచేసి కాల్ చేయండి." : "Sorry, I can't answer right now. Please call the office.";
  }
  $("assistantMessages").scrollTop = $("assistantMessages").scrollHeight;
}

/* ---------- tilt ---------- */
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

/* ---------- init ---------- */
function init() {
  // deep link: #/grievance (QR codes point here)
  if (location.hash === "#/grievance") setTimeout(() => switchView("grievance"), 50);
  $("grievanceForm").addEventListener("submit", submitGrievance);
  $("reviewForm").addEventListener("submit", submitReview);
  $("volunteerForm").addEventListener("submit", submitVolunteer);
  ["gName", "gPhone", "gWard", "gDescription", "gLocation"].forEach((id) => $(id).addEventListener("input", saveGrievanceDraft));
  restoreGrievanceDraft();
  $("segRaise").addEventListener("click", () => {
    $("segRaise").classList.add("active"); $("segTrack").classList.remove("active");
    $("panelRaise").hidden = false; $("panelTrack").hidden = true;
  });
  $("segTrack").addEventListener("click", () => {
    $("segTrack").classList.add("active"); $("segRaise").classList.remove("active");
    $("panelRaise").hidden = true; $("panelTrack").hidden = false;
  });
  $("trackBtn").addEventListener("click", () => doTrack("trackTicket", "trackResult"));
  $("trackBtn2").addEventListener("click", () => doTrack("trackTicket2", "trackResult2"));
  $("trackTicket").addEventListener("keydown", (e) => { if (e.key === "Enter") doTrack("trackTicket", "trackResult"); });
  $("trackTicket2").addEventListener("keydown", (e) => { if (e.key === "Enter") doTrack("trackTicket2", "trackResult2"); });
  $("activitySearch").addEventListener("input", loadActivities);
  $("activityCategory").addEventListener("change", loadActivities);
  $("manifestoStatusFilter").addEventListener("change", loadManifesto);
  $("qrNavBtn").addEventListener("click", openQrModal);
  $("qrClose").addEventListener("click", () => { $("qrModal").hidden = true; });
  $("qrModal").addEventListener("click", (e) => { if (e.target === e.currentTarget) $("qrModal").hidden = true; });
  $("qrDownloadBtn").addEventListener("click", () => {
    const src = $("grievanceQrImg").src;
    if (!src) return;
    const a = document.createElement("a");
    a.href = src; a.download = "grievance-qr.png"; a.click();
  });
  $("assistantFab").addEventListener("click", () => {
    $("assistantPanel").hidden = false;
    if (!$("assistantMessages").children.length) {
      addMsg(LANG === "te" ? "నమస్కారం! నేను ఆమోదిత సమాచారం మాత్రమే చెబుతాను. ఏదైనా అడగండి." : "Namaskaram! I only share approved public information. Ask me anything.", "bot");
    }
    $("assistantInput").focus();
  });
  $("assistantClose").addEventListener("click", () => { $("assistantPanel").hidden = true; });
  $("assistantGrievance").addEventListener("click", () => { switchView("grievance"); $("assistantPanel").hidden = true; });
  $("assistantForm").addEventListener("submit", (e) => { e.preventDefault(); askAssistant($("assistantInput").value); });
  renderSuggestions();
  renderStars();
  applyLang();
  loadSettings().then(() => applyLang());
  setupTilt(document);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
document.addEventListener("DOMContentLoaded", init);
