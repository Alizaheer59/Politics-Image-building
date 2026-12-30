"use strict";
/* Politician Digital Presence Platform — data layer (zero dependencies).
 * Works standalone (JSON file / in-memory) and mirrors the Supabase schema
 * in supabase/schema.sql 1:1 for production migration.
 * Money/PII rule: citizen phone + grievance details are NEVER returned by
 * public-facing public*() views — only ticket, category, ward, status, dates.
 */
(function (global) {
  const fs = typeof require !== "undefined" ? require("fs") : null;
  const path = typeof require !== "undefined" ? require("path") : null;
  const crypto = typeof require !== "undefined" ? require("crypto") : null;

  const ENV = (typeof process !== "undefined" && process && process.env) ? process.env : {};
  const DB_FILE = ENV.POLITICIAN_DB_FILE || (path ? path.join(__dirname, "..", "data", "db.json") : "db.json");
  const IS_SERVER = typeof window === "undefined";

  function uid(prefix) {
    if (crypto && crypto.randomUUID) return prefix + "-" + crypto.randomUUID().slice(0, 8);
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }
  function nowISO() { return new Date().toISOString(); }
  function todayKey(d) {
    const x = d instanceof Date ? d : new Date();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }
  function clone(o) { return typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o)); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }
  function hashPassword(pw) {
    if (crypto && crypto.pbkdf2Sync) {
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = crypto.pbkdf2Sync(String(pw), salt, 60000, 32, "sha256").toString("hex");
      return `pbkdf2$60000$${salt}$${hash}`;
    }
    // Browser-only demo fallback (NOT for real credential storage — server build uses PBKDF2).
    let h = 2166136261;
    const s = "demo::" + String(pw);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "demo$" + (h >>> 0).toString(16) + "$" + String(pw).length;
  }
  function verifyPassword(pw, stored) {
    if (!stored) return false;
    const parts = String(stored).split("$");
    if (parts[0] === "demo") {
      let h = 2166136261;
      const s = "demo::" + String(pw);
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(16) === parts[1] && String(pw).length === parseInt(parts[2], 10);
    }
    if (!crypto || !crypto.pbkdf2Sync || parts.length !== 4 || parts[0] !== "pbkdf2") return false;
    const iter = parseInt(parts[1], 10) || 60000;
    const calc = crypto.pbkdf2Sync(String(pw), parts[2], iter, 32, "sha256").toString("hex");
    const a = Buffer.from(calc, "hex"), b = Buffer.from(parts[3], "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const ROLES = ["super_admin", "approver", "office_manager", "content_editor", "grievance_officer", "analyst"];
  const ROLE_PERMS = {
    super_admin: ["*"],
    approver: ["content.approve", "social.publish", "grievance.read", "grievance.update", "reviews.moderate", "analytics.read", "media.read", "chatbot.read"],
    office_manager: ["content.create", "content.read", "social.publish", "grievance.read", "grievance.update", "grievance.assign", "reviews.moderate", "events.manage", "media.read", "chatbot.read", "analytics.read", "volunteers.read"],
    content_editor: ["content.create", "content.read", "media.read", "chatbot.read"],
    grievance_officer: ["grievance.read", "grievance.update"],
    analyst: ["analytics.read", "grievance.read", "reviews.read"],
  };
  function hasPerm(role, perm) {
    const list = ROLE_PERMS[role] || [];
    return list.includes("*") || list.includes(perm);
  }

  const STATUSES = ["Submitted", "Received", "Assigned", "In Progress", "Resolved", "Closed"];
  const CONTENT_STATUSES = ["draft", "pending", "approved", "rejected", "published"];
  const MANIFESTO_STATUSES = ["Planned", "In Progress", "Completed", "Delayed"];
  const ISSUE_CATEGORIES = ["Roads", "Water", "Drainage", "Street Lights", "Sanitation", "Health", "Education", "Electricity", "Other"];

  function seedUsers() {
    // Demo-only accounts. Change passwords immediately for any real deployment.
    return [
      { id: "u-super", name: "Super Admin (demo)", email: "admin@office.local", role: "super_admin", passwordHash: hashPassword("Admin@123"), active: true, createdAt: nowISO() },
      { id: "u-approver", name: "Approver (demo)", email: "approver@office.local", role: "approver", passwordHash: hashPassword("Approve@123"), active: true, createdAt: nowISO() },
      { id: "u-manager", name: "Office Manager (demo)", email: "manager@office.local", role: "office_manager", passwordHash: hashPassword("Manager@123"), active: true, createdAt: nowISO() },
      { id: "u-editor", name: "Content Editor (demo)", email: "editor@office.local", role: "content_editor", passwordHash: hashPassword("Editor@123"), active: true, createdAt: nowISO() },
      { id: "u-officer", name: "Grievance Officer (demo)", email: "officer@office.local", role: "grievance_officer", passwordHash: hashPassword("Officer@123"), active: true, createdAt: nowISO() },
    ];
  }

  function seedState() {
    const demo = (ENV.SEED_DEMO_DATA || "1") === "1";
    const settings = {
      representativeName: "Your Representative",
      designation: "Member of Legislative Assembly",
      constituency: "Constituency, Andhra Pradesh",
      officePhone: "+91 98765 43210",
      whatsappNumber: "919876543210",
      email: "office@example.org",
      address: "Constituency Office, Main Road, Andhra Pradesh",
      officeHours: "Mon–Sat, 10:00 AM – 5:00 PM",
      welcomeEn: "Your work. Visible. Accountable. — Follow daily activities, manifesto progress and public services here, in English and Telugu.",
      welcomeTe: "మీ పని. కనిపించేలా. జవాబుదారీతనంతో. — రోజువారీ కార్యకలాపాలు, మేనిఫెస్టో పురోగతి మరియు ప్రజా సేవలను ఇక్కడ తెలుగు, ఇంగ్లీషులో చూడండి.",
      social: { facebook: "", instagram: "", x: "", youtube: "" },
      videoIntroUrl: "",
    };
    if (!demo) {
      return {
        version: 1, settings, users: seedUsers(), sessions: {},
        activities: [], manifesto: [], grievances: [], reviews: [],
        events: [], volunteers: [], auditLogs: [], counters: { grievance: 1024, review: 0, activity: 0 },
        kb: [], socialJobs: [],
      };
    }
    const t = nowISO();
    const d = (offset) => { const x = new Date(); x.setDate(x.getDate() - offset); return x.toISOString(); };
    return {
      version: 1,
      settings,
      users: seedUsers(),
      sessions: {},
      counters: { grievance: 1024, review: 0, activity: 0 },
      kb: [
        { id: "kb-1", keywords: ["grievance", "complaint", "issue", "problem", "water", "road"], questionEn: "How do I report a problem?", questionTe: "నేను సమస్యను ఎలా నివేదించాలి?", answerEn: "Use “Raise a grievance” on this website. Fill your name, mobile number, village/ward and a short description. You will get a ticket number like GR-1025 instantly — keep it to track the status here.", answerTe: "ఈ వెబ్‌సైట్‌లో “ఫిర్యాదు నమోదు చేయండి” ఉపయోగించండి. మీ పేరు, మొబైల్ నంబర్, గ్రామం/వార్డు మరియు చిన్న వివరణ నమోదు చేయండి. GR-1025 వంటి టికెట్ నంబర్ వెంటనే వస్తుంది — దానితో స్థితిని ఇక్కడే ట్రాక్ చేయవచ్చు.", action: "grievance" },
        { id: "kb-2", keywords: ["track", "status", "ticket"], questionEn: "How do I track my complaint?", questionTe: "నా ఫిర్యాదు స్థితిని ఎలా తెలుసుకోవాలి?", answerEn: "Open “Track grievance” and enter your ticket number (for example GR-1024). You will see Received → Assigned → In Progress → Resolved/Closed without sharing your personal details publicly.", answerTe: "“ఫిర్యాదు స్థితి తెలుసుకోండి” తెరిచి మీ టికెట్ నంబర్ (ఉదా. GR-1024) నమోదు చేయండి. మీ వ్యక్తిగత వివరాలు బహిరంగంగా చూపించకుండా స్థితిని చూడవచ్చు.", action: "track" },
        { id: "kb-3", keywords: ["manifesto", "promise", "commitment"], questionEn: "Where can I see manifesto promises and progress?", questionTe: "మేనిఫెస్టో వాగ్దానాలు, పురోగతి ఎక్కడ చూడాలి?", answerEn: "Open the Manifesto Tracker. Each commitment shows its status (Planned / In Progress / Completed / Delayed), progress % and the last update date. Nothing is marked completed without evidence attached by the office.", answerTe: "మేనిఫెస్టో ట్రాకర్ తెరవండి. ప్రతి వాగ్దానానికి స్థితి, పురోగతి శాతం మరియు చివరి నవీకరణ తేదీ కనిపిస్తుంది. ఆధారం లేకుండా ఏదీ పూర్తయింది అని గుర్తించరు.", action: "manifesto" },
        { id: "kb-4", keywords: ["call", "phone", "contact", "office"], questionEn: "How do I talk to the office?", questionTe: "కార్యాలయంతో ఎలా మాట్లాడాలి?", answerEn: "Tap Call to dial the office, or WhatsApp to send a message. Office hours are shown in the footer. The assistant only answers from approved public information — for personal matters, please call the office directly.", answerTe: "కాల్ నొక్కితే కార్యాలయానికి డయల్ అవుతుంది, WhatsApp నొక్కితే సందేశం పంపవచ్చు. కార్యాలయ వేళలు కింద ఇచ్చారు. వ్యక్తిగత విషయాల కోసం నేరుగా కాల్ చేయండి.", action: "contact" },
        { id: "kb-5", keywords: ["review", "rating", "feedback"], questionEn: "Can I give feedback or a review?", questionTe: "నేను అభిప్రాయం / రివ్యూ ఇవ్వవచ్చా?", answerEn: "Yes — open Reviews, rate 1–5 and write a short note. Reviews are moderated before appearing publicly, and fake or abusive reviews are removed. Your phone number is never shown with a review.", answerTe: "అవును — రివ్యూలు విభాగంలో 1–5 రేటింగ్ ఇచ్చి చిన్న గమనిక రాయండి. రివ్యూలు ప్రచురించే ముందు మోడరేట్ చేస్తారు; మీ ఫోన్ నంబర్ ఎప్పుడూ చూపించరు.", action: "reviews" },
      ],
      activities: [
        { id: "act-1", titleEn: "Road repair inspection — Ward 2 main road", titleTe: "రోడ్డు మరమ్మతు తనిఖీ — వార్డు 2 ప్రధాన రోడ్డు", bodyEn: "Inspected the damaged stretch with municipal staff and residents. Contractor instructed to complete patchwork within 7 days; follow-up visit scheduled.", bodyTe: "నష్టపోయిన భాగాన్ని మున్సిపల్ సిబ్బంది, నివాసులతో కలిసి తనిఖీ చేశారు. వారంలోగా ప్యాచ్‌వర్క్ పూర్తి చేయాలని కాంట్రాక్టర్‌కు ఆదేశించారు.", dateKey: todayKey(new Date(Date.now() - 1 * 86400000)), location: "Ward 2", category: "Road inspection", media: [], projectRef: "Promise: Roads & drainage", status: "published", createdBy: "u-editor", createdByName: "Content Editor (demo)", approvedBy: "u-approver", approvedByName: "Approver (demo)", approvedAt: d(1), publishedAt: d(1), createdAt: d(1), updatedAt: d(1) },
        { id: "act-2", titleEn: "Free eye & health camp at community hall", titleTe: "సమాజ భవనంలో ఉచిత కంటి & ఆరోగ్య శిబిరం", bodyEn: "156 residents screened; 23 referrals issued for further care. Spectacle subsidy forms distributed to eligible seniors.", bodyTe: "156 మందికి పరీక్షలు నిర్వహించారు; 23 మందిని తదుపరి చికిత్స కోసం సూచించారు. అర్హులైన వృద్ధులకు కళ్లద్దాల సబ్సిడీ ఫారాలు అందజేశారు.", dateKey: todayKey(new Date(Date.now() - 3 * 86400000)), location: "Community Hall", category: "Health camp", media: [], projectRef: "", status: "published", createdBy: "u-editor", createdByName: "Content Editor (demo)", approvedBy: "u-approver", approvedByName: "Approver (demo)", approvedAt: d(3), publishedAt: d(3), createdAt: d(3), updatedAt: d(3) },
        { id: "act-3", titleEn: "School visit — midday meal & classroom repair review", titleTe: "పాఠశాల సందర్శన — మధ్యాహ్న भोजनం & తరగతి గది మరమ్మతు సమీక్ష", bodyEn: "Reviewed kitchen hygiene and two leaking classrooms. Repair estimate requested; visit to be re-checked next month.", bodyTe: "వంటగది పరిశుభ్రత, రెండు కారుతున్న తరగతి గదులను సమీక్షించారు. మరమ్మతు అంచనా కోరారు; వచ్చే నెల తిరిగి తనిఖీ చేస్తారు.", dateKey: todayKey(new Date(Date.now() - 5 * 86400000)), location: "Govt. High School", category: "School visit", media: [], projectRef: "Promise: Schools", status: "published", createdBy: "u-editor", createdByName: "Content Editor (demo)", approvedBy: "u-approver", approvedByName: "Approver (demo)", approvedAt: d(5), publishedAt: d(5), createdAt: d(5), updatedAt: d(5) },
        { id: "act-4", titleEn: "Water pipeline complaint follow-up — Ward 4", titleTe: "నీటి పైప్‌లైన్ ఫిర్యాదు అనుసరణ — వార్డు 4", bodyEn: "Met residents after low-pressure complaints. Valve replacement approved; work starts this week.", bodyTe: "తక్కువ పీడన ఫిర్యాదుల తర్వాత నివాసులను కలిశారు. వాల్వ్ మార్పు ఆమోదించారు; ఈ వారం పని ప్రారంభం.", dateKey: todayKey(new Date(Date.now() - 2 * 86400000)), location: "Ward 4", category: "Public meeting", media: [], projectRef: "Promise: Clean water", status: "pending", createdBy: "u-editor", createdByName: "Content Editor (demo)", approvedBy: "", approvedByName: "", approvedAt: "", publishedAt: "", createdAt: d(2), updatedAt: d(2) },
      ],
      manifesto: [
        { id: "man-1", titleEn: "Repair & maintain all main roads in the constituency", titleTe: "నియోజకవర్గంలోని ప్రధాన రోడ్లన్నింటినీ మరమ్మత్తు & నిర్వహణ", descriptionEn: "Ward-wise road repair plan with contractor timelines and before/after photo proof published here.", descriptionTe: "వార్డువారీ రోడ్డు మరమ్మతు ప్రణాళిక, కాంట్రాక్టర్ గడువులు, ముందు/తర్వాత ఫోటో ఆధారాలతో ఇక్కడ ప్రచురిస్తారు.", category: "Roads", targetArea: "All wards", plannedDate: "2027-12-31", status: "In Progress", progressPct: 35, evidence: [], docs: [], updatedAt: d(1) },
        { id: "man-2", titleEn: "Safe drinking water in every village/ward", titleTe: "ప్రతి గ్రామం/వార్డులో సురక్షిత తాగునీరు", descriptionEn: "Pipeline/valve upgrades and weekly quality checks; ward-wise updates tracked through grievances.", descriptionTe: "పైప్‌లైన్/వాల్వ్ మెరుగుదలలు, వారపు నాణ్యత తనిఖీలు; ఫిర్యాదుల ద్వారా వార్డువారీ నవీకరణలు.", category: "Water", targetArea: "All wards", plannedDate: "2027-06-30", status: "In Progress", progressPct: 20, evidence: [], docs: [], updatedAt: d(2) },
        { id: "man-3", titleEn: "Free health & eye camps every quarter", titleTe: "ప్రతి త్రైమాసికంలో ఉచిత ఆరోగ్య & కంటి శిబిరాలు", descriptionEn: "Quarterly camps with screening, referrals and subsidy assistance for seniors.", descriptionTe: "త్రైమాసిక శిబిరాలు — పరీక్షలు, రిఫరల్, వృద్ధులకు సబ్సిడీ సహాయం.", category: "Health", targetArea: "Rotating venues", plannedDate: "2026-12-31", status: "In Progress", progressPct: 50, evidence: [], docs: [], updatedAt: d(3) },
        { id: "man-4", titleEn: "Classroom & toilet repairs in govt. schools", titleTe: "ప్రభుత్వ పాఠశాలల్లో తరగతి గదులు & మరుగుదొడ్లు మరమ్మతు", descriptionEn: "School-wise repair list published with estimates and completion photos.", descriptionTe: "పాఠశాలవారీ మరమ్మతు జాబితా, అంచనాలు, పూర్తి ఫోటోలతో ప్రచురిస్తారు.", category: "Education", targetArea: "Govt. schools", plannedDate: "2027-03-31", status: "Planned", progressPct: 0, evidence: [], docs: [], updatedAt: d(4) },
      ],
      grievances: [
        { id: "gr-demo-1", ticket: "GR-1024", name: "Demo Citizen", phone: "9000000000", ward: "Ward 2", category: "Street Lights", description: "Street light not working near the main junction (demo record).", photoName: "", locationNote: "Main junction", consent: true, priority: "Normal", assignee: "Grievance Officer (demo)", status: "In Progress", history: [{ at: d(6), by: "system", text: "Submitted" }, { at: d(5), by: "Office Manager (demo)", text: "Received" }, { at: d(4), by: "Office Manager (demo)", text: "Assigned to Grievance Officer (demo)" }, { at: d(3), by: "Grievance Officer (demo)", text: "In Progress — electrician booked" }], resolutionNote: "", evidenceName: "", internalNotes: [], createdAt: d(6), updatedAt: d(3) },
        { id: "gr-demo-2", ticket: "GR-1025", name: "Demo Citizen 2", phone: "9000000001", ward: "Ward 4", category: "Water", description: "Low water pressure in the morning (demo record).", photoName: "", locationNote: "Lane 3", consent: true, priority: "High", assignee: "", status: "Received", history: [{ at: d(2), by: "system", text: "Submitted" }, { at: d(1), by: "Office Manager (demo)", text: "Received" }], resolutionNote: "", evidenceName: "", internalNotes: [], createdAt: d(2), updatedAt: d(1) },
      ],
      reviews: [
        { id: "rev-1", rating: 5, text: "Staff listened patiently and explained the road work timeline clearly. (Demo review — replace with genuine moderated reviews.)", name: "Resident, Ward 2", ward: "Ward 2", status: "approved", createdAt: d(4) },
        { id: "rev-2", rating: 4, text: "Grievance tracking by ticket number is genuinely useful. (Demo review.)", name: "Resident, Ward 4", ward: "Ward 4", status: "approved", createdAt: d(2) },
        { id: "rev-3", rating: 5, text: "Camp doctor explained everything in Telugu, no rush. (Demo review pending moderation.)", name: "Resident, Ward 1", ward: "Ward 1", status: "pending", createdAt: d(0) },
      ],
      events: [
        { id: "ev-1", titleEn: "Health camp — Ward 3", titleTe: "ఆరోగ్య శిబిరం — వార్డు 3", dateKey: todayKey(new Date(Date.now() + 86400000)), time: "9:00 AM", venue: "Community Hall, Ward 3", descriptionEn: "Free BP, sugar and eye screening. Bring existing prescriptions.", descriptionTe: "ఉచిత BP, షుగర్, కంటి పరీక్షలు. పాత రిపోర్టులు/మందుల చీటీలు తెచ్చుకోండి.", createdAt: d(1) },
      ],
      volunteers: [],
      auditLogs: [
        { id: uid("aud"), at: d(1), actorId: "u-approver", actorName: "Approver (demo)", role: "approver", action: "activity.publish", target: "act-1", details: "Road repair inspection — Ward 2 main road" },
      ],
      socialJobs: [],
    };
  }

  let state = null;
  function save() {
    if (!state) return;
    if (IS_SERVER && fs) {
      try {
        const dir = path.dirname(DB_FILE);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const tmp = DB_FILE + ".tmp";
        fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
        fs.renameSync(tmp, DB_FILE);
      } catch (e) { /* in-memory fallback */ }
    } else if (typeof localStorage !== "undefined") {
      try { localStorage.setItem("politicianPlatform.v1", JSON.stringify(state)); } catch (e) {}
    }
  }
  function load() {
    if (IS_SERVER && fs) {
      try {
        if (fs.existsSync(DB_FILE)) {
          state = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
          return state;
        }
      } catch (e) { /* fall through to seed */ }
    } else if (typeof localStorage !== "undefined") {
      try {
        const raw = localStorage.getItem("politicianPlatform.v1");
        if (raw) { state = JSON.parse(raw); return state; }
      } catch (e) {}
    }
    state = seedState();
    save();
    return state;
  }
  function getState() { if (!state) load(); return state; }
  function transact(fn) {
    const s = getState();
    const backup = clone(s);
    try {
      const out = fn(s);
      save();
      return out;
    } catch (e) {
      state = backup;
      throw e;
    }
  }
  function audit(s, actor, action, target, details) {
    s.auditLogs.unshift({
      id: uid("aud"), at: nowISO(),
      actorId: actor ? actor.id : "system",
      actorName: actor ? actor.name : "system",
      role: actor ? actor.role : "system",
      action, target: target || "", details: details || "",
    });
    if (s.auditLogs.length > 1000) s.auditLogs.length = 1000;
  }
  function actorOf(user) { return user ? { id: user.id, name: user.name, role: user.role } : { id: "system", name: "system", role: "system" }; }

  /* ---------- public views (PII-safe) ---------- */
  function publicActivity(a) {
    return {
      id: a.id, titleEn: a.titleEn, titleTe: a.titleTe, bodyEn: a.bodyEn, bodyTe: a.bodyTe,
      dateKey: a.dateKey, location: a.location, category: a.category,
      media: (a.media || []).map((m) => ({ kind: m.kind, name: m.name, url: m.url || "" })),
      projectRef: a.projectRef || "", publishedAt: a.publishedAt || a.createdAt,
    };
  }
  function publishedActivities() {
    return getState().activities.filter((a) => a.status === "published")
      .sort((x, y) => String(y.dateKey).localeCompare(String(x.dateKey)))
      .map(publicActivity);
  }
  function publicManifesto() {
    return getState().manifesto.map((m) => ({
      id: m.id, titleEn: m.titleEn, titleTe: m.titleTe, descriptionEn: m.descriptionEn, descriptionTe: m.descriptionTe,
      category: m.category, targetArea: m.targetArea, plannedDate: m.plannedDate, status: m.status,
      progressPct: m.progressPct, evidence: (m.evidence || []).map((e) => ({ name: e.name, url: e.url || "" })),
      docs: (m.docs || []).map((e) => ({ name: e.name, url: e.url || "" })), updatedAt: m.updatedAt,
    }));
  }
  function publicReviews() {
    return getState().reviews.filter((r) => r.status === "approved")
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  function trackGrievance(ticket) {
    const code = String(ticket || "").trim().toUpperCase();
    const g = getState().grievances.find((x) => x.ticket.toUpperCase() === code);
    if (!g) return null;
    return {
      ticket: g.ticket, category: g.category, ward: g.ward,
      status: g.status, createdAt: g.createdAt, updatedAt: g.updatedAt,
      history: (g.history || []).map((h) => ({ at: h.at, text: h.text })),
      resolutionNote: g.status === "Resolved" || g.status === "Closed" ? (g.resolutionNote || "") : "",
    };
  }
  function publicStatsByWard() {
    const map = new Map();
    for (const g of getState().grievances) {
      const ward = g.ward || "Unspecified";
      if (!map.has(ward)) map.set(ward, { ward, total: 0, open: 0, resolved: 0 });
      const row = map.get(ward);
      row.total++;
      if (g.status === "Resolved" || g.status === "Closed") row.resolved++; else row.open++;
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }

  /* ---------- grievances ---------- */
  function createGrievance(data) {
    return transact((s) => {
      const name = String(data.name || "").trim();
      const phone = String(data.phone || "").replace(/\D/g, "");
      const ward = String(data.ward || "").trim();
      const description = String(data.description || "").trim();
      if (!name) throw new Error("Please enter your name.");
      if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a valid 10-digit mobile number.");
      if (!ward) throw new Error("Please enter your village / ward.");
      if (!description) throw new Error("Please describe the problem in a few words.");
      if (!data.consent) throw new Error("Please tick consent so the office can contact you about this grievance.");
      const recent = s.grievances.find((g) => g.phone === phone && g.description.toLowerCase() === description.toLowerCase()
        && Date.now() - new Date(g.createdAt).getTime() < 24 * 3600 * 1000);
      if (recent) throw new Error("A similar grievance was already submitted today. Your ticket " + recent.ticket + " is being processed — please track it above.");
      s.counters.grievance = (s.counters.grievance || 1024) + 1;
      const ticket = "GR-" + s.counters.grievance;
      const g = {
        id: uid("gr"), ticket, name, phone, ward,
        category: ISSUE_CATEGORIES.includes(data.category) ? data.category : "Other",
        description, photoName: String(data.photoName || "").trim(),
        locationNote: String(data.locationNote || "").trim(),
        consent: true, priority: data.priority === "High" ? "High" : "Normal",
        assignee: "", status: "Submitted",
        history: [{ at: nowISO(), by: "Citizen (web)", text: "Submitted" }],
        resolutionNote: "", evidenceName: "", internalNotes: [],
        createdAt: nowISO(), updatedAt: nowISO(),
      };
      s.grievances.unshift(g);
      audit(s, null, "grievance.create", ticket, g.category + " · " + ward);
      return { ticket: g.ticket, id: g.id };
    });
  }
  function updateGrievance(id, patch, actor) {
    return transact((s) => {
      const g = s.grievances.find((x) => x.id === id);
      if (!g) throw new Error("Grievance not found.");
      if (patch.status && STATUSES.includes(patch.status)) {
        g.status = patch.status;
        g.history.push({ at: nowISO(), by: actor.name, text: "Status → " + patch.status });
      }
      if (patch.assignee != null) {
        g.assignee = String(patch.assignee).trim();
        if (g.assignee && g.status === "Received") {
          g.status = "Assigned";
          g.history.push({ at: nowISO(), by: actor.name, text: "Assigned to " + g.assignee });
        }
      }
      if (patch.priority && ["Normal", "High"].includes(patch.priority)) g.priority = patch.priority;
      if (patch.resolutionNote != null) g.resolutionNote = String(patch.resolutionNote).trim();
      if (patch.evidenceName != null) g.evidenceName = String(patch.evidenceName).trim();
      if (patch.internalNote) {
        g.internalNotes.push({ at: nowISO(), by: actor.name, text: String(patch.internalNote).trim() });
      }
      g.updatedAt = nowISO();
      audit(s, actor, "grievance.update", g.ticket, g.status + (patch.assignee ? " → " + patch.assignee : ""));
      return g;
    });
  }

  /* ---------- reviews ---------- */
  const BAD_WORDS = ["spam", "lottery", "free money", "click here", "http://", "https://www."];
  function createReview(data) {
    return transact((s) => {
      const rating = Math.max(1, Math.min(5, parseInt(data.rating, 10) || 0));
      const text = String(data.text || "").trim();
      if (!rating) throw new Error("Please choose a star rating.");
      if (text.length < 3) throw new Error("Please write a short feedback (at least a few words).");
      const low = text.toLowerCase();
      const flagged = BAD_WORDS.some((w) => low.includes(w));
      const r = {
        id: uid("rev"), rating, text,
        name: String(data.name || "").trim() || "Anonymous",
        ward: String(data.ward || "").trim(),
        status: flagged ? "rejected" : "pending",
        createdAt: nowISO(), moderatedBy: "", moderatedAt: "",
      };
      s.reviews.unshift(r);
      audit(s, null, "review.create", r.id, flagged ? "auto-flagged (spam pattern)" : "pending moderation");
      return r;
    });
  }
  function moderateReview(id, decision, actor) {
    return transact((s) => {
      const r = s.reviews.find((x) => x.id === id);
      if (!r) throw new Error("Review not found.");
      r.status = decision === "approve" ? "approved" : "rejected";
      r.moderatedBy = actor.name; r.moderatedAt = nowISO();
      audit(s, actor, "review.moderate", r.id, decision);
      return r;
    });
  }

  /* ---------- content workflow ---------- */
  function createActivity(data, actor) {
    return transact((s) => {
      const a = {
        id: uid("act"),
        titleEn: String(data.titleEn || "").trim(), titleTe: String(data.titleTe || "").trim(),
        bodyEn: String(data.bodyEn || "").trim(), bodyTe: String(data.bodyTe || "").trim(),
        dateKey: data.dateKey || todayKey(new Date()),
        location: String(data.location || "").trim(),
        category: String(data.category || "Activity").trim(),
        media: Array.isArray(data.media) ? data.media.map((m) => ({ kind: m.kind || "image", name: String(m.name || ""), url: String(m.url || "") })) : [],
        projectRef: String(data.projectRef || "").trim(),
        status: "draft", createdBy: actor.id, createdByName: actor.name,
        approvedBy: "", approvedByName: "", approvedAt: "", publishedAt: "",
        createdAt: nowISO(), updatedAt: nowISO(),
      };
      if (!a.titleEn && !a.titleTe) throw new Error("Add a title in English or Telugu.");
      s.activities.unshift(a);
      audit(s, actor, "activity.create", a.id, a.titleEn || a.titleTe);
      return a;
    });
  }
  function transitionActivity(id, action, actor, patch) {
    return transact((s) => {
      const a = s.activities.find((x) => x.id === id);
      if (!a) throw new Error("Activity not found.");
      if (patch) {
        for (const k of ["titleEn", "titleTe", "bodyEn", "bodyTe", "dateKey", "location", "category", "projectRef"]) {
          if (patch[k] != null) a[k] = String(patch[k]).trim();
        }
        if (Array.isArray(patch.media)) a.media = patch.media.map((m) => ({ kind: m.kind || "image", name: String(m.name || ""), url: String(m.url || "") }));
      }
      if (action === "submit") a.status = "pending";
      else if (action === "approve") { a.status = "approved"; a.approvedBy = actor.id; a.approvedByName = actor.name; a.approvedAt = nowISO(); }
      else if (action === "reject") a.status = "rejected";
      else if (action === "publish") { a.status = "published"; a.publishedAt = nowISO(); }
      else if (action === "unpublish") a.status = "draft";
      a.updatedAt = nowISO();
      audit(s, actor, "activity." + action, a.id, a.titleEn || a.titleTe);
      return a;
    });
  }
  function upsertManifesto(data, actor) {
    return transact((s) => {
      const status = MANIFESTO_STATUSES.includes(data.status) ? data.status : "Planned";
      const progress = Math.max(0, Math.min(100, parseInt(data.progressPct, 10) || 0));
      if (data.id) {
        const m = s.manifesto.find((x) => x.id === data.id);
        if (!m) throw new Error("Promise not found.");
        m.titleEn = String(data.titleEn ?? m.titleEn).trim();
        m.titleTe = String(data.titleTe ?? m.titleTe).trim();
        m.descriptionEn = String(data.descriptionEn ?? m.descriptionEn).trim();
        m.descriptionTe = String(data.descriptionTe ?? m.descriptionTe).trim();
        m.category = String(data.category ?? m.category).trim();
        m.targetArea = String(data.targetArea ?? m.targetArea).trim();
        m.plannedDate = String(data.plannedDate ?? m.plannedDate).trim();
        m.status = status; m.progressPct = progress;
        if (Array.isArray(data.evidence)) m.evidence = data.evidence.map((e) => ({ name: String(e.name || ""), url: String(e.url || "") }));
        if (Array.isArray(data.docs)) m.docs = data.docs.map((e) => ({ name: String(e.name || ""), url: String(e.url || "") }));
        m.updatedAt = nowISO();
        audit(s, actor, "manifesto.update", m.id, m.titleEn);
        return m;
      }
      const m = {
        id: uid("man"),
        titleEn: String(data.titleEn || "").trim(), titleTe: String(data.titleTe || "").trim(),
        descriptionEn: String(data.descriptionEn || "").trim(), descriptionTe: String(data.descriptionTe || "").trim(),
        category: String(data.category || "General").trim(), targetArea: String(data.targetArea || "").trim(),
        plannedDate: String(data.plannedDate || "").trim(), status, progressPct: progress,
        evidence: Array.isArray(data.evidence) ? data.evidence.map((e) => ({ name: String(e.name || ""), url: String(e.url || "") })) : [],
        docs: Array.isArray(data.docs) ? data.docs.map((e) => ({ name: String(e.name || ""), url: String(e.url || "") })) : [],
        updatedAt: nowISO(),
      };
      if (!m.titleEn && !m.titleTe) throw new Error("Add a promise title.");
      s.manifesto.unshift(m);
      audit(s, actor, "manifesto.create", m.id, m.titleEn);
      return m;
    });
  }

  /* ---------- events / volunteers ---------- */
  function createEvent(data, actor) {
    return transact((s) => {
      const e = {
        id: uid("ev"), titleEn: String(data.titleEn || "").trim(), titleTe: String(data.titleTe || "").trim(),
        dateKey: data.dateKey || todayKey(new Date()), time: String(data.time || "").trim(),
        venue: String(data.venue || "").trim(),
        descriptionEn: String(data.descriptionEn || "").trim(), descriptionTe: String(data.descriptionTe || "").trim(),
        createdAt: nowISO(),
      };
      if (!e.titleEn && !e.titleTe) throw new Error("Add an event title.");
      s.events.unshift(e);
      audit(s, actor, "event.create", e.id, e.titleEn || e.titleTe);
      return e;
    });
  }
  function createVolunteer(data) {
    return transact((s) => {
      const name = String(data.name || "").trim();
      const phone = String(data.phone || "").replace(/\D/g, "");
      if (!name) throw new Error("Please enter your name.");
      if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a valid 10-digit mobile number.");
      if (!data.consent) throw new Error("Please tick consent so the office can contact you.");
      const v = { id: uid("vol"), name, phone, area: String(data.area || "").trim(), interest: String(data.interest || "").trim(), consent: true, createdAt: nowISO() };
      s.volunteers.unshift(v);
      audit(s, null, "volunteer.register", v.id, v.area);
      return v;
    });
  }

  /* ---------- assistant (reviewed KB only; never invents) ---------- */
  function assistantAnswer(question, lang) {
    const s = getState();
    const te = lang === "te";
    const q = String(question || "").toLowerCase();
    const words = q.split(/[^a-z0-9\u0C00-\u0C7F]+/).filter(Boolean);
    let best = null, bestScore = 0;
    for (const item of s.kb || []) {
      let score = 0;
      for (const kw of item.keywords || []) {
        if (q.includes(String(kw).toLowerCase())) score += 3;
      }
      for (const w of words) {
        if ((item.questionEn + " " + item.questionTe).toLowerCase().includes(w)) score += 1;
      }
      if (score > bestScore) { bestScore = score; best = item; }
    }
    if (best && bestScore >= 3) {
      return {
        found: true,
        text: te ? best.answerTe : best.answerEn,
        action: best.action || "",
        source: "Approved office knowledge base",
      };
    }
    return {
      found: false,
      text: te
        ? "క్షమించండి, నాకు ఈ ప్రశ్నకు ఆమోదిత సమాధానం లేదు. ఊహించి చెప్పను. దయచేసి కార్యాలయానికి కాల్ చేయండి లేదా ఫిర్యాదు నమోదు చేయండి — సిబ్బంది సహాయం చేస్తారు."
        : "Sorry, I don't have an approved answer for that, and I won't guess. Please call the office or raise a grievance — the team will help you directly.",
      action: "contact",
      source: "",
    };
  }

  /* ---------- admin stats / monthly report ---------- */
  function adminStats() {
    const s = getState();
    const now = Date.now();
    const monthStart = new Date();
    monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const grievances = s.grievances || [];
    const resolved = grievances.filter((g) => g.status === "Resolved" || g.status === "Closed");
    const durations = resolved.map((g) => {
      const closed = [...(g.history || [])].reverse().find((h) => /Resolved|Closed/.test(h.text));
      return closed ? new Date(closed.at) - new Date(g.createdAt) : null;
    }).filter((v) => v != null);
    const avgHours = durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) / 360000) / 10 : 0;
    const approvedReviews = (s.reviews || []).filter((r) => r.status === "approved");
    const avgRating = approvedReviews.length
      ? Math.round((approvedReviews.reduce((a, r) => a + r.rating, 0) / approvedReviews.length) * 10) / 10 : 0;
    return {
      postsThisMonth: (s.activities || []).filter((a) => new Date(a.createdAt) >= monthStart).length,
      pendingApprovals: (s.activities || []).filter((a) => a.status === "pending").length,
      grievancesTotal: grievances.length,
      grievancesResolved: resolved.length,
      grievancesPending: grievances.filter((g) => !["Resolved", "Closed"].includes(g.status)).length,
      staleGrivances: grievances.filter((g) => !["Resolved", "Closed"].includes(g.status) && now - new Date(g.createdAt).getTime() > 7 * 86400000).length,
      avgResolutionHours: avgHours,
      reviewsPending: (s.reviews || []).filter((r) => r.status === "pending").length,
      avgRating,
      upcomingEvents: (s.events || []).filter((e) => e.dateKey >= todayKey(new Date())).length,
      volunteersTotal: (s.volunteers || []).length,
    };
  }
  function monthlyReport(monthKey) {
    const s = getState();
    const inMonth = (iso) => String(iso || "").slice(0, 7) === monthKey;
    const acts = (s.activities || []).filter((a) => a.status === "published" && inMonth(a.publishedAt || a.createdAt));
    const gr = (s.grievances || []).filter((g) => inMonth(g.createdAt));
    const resolvedInMonth = (s.grievances || []).filter((g) => {
      const last = [...(g.history || [])].reverse().find((h) => h.text === "Status → Resolved" || h.text === "Status → Closed");
      return last && inMonth(last.at);
    });
    return {
      month: monthKey,
      activities: acts.length,
      grievancesReceived: gr.length,
      grievancesResolved: resolvedInMonth.length,
      grievancesPending: (s.grievances || []).filter((g) => !["Resolved", "Closed"].includes(g.status)).length,
      manifesto: (s.manifesto || []).map((m) => ({ titleEn: m.titleEn, titleTe: m.titleTe, status: m.status, progressPct: m.progressPct })),
      byWard: publicStatsByWard(),
      generatedAt: nowISO(),
    };
  }

  const api = {
    ROLES, ROLE_PERMS, hasPerm, STATUSES, CONTENT_STATUSES, MANIFESTO_STATUSES, ISSUE_CATEGORIES,
    uid, nowISO, todayKey, clone, esc, hashPassword, verifyPassword,
    load, save, getState, transact, audit, actorOf,
    publicActivity, publishedActivities, publicManifesto, publicReviews, trackGrievance, publicStatsByWard,
    createGrievance, updateGrievance, createReview, moderateReview,
    createActivity, transitionActivity, upsertManifesto,
    createEvent, createVolunteer, assistantAnswer, adminStats, monthlyReport,
  };
  global.PoliticianDB = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
