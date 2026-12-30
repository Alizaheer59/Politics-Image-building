#!/usr/bin/env node
"use strict";
/* Politician Digital Presence Platform — zero-dependency Node server.
 * Public site + JSON APIs + admin dashboard (same origin).
 * Run:  node server.js   ->   http://localhost:8507
 * On a phone (same Wi-Fi): http://<this-mac-ip>:8507
 * Admin: /admin.html  (demo logins in README — change before real use)
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const DB = require("./lib/store.js");

const PORT = process.env.PORT || 8507;
const ROOT = __dirname;
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
};

DB.load();

const rateMap = new Map(); // ip -> [timestamps]
function rateLimited(ip) {
  const now = Date.now();
  const arr = (rateMap.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  rateMap.set(ip, arr);
  return arr.length > 30; // 30/min per IP on mutating public endpoints
}
function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  return (fwd ? String(fwd).split(",")[0].trim() : "") || req.socket.remoteAddress || "local";
}
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { req.destroy(); resolve({}); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
  });
}
function sessionUser(req) {
  const cookie = req.headers.cookie || "";
  const m = cookie.match(/pp_session=([^;]+)/);
  if (!m) return null;
  const token = m[1];
  const s = DB.getState();
  const sess = (s.sessions || {})[token];
  if (!sess || new Date(sess.expiresAt) < new Date()) return null;
  const user = (s.users || []).find((u) => u.id === sess.userId && u.active);
  return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
}
function requirePerm(req, res, perm) {
  const user = sessionUser(req);
  if (!user) { sendJson(res, 401, { error: "Please log in to the admin dashboard." }); return null; }
  if (!DB.hasPerm(user.role, perm)) { sendJson(res, 403, { error: "You don't have permission for this action." }); return null; }
  return user;
}
function requireAnyRole(req, res) {
  const user = sessionUser(req);
  if (!user) { sendJson(res, 401, { error: "Please log in." }); return null; }
  return user;
}
function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

async function handleApi(req, res, pathname) {
  const method = req.method;
  const q = new URL(req.url, "http://localhost").searchParams;

  if (pathname === "/api/health") return sendJson(res, 200, { ok: true, app: "politician-platform", time: new Date().toISOString() });

  /* ----- public reads (PII-safe) ----- */
  if (pathname === "/api/settings" && method === "GET") return sendJson(res, 200, DB.getState().settings);
  if (pathname === "/api/activities" && method === "GET") {
    const all = DB.publishedActivities();
    const cat = q.get("category"), search = (q.get("q") || "").toLowerCase();
    const filtered = all.filter((a) =>
      (!cat || a.category === cat) &&
      (!search || (a.titleEn + " " + a.titleTe + " " + a.bodyEn + " " + a.bodyTe + " " + a.location).toLowerCase().includes(search)));
    return sendJson(res, 200, filtered);
  }
  if (pathname === "/api/manifesto" && method === "GET") return sendJson(res, 200, DB.publicManifesto());
  if (pathname === "/api/reviews" && method === "GET") return sendJson(res, 200, DB.publicReviews());
  if (pathname === "/api/events" && method === "GET") {
    const today = DB.todayKey(new Date());
    return sendJson(res, 200, DB.getState().events.filter((e) => e.dateKey >= today).sort((a, b) => a.dateKey.localeCompare(b.dateKey)));
  }
  if (pathname === "/api/wards" && method === "GET") return sendJson(res, 200, DB.publicStatsByWard());
  if (pathname === "/api/track" && method === "GET") {
    const t = q.get("ticket") || "";
    const found = DB.trackGrievance(t);
    if (!found) return sendJson(res, 404, { error: "Ticket not found. Check the number (example GR-1024) and try again." });
    return sendJson(res, 200, found);
  }
  if (pathname === "/api/assistant" && method === "POST") {
    if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: "Too many requests — please wait a moment." });
    const body = await readBody(req);
    return sendJson(res, 200, DB.assistantAnswer(body.question || "", body.lang || "en"));
  }

  /* ----- public writes (rate-limited, validated in store) ----- */
  if (pathname === "/api/grievances" && method === "POST") {
    if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: "Too many requests — please wait a minute and try again." });
    const body = await readBody(req);
    try {
      const out = DB.createGrievance(body);
      return sendJson(res, 201, { ok: true, ticket: out.ticket, message: "Grievance received. Please save your ticket number to track it." });
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (pathname === "/api/reviews" && method === "POST") {
    if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: "Too many requests — please wait a minute and try again." });
    const body = await readBody(req);
    try {
      const r = DB.createReview(body);
      return sendJson(res, 201, { ok: true, status: r.status, message: r.status === "approved" ? "Thank you! Your review is live." : "Thank you! Your review will appear after moderation." });
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (pathname === "/api/volunteers" && method === "POST") {
    if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: "Too many requests — please wait a minute and try again." });
    const body = await readBody(req);
    try {
      DB.createVolunteer(body);
      return sendJson(res, 201, { ok: true, message: "Registered ✓ The office will contact you." });
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }

  /* ----- auth ----- */
  if (pathname === "/api/auth/login" && method === "POST") {
    if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: "Too many attempts — wait a minute." });
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const user = DB.getState().users.find((u) => u.email.toLowerCase() === email && u.active);
    if (!user || !DB.verifyPassword(body.password || "", user.passwordHash)) {
      return sendJson(res, 401, { error: "Invalid email or password." });
    }
    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
    DB.transact((s) => {
      s.sessions = s.sessions || {};
      s.sessions[token] = { userId: user.id, createdAt: new Date().toISOString(), expiresAt };
      DB.audit(s, user, "auth.login", user.id, user.role);
    });
    res.setHeader("Set-Cookie", `pp_session=${token}; HttpOnly; Path=/; Max-Age=28800; SameSite=Lax`);
    return sendJson(res, 200, { ok: true, user: publicUser(user) });
  }
  if (pathname === "/api/auth/me" && method === "GET") {
    const user = sessionUser(req);
    if (!user) return sendJson(res, 401, { error: "Not logged in." });
    return sendJson(res, 200, { user });
  }
  if (pathname === "/api/auth/logout" && method === "POST") {
    const cookie = req.headers.cookie || "";
    const m = cookie.match(/pp_session=([^;]+)/);
    if (m) DB.transact((s) => { if (s.sessions) delete s.sessions[m[1]]; });
    res.setHeader("Set-Cookie", "pp_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
    return sendJson(res, 200, { ok: true });
  }

  /* ----- admin reads ----- */
  if (pathname === "/api/admin/stats" && method === "GET") {
    if (!requireAnyRole(req, res)) return;
    return sendJson(res, 200, DB.adminStats());
  }
  if (pathname === "/api/admin/grievances" && method === "GET") {
    if (!requirePerm(req, res, "grievance.read")) return;
    const status = q.get("status");
    let list = DB.getState().grievances.slice();
    if (status) list = list.filter((g) => g.status === status);
    return sendJson(res, 200, list);
  }
  if (pathname === "/api/admin/activities" && method === "GET") {
    if (!requirePerm(req, res, "content.read")) return;
    return sendJson(res, 200, DB.getState().activities);
  }
  if (pathname === "/api/admin/reviews" && method === "GET") {
    if (!requirePerm(req, res, "reviews.moderate") && !requirePerm(req, res, "analytics.read")) return;
    return sendJson(res, 200, DB.getState().reviews);
  }
  if (pathname === "/api/admin/manifesto" && method === "GET") {
    if (!requirePerm(req, res, "content.read")) return;
    return sendJson(res, 200, DB.getState().manifesto);
  }
  if (pathname === "/api/admin/events" && method === "GET") {
    if (!requireAnyRole(req, res)) return;
    return sendJson(res, 200, DB.getState().events);
  }
  if (pathname === "/api/admin/volunteers" && method === "GET") {
    if (!requirePerm(req, res, "volunteers.read")) return;
    return sendJson(res, 200, DB.getState().volunteers);
  }
  if (pathname === "/api/admin/audit" && method === "GET") {
    if (!requireAnyRole(req, res)) return;
    return sendJson(res, 200, DB.getState().auditLogs.slice(0, 100));
  }
  if (pathname === "/api/admin/users" && method === "GET") {
    const user = requireAnyRole(req, res);
    if (!user) return;
    if (user.role !== "super_admin") return sendJson(res, 403, { error: "Only the Super Admin can manage users." });
    return sendJson(res, 200, DB.getState().users.map(publicUser));
  }
  if (pathname === "/api/admin/report" && method === "GET") {
    if (!requirePerm(req, res, "analytics.read") && !requirePerm(req, res, "grievance.read")) return;
    const month = q.get("month") || new Date().toISOString().slice(0, 7);
    return sendJson(res, 200, DB.monthlyReport(month));
  }
  if (pathname === "/api/admin/kb" && method === "GET") {
    if (!requireAnyRole(req, res)) return;
    return sendJson(res, 200, DB.getState().kb || []);
  }

  /* ----- admin writes ----- */
  const grievanceMatch = pathname.match(/^\/api\/admin\/grievances\/([^/]+)$/);
  if (pathname === "/api/admin/grievances" && method === "POST") return sendJson(res, 405, { error: "Citizens submit grievances on the public form." });
  if (grievanceMatch && method === "PATCH") {
    const actor = requirePerm(req, res, "grievance.update");
    if (!actor) return;
    const body = await readBody(req);
    try {
      const g = DB.updateGrievance(decodeURIComponent(grievanceMatch[1]), body, actor);
      return sendJson(res, 200, g);
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if ((pathname === "/api/admin/activities" || pathname === "/api/admin/activities/create") && method === "POST") {
    const actor = requirePerm(req, res, "content.create");
    if (!actor) return;
    const body = await readBody(req);
    try { return sendJson(res, 201, DB.createActivity(body, actor)); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  const activityMatch = pathname.match(/^\/api\/admin\/activities\/([^/]+)\/(submit|approve|reject|publish|unpublish|update)$/);
  if (activityMatch && method === "POST") {
    const action = activityMatch[2];
    const perm = (action === "approve" || action === "publish" || action === "reject") ? "content.approve" : "content.create";
    const actor = requirePerm(req, res, perm);
    if (!actor) return;
    const body = await readBody(req);
    try { return sendJson(res, 200, DB.transitionActivity(decodeURIComponent(activityMatch[1]), action, actor, body)); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  const reviewMatch = pathname.match(/^\/api\/admin\/reviews\/([^/]+)\/moderate$/);
  if (reviewMatch && method === "POST") {
    const actor = requirePerm(req, res, "reviews.moderate");
    if (!actor) return;
    const body = await readBody(req);
    try { return sendJson(res, 200, DB.moderateReview(decodeURIComponent(reviewMatch[1]), body.decision, actor)); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (pathname === "/api/admin/manifesto" && method === "POST") {
    const actor = requirePerm(req, res, "content.create");
    if (!actor) return;
    const body = await readBody(req);
    try { return sendJson(res, 201, DB.upsertManifesto(body, actor)); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (pathname === "/api/admin/events" && method === "POST") {
    const actor0 = sessionUser(req);
    if (!actor0) { return sendJson(res, 401, { error: "Please log in." }); }
    if (!DB.hasPerm(actor0.role, "events.manage") && !DB.hasPerm(actor0.role, "content.create")) {
      return sendJson(res, 403, { error: "You don't have permission for this action." });
    }
    const actor = actor0;
    if (!actor) return;
    const body = await readBody(req);
    try { return sendJson(res, 201, DB.createEvent(body, actor)); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (pathname === "/api/admin/kb" && method === "POST") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    if (actor.role !== "super_admin" && actor.role !== "approver") return sendJson(res, 403, { error: "Only Super Admin / Approver can edit assistant knowledge." });
    const body = await readBody(req);
    const saved = DB.transact((s) => {
      s.kb = s.kb || [];
      const item = {
        id: body.id || ("kb-" + Date.now().toString(36)),
        keywords: Array.isArray(body.keywords) ? body.keywords.map(String) : String(body.keywords || "").split(",").map((x) => x.trim()).filter(Boolean),
        questionEn: String(body.questionEn || "").trim(), questionTe: String(body.questionTe || "").trim(),
        answerEn: String(body.answerEn || "").trim(), answerTe: String(body.answerTe || "").trim(),
        action: String(body.action || "").trim(),
      };
      if (!item.answerEn && !item.answerTe) throw new Error("Add an answer in English or Telugu.");
      const idx = s.kb.findIndex((k) => k.id === item.id);
      if (idx >= 0) s.kb[idx] = item; else s.kb.unshift(item);
      DB.audit(s, actor, "kb.upsert", item.id, item.questionEn);
      return item;
    });
    return sendJson(res, 201, saved);
  }
  if (pathname === "/api/admin/settings" && method === "POST") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    if (actor.role !== "super_admin") return sendJson(res, 403, { error: "Only the Super Admin can change website settings." });
    const body = await readBody(req);
    const saved = DB.transact((s) => {
      const allowed = ["representativeName", "designation", "constituency", "officePhone", "whatsappNumber", "email", "address", "officeHours", "welcomeEn", "welcomeTe", "videoIntroUrl"];
      for (const k of allowed) if (body[k] != null) s.settings[k] = String(body[k]).trim();
      if (body.social && typeof body.social === "object") {
        s.settings.social = { ...s.settings.social };
        for (const k of ["facebook", "instagram", "x", "youtube"]) if (body.social[k] != null) s.settings.social[k] = String(body.social[k]).trim();
      }
      DB.audit(s, actor, "settings.update", "site", "");
      return s.settings;
    });
    return sendJson(res, 200, saved);
  }
  if (pathname === "/api/admin/users" && method === "POST") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    if (actor.role !== "super_admin") return sendJson(res, 403, { error: "Only the Super Admin can create users." });
    const body = await readBody(req);
    try {
      const created = DB.transact((s) => {
        const email = String(body.email || "").trim().toLowerCase();
        if (!email.includes("@")) throw new Error("Enter a valid email.");
        if (!DB.ROLES.includes(body.role)) throw new Error("Choose a valid role.");
        if (!body.password || String(body.password).length < 8) throw new Error("Password must be at least 8 characters.");
        if (s.users.some((u) => u.email.toLowerCase() === email)) throw new Error("A user with this email already exists.");
        const u = { id: DB.uid("u"), name: String(body.name || email).trim(), email, role: body.role, passwordHash: DB.hashPassword(body.password), active: true, createdAt: new Date().toISOString() };
        s.users.unshift(u);
        DB.audit(s, actor, "user.create", u.id, u.role);
        return { id: u.id, name: u.name, email: u.email, role: u.role };
      });
      return sendJson(res, 201, created);
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  /* ----- Postiz social engine (server-side key only; see POSTIZ.md) ----- */
  function postizConfig() {
    const base = String(process.env.POSTIZ_API_URL || "https://api.postiz.com").replace(/\/$/, "");
    return { base, key: String(process.env.POSTIZ_API_KEY || "").trim() };
  }
  async function postizFetch(pathname, opts) {
    const { base, key } = postizConfig();
    if (!key) throw new Error("POSTIZ_API_KEY is not set on the server. Add it in your host's environment variables (Vercel → Settings → Environment Variables), then redeploy.");
    const res = await fetch(base + pathname, {
      ...(opts || {}),
      headers: { Authorization: key, "Content-Type": "application/json", ...((opts && opts.headers) || {}) },
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { raw: text.slice(0, 300) }; }
    if (!res.ok) {
      const msg = (data && (data.message || data.error)) || `Postiz HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }
  function postizSettingsFor(identifier) {
    const id = String(identifier || "").toLowerCase();
    if (id === "x") return { __type: "x", who_can_reply_post: "everyone" };
    if (id === "facebook") return { __type: "facebook" };
    if (id === "instagram" || id === "instagram-standalone") return { __type: id === "instagram" ? "instagram" : "instagram-standalone", post_type: "post" };
    if (id === "youtube") return { __type: "youtube", title: "Post", type: "short" };
    return { __type: id || "facebook" };
  }

  if (pathname === "/api/admin/postiz/status" && method === "GET") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    const { base, key } = postizConfig();
    return sendJson(res, 200, { configured: !!key, base, hasKey: !!key });
  }
  if (pathname === "/api/admin/postiz/integrations" && method === "GET") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    try {
      const data = await postizFetch("/public/v1/integrations");
      const list = Array.isArray(data) ? data : (data.integrations || data.data || []);
      return sendJson(res, 200, list.map((i) => ({
        id: i.id, name: i.name, identifier: i.identifier, profile: i.profile || "",
        picture: i.picture || "", disabled: !!i.disabled, refreshNeeded: !!i.refreshNeeded,
        customerId: i.customer && i.customer.id ? i.customer.id : "",
      })));
    } catch (e) { return sendJson(res, e.status && e.status >= 400 && e.status < 500 ? e.status : 502, { error: e.message }); }
  }
  if (pathname === "/api/admin/postiz/connect-url" && method === "GET") {
    const actor = requirePerm(req, res, "social.publish");
    if (!actor) return;
    const integration = String(q.get("integration") || "facebook").trim().toLowerCase();
    try {
      const data = await postizFetch("/public/v1/social/" + encodeURIComponent(integration));
      return sendJson(res, 200, { url: data.url || "" });
    } catch (e) { return sendJson(res, e.status && e.status >= 400 && e.status < 500 ? e.status : 502, { error: e.message }); }
  }
  if (pathname === "/api/admin/postiz/posts" && method === "GET") {
    const actor = requireAnyRole(req, res);
    if (!actor) return;
    try {
      const now = new Date();
      const start = q.get("startDate") || new Date(now.getTime() - 30 * 86400000).toISOString();
      const end = q.get("endDate") || new Date(now.getTime() + 30 * 86400000).toISOString();
      const data = await postizFetch(`/public/v1/posts?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`);
      return sendJson(res, 200, data);
    } catch (e) { return sendJson(res, e.status && e.status >= 400 && e.status < 500 ? e.status : 502, { error: e.message }); }
  }
  if (pathname === "/api/admin/social/publish" && method === "POST") {
    const actor = requirePerm(req, res, "social.publish");
    if (!actor) return;
    const body = await readBody(req);
    const integrationId = String(body.integrationId || "").trim();
    const text = String(body.text || "").trim();
    const mode = ["now", "schedule", "draft"].includes(body.mode) ? body.mode : "draft";
    let dateIso = "";
    if (mode === "schedule") {
      const raw = String(body.date || "").trim();
      const d = raw ? new Date(raw) : null;
      if (!d || Number.isNaN(d.getTime())) return sendJson(res, 400, { error: "Pick a valid schedule date & time." });
      if (d.getTime() <= Date.now()) return sendJson(res, 400, { error: "Schedule time must be in the future. Use “Post now” to publish immediately." });
      dateIso = d.toISOString();
    } else {
      dateIso = new Date().toISOString();
    }
    if (!integrationId) return sendJson(res, 400, { error: "Choose a connected channel first (load channels, then pick one)." });
    if (!text) return sendJson(res, 400, { error: "Post text is empty." });
    let identifier = String(body.identifier || "facebook").trim().toLowerCase();
    try {
      const ints = await postizFetch("/public/v1/integrations");
      const list = Array.isArray(ints) ? ints : (ints.integrations || ints.data || []);
      const found = list.find((i) => i.id === integrationId);
      if (!found) return sendJson(res, 400, { error: "That channel is not connected in Postiz anymore. Refresh the channel list and try again." });
      identifier = String(found.identifier || identifier).toLowerCase();
      const settings = postizSettingsFor(identifier);
      if (identifier === "youtube") settings.title = text.split("\n")[0].slice(0, 100) || "Andhra Opticals update";
      const payload = {
        type: mode,
        date: dateIso,
        shortLink: false,
        tags: [],
        posts: [{
          integration: { id: integrationId },
          value: [{ content: text, image: [] }],
          settings,
        }],
      };
      // Optional media already uploaded to Postiz (uploads.postiz.com URLs only).
      if (Array.isArray(body.media) && body.media.length) {
        payload.posts[0].value[0].image = body.media
          .filter((m) => m && String(m.path || "").includes("uploads.postiz.com"))
          .map((m) => ({ id: String(m.id || ""), path: String(m.path) }));
      }
      const result = await postizFetch("/public/v1/posts", { method: "POST", body: JSON.stringify(payload) });
      const job = DB.transact((s) => {
        const j = {
          id: DB.uid("soc"), activityId: String(body.activityId || ""), channel: identifier, integrationId,
          text, mode, date: dateIso, status: mode === "draft" ? "draft-in-postiz" : mode === "schedule" ? "scheduled" : "publishing",
          postiz: Array.isArray(result) ? result : [result], createdBy: actor.name, createdAt: new Date().toISOString(),
        };
        s.socialJobs = s.socialJobs || [];
        s.socialJobs.unshift(j);
        DB.audit(s, actor, "social.publish", j.id, `${identifier} · ${mode}`);
        return j;
      });
      return sendJson(res, 201, { ok: true, job, postiz: result, note: mode === "draft" ? "Saved as a Postiz draft. Open Postiz to review, then publish/schedule there." : mode === "schedule" ? "Scheduled in Postiz ✓" : "Publishing now via Postiz ✓" });
    } catch (e) {
      const job = DB.transact((s) => {
        const j = {
          id: DB.uid("soc"), activityId: String(body.activityId || ""), channel: identifier, integrationId,
          text, mode, date: dateIso, status: "failed", error: e.message, createdBy: actor.name, createdAt: new Date().toISOString(),
        };
        s.socialJobs = s.socialJobs || [];
        s.socialJobs.unshift(j);
        DB.audit(s, actor, "social.publish.failed", j.id, e.message);
        return j;
      });
      return sendJson(res, e.status && e.status >= 400 && e.status < 500 ? e.status : 502, { error: e.message, job });
    }
  }

  return sendJson(res, 404, { error: "API route not found." });
}

async function handleRequest(req, res) {
  const url = new URL(req.url, "http://localhost");
  const pathname = url.pathname;
  if (pathname.startsWith("/api/")) {
    try { await handleApi(req, res, pathname); }
    catch (e) {
      if (!res.headersSent) sendJson(res, 500, { error: "Server error. Please try again." });
      else console.error("Unhandled error after response:", e);
    }
    return;
  }
  let rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  if (rel === "admin") rel = "admin.html";
  const filePath = path.join(ROOT, rel);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
  });
  fs.createReadStream(filePath).pipe(res);
}

/* Vercel serverless adapter (also used for local `node server.js`). */
module.exports = handleRequest;

if (require.main === module) {
  const server = http.createServer(handleRequest);
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Politician Platform -> http://localhost:${PORT}  (admin: /admin.html)`);
  });
}
