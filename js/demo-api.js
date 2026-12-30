"use strict";
/* Phase 1 frontend-only demo API.
 * Mirrors the server routes used by js/app.js and js/admin.js, backed by
 * PoliticianDB in localStorage. No network, no database server.
 * Sessions are browser-local demo sessions (NOT production security).
 */
(function (global) {
  const DB = global.PoliticianDB;
  if (!DB) return;
  DB.load();

  const SESSION_KEY = "pp.demoSession";
  function currentUserFromSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const sess = JSON.parse(raw);
      if (!sess.expiresAt || new Date(sess.expiresAt) < new Date()) return null;
      const user = (DB.getState().users || []).find((u) => u.id === sess.userId && u.active);
      return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
    } catch (e) { return null; }
  }
  function actorOf(user) { return user || { id: "system", name: "system", role: "system" }; }
  function requireUser() {
    const user = currentUserFromSession();
    if (!user) throw new Error("Please log in.");
    return user;
  }
  function requirePerm(perm) {
    const user = requireUser();
    if (!DB.hasPerm(user.role, perm)) throw new Error("You don't have permission for this action.");
    return user;
  }
  function requireAny() { return requireUser(); }
  function requireRole(...roles) {
    const user = requireUser();
    if (!roles.includes(user.role)) throw new Error("Only " + roles.join(" / ").replaceAll("_", " ") + " can do this.");
    return user;
  }
  function parseBody(opts) {
    if (!opts || !opts.body) return {};
    try { return JSON.parse(opts.body); } catch (e) { return {}; }
  }
  function ok(data) { return data; }

  async function demoFetch(input, opts) {
    const method = ((opts && opts.method) || ((input && input.method) || "GET")).toUpperCase();
    const url = new URL(String(input && input.url ? input.url : input), location.href);
    const pathname = url.pathname.replace(/\/$/, "") || "/";
    const body = parseBody(opts || (input && typeof input === "object" ? input : {}));
    const s = DB.getState();

    if (pathname === "/api/health") return ok({ ok: true, app: "politician-platform", mode: "frontend-demo", time: new Date().toISOString() });
    if (pathname === "/api/settings" && method === "GET") return ok(s.settings);
    if (pathname === "/api/activities" && method === "GET") {
      let list = DB.publishedActivities();
      const cat = url.searchParams.get("category");
      const q = (url.searchParams.get("q") || "").toLowerCase();
      if (cat) list = list.filter((a) => a.category === cat);
      if (q) list = list.filter((a) => (a.titleEn + " " + a.titleTe + " " + a.bodyEn + " " + a.bodyTe + " " + a.location).toLowerCase().includes(q));
      return ok(list);
    }
    if (pathname === "/api/manifesto" && method === "GET") return ok(DB.publicManifesto());
    if (pathname === "/api/reviews" && method === "GET" && method !== "POST") return ok(DB.publicReviews());
    if (pathname === "/api/events" && method === "GET") {
      const today = DB.todayKey(new Date());
      return ok((s.events || []).filter((e) => e.dateKey >= today).sort((x, y) => x.dateKey.localeCompare(y.dateKey)));
    }
    if (pathname === "/api/wards" && method === "GET") return ok(DB.publicStatsByWard());
    if (pathname === "/api/track" && method === "GET") {
      const found = DB.trackGrievance(url.searchParams.get("ticket") || "");
      if (!found) throw new Error("Ticket not found. Check the number (example GR-1024) and try again.");
      return ok(found);
    }
    if (pathname === "/api/assistant" && method === "POST") return ok(DB.assistantAnswer(body.question || "", body.lang || "en"));
    if (pathname === "/api/grievances" && method === "POST") {
      const out = DB.createGrievance(body);
      return ok({ ok: true, ticket: out.ticket, message: "Grievance received. Please save your ticket number to track it." });
    }
    if (pathname === "/api/reviews" && method === "POST") {
      const r = DB.createReview(body);
      return ok({ ok: true, status: r.status, message: r.status === "approved" ? "Thank you! Your review is live." : "Thank you! Your review will appear after moderation." });
    }
    if (pathname === "/api/volunteers" && method === "POST") {
      DB.createVolunteer(body);
      return ok({ ok: true, message: "Registered ✓ The office will contact you." });
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const email = String(body.email || "").trim().toLowerCase();
      const user = (s.users || []).find((u) => u.email.toLowerCase() === email && u.active);
      if (!user || !DB.verifyPassword(body.password || "", user.passwordHash)) throw new Error("Invalid email or password.");
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString() }));
      DB.transact((st) => DB.audit(st, user, "auth.login", user.id, user.role));
      return ok({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
    if (pathname === "/api/auth/me" && method === "GET") {
      const user = currentUserFromSession();
      if (!user) throw new Error("Not logged in.");
      return ok({ user });
    }
    if (pathname === "/api/auth/logout" && method === "POST") {
      localStorage.removeItem(SESSION_KEY);
      return ok({ ok: true });
    }

    if (pathname === "/api/admin/stats" && method === "GET") { requireAny(); return ok(DB.adminStats()); }
    if (pathname === "/api/admin/grievances" && method === "GET") {
      requirePerm("grievance.read");
      const status = url.searchParams.get("status");
      let list = DB.getState().grievances.slice();
      if (status) list = list.filter((g) => g.status === status);
      return ok(list);
    }
    if (pathname === "/api/admin/activities" && method === "GET") { requirePerm("content.read"); return ok(DB.getState().activities); }
    if (pathname === "/api/admin/reviews" && method === "GET") {
      const user = requireAny();
      if (!DB.hasPerm(user.role, "reviews.moderate") && !DB.hasPerm(user.role, "analytics.read")) throw new Error("You don't have permission for this action.");
      return ok(DB.getState().reviews);
    }
    if (pathname === "/api/admin/manifesto" && method === "GET") { requirePerm("content.read"); return ok(DB.getState().manifesto); }
    if (pathname === "/api/admin/events" && method === "GET") { requireAny(); return ok(DB.getState().events); }
    if (pathname === "/api/admin/volunteers" && method === "GET") { requirePerm("volunteers.read"); return ok(DB.getState().volunteers); }
    if (pathname === "/api/admin/audit" && method === "GET") { requireAny(); return ok(DB.getState().auditLogs.slice(0, 100)); }
    if (pathname === "/api/admin/users" && method === "GET") {
      const user = requireRole("super_admin");
      return ok(DB.getState().users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })));
    }
    if (pathname === "/api/admin/report" && method === "GET") {
      const user = requireAny();
      if (!DB.hasPerm(user.role, "analytics.read") && !DB.hasPerm(user.role, "grievance.read")) throw new Error("You don't have permission for this action.");
      return ok(DB.monthlyReport(url.searchParams.get("month") || new Date().toISOString().slice(0, 7)));
    }
    if (pathname === "/api/admin/kb" && method === "GET") { requireAny(); return ok(DB.getState().kb || []); }

    const grievanceMatch = pathname.match(/^\/api\/admin\/grievances\/([^/]+)$/);
    if (grievanceMatch && method === "PATCH") {
      const actor = requirePerm("grievance.update");
      return ok(DB.updateGrievance(decodeURIComponent(grievanceMatch[1]), body, actorOf(actor)));
    }
    if ((pathname === "/api/admin/activities" || pathname === "/api/admin/activities/create") && method === "POST") {
      const actor = requirePerm("content.create");
      return ok(DB.createActivity(body, actorOf(actor)));
    }
    const activityMatch = pathname.match(/^\/api\/admin\/activities\/([^/]+)\/(submit|approve|reject|publish|unpublish|update)$/);
    if (activityMatch && method === "POST") {
      const action = activityMatch[2];
      const perm = (action === "approve" || action === "publish" || action === "reject") ? "content.approve" : "content.create";
      const actor = requirePerm(perm);
      return ok(DB.transitionActivity(decodeURIComponent(activityMatch[1]), action, actorOf(actor), body));
    }
    const reviewMatch = pathname.match(/^\/api\/admin\/reviews\/([^/]+)\/moderate$/);
    if (reviewMatch && method === "POST") {
      const actor = requirePerm("reviews.moderate");
      return ok(DB.moderateReview(decodeURIComponent(reviewMatch[1]), body.decision, actorOf(actor)));
    }
    if (pathname === "/api/admin/manifesto" && method === "POST") {
      const actor = requirePerm("content.create");
      return ok(DB.upsertManifesto(body, actorOf(actor)));
    }
    if (pathname === "/api/admin/events" && method === "POST") {
      const actor = requireAny();
      if (!DB.hasPerm(actor.role, "events.manage") && !DB.hasPerm(actor.role, "content.create")) throw new Error("You don't have permission for this action.");
      return ok(DB.createEvent(body, actorOf(actor)));
    }
    if (pathname === "/api/admin/kb" && method === "POST") {
      const actor = requireRole("super_admin", "approver");
      return ok(DB.transact((st) => {
        st.kb = st.kb || [];
        const item = {
          id: body.id || ("kb-" + Date.now().toString(36)),
          keywords: Array.isArray(body.keywords) ? body.keywords.map(String) : String(body.keywords || "").split(",").map((x) => x.trim()).filter(Boolean),
          questionEn: String(body.questionEn || "").trim(), questionTe: String(body.questionTe || "").trim(),
          answerEn: String(body.answerEn || "").trim(), answerTe: String(body.answerTe || "").trim(),
          action: String(body.action || "").trim(),
        };
        if (!item.answerEn && !item.answerTe) throw new Error("Add an answer in English or Telugu.");
        const idx = st.kb.findIndex((k) => k.id === item.id);
        if (idx >= 0) st.kb[idx] = item; else st.kb.unshift(item);
        DB.audit(st, actor, "kb.upsert", item.id, item.questionEn);
        return item;
      }));
    }
    if (pathname === "/api/admin/settings" && method === "POST") {
      const actor = requireRole("super_admin");
      return ok(DB.transact((st) => {
        const allowed = ["representativeName", "designation", "constituency", "officePhone", "whatsappNumber", "email", "address", "officeHours", "welcomeEn", "welcomeTe", "videoIntroUrl"];
        for (const k of allowed) if (body[k] != null) st.settings[k] = String(body[k]).trim();
        if (body.social && typeof body.social === "object") {
          st.settings.social = { ...st.settings.social };
          for (const k of ["facebook", "instagram", "x", "youtube"]) if (body.social[k] != null) st.settings.social[k] = String(body.social[k]).trim();
        }
        DB.audit(st, actor, "settings.update", "site", "");
        return st.settings;
      }));
    }
    if (pathname === "/api/admin/users" && method === "POST") {
      const actor = requireRole("super_admin");
      return ok(DB.transact((st) => {
        const email = String(body.email || "").trim().toLowerCase();
        if (!email.includes("@")) throw new Error("Enter a valid email.");
        if (!DB.ROLES.includes(body.role)) throw new Error("Choose a valid role.");
        if (!body.password || String(body.password).length < 8) throw new Error("Password must be at least 8 characters.");
        if (st.users.some((u) => u.email.toLowerCase() === email)) throw new Error("A user with this email already exists.");
        const u = { id: DB.uid("u"), name: String(body.name || email).trim(), email, role: body.role, passwordHash: DB.hashPassword(body.password), active: true, createdAt: new Date().toISOString() };
        st.users.unshift(u);
        DB.audit(st, actor, "user.create", u.id, u.role);
        return { id: u.id, name: u.name, email: u.email, role: u.role };
      }));
    }
    /* Postiz (browser demo): key/base are read from this browser's localStorage only. */
    function postizCfg() {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem("pp.postiz") || "{}"); } catch (e) {}
      const base = String(saved.base || "https://api.postiz.com").replace(/\/$/, "");
      return { base, key: String(saved.apiKey || "").trim() };
    }
    async function postizFetchDemo(pathname2, opts2) {
      const { base, key } = postizCfg();
      if (!key) throw new Error("Add your Postiz API key first (below), then load channels.");
      const res = await fetch(base + pathname2, {
        ...(opts2 || {}),
        headers: { Authorization: key, "Content-Type": "application/json", ...((opts2 && opts2.headers) || {}) },
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = { raw: text.slice(0, 300) }; }
      if (!res.ok) {
        const err = new Error((data && (data.message || data.error)) || `Postiz HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return data;
    }
    function postizSettingsForDemo(identifier) {
      const id = String(identifier || "").toLowerCase();
      if (id === "x") return { __type: "x", who_can_reply_post: "everyone" };
      if (id === "instagram" || id === "instagram-standalone") return { __type: id, post_type: "post" };
      if (id === "youtube") return { __type: "youtube", title: "Post", type: "short" };
      return { __type: id || "facebook" };
    }
    if (pathname === "/api/admin/postiz/status" && method === "GET") {
      requireAny();
      const cfg = postizCfg();
      return ok({ configured: !!cfg.key, base: cfg.base, hasKey: !!cfg.key, mode: "browser-demo" });
    }
    if (pathname === "/api/admin/postiz/integrations" && method === "GET") {
      requireAny();
      const data = await postizFetchDemo("/public/v1/integrations");
      const list = Array.isArray(data) ? data : (data.integrations || data.data || []);
      return ok(list.map((i) => ({ id: i.id, name: i.name, identifier: i.identifier, profile: i.profile || "", picture: i.picture || "", disabled: !!i.disabled, refreshNeeded: !!i.refreshNeeded, customerId: i.customer && i.customer.id ? i.customer.id : "" })));
    }
    if (pathname === "/api/admin/postiz/connect-url" && method === "GET") {
      requirePerm("social.publish");
      const integration = String(url.searchParams.get("integration") || "facebook").trim().toLowerCase();
      const data = await postizFetchDemo("/public/v1/social/" + encodeURIComponent(integration));
      return ok({ url: data.url || "" });
    }
    if (pathname === "/api/admin/postiz/posts" && method === "GET") {
      requireAny();
      const now = Date.now();
      const start = url.searchParams.get("startDate") || new Date(now - 30 * 86400000).toISOString();
      const end = url.searchParams.get("endDate") || new Date(now + 30 * 86400000).toISOString();
      return ok(await postizFetchDemo(`/public/v1/posts?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`));
    }
    if (pathname === "/api/admin/social/publish" && method === "POST") {
      const actor = requirePerm("social.publish");
      const integrationId = String(body.integrationId || "").trim();
      const text = String(body.text || "").trim();
      const mode = ["now", "schedule", "draft"].includes(body.mode) ? body.mode : "draft";
      let dateIso = new Date().toISOString();
      if (mode === "schedule") {
        const d = body.date ? new Date(body.date) : null;
        if (!d || Number.isNaN(d.getTime())) throw new Error("Pick a valid schedule date & time.");
        if (d.getTime() <= Date.now()) throw new Error("Schedule time must be in the future. Use “Post now” to publish immediately.");
        dateIso = d.toISOString();
      }
      if (!integrationId) throw new Error("Choose a connected channel first (load channels, then pick one).");
      if (!text) throw new Error("Post text is empty.");
      let identifier = String(body.identifier || "facebook").trim().toLowerCase();
      try {
        const ints = await postizFetchDemo("/public/v1/integrations");
        const list = Array.isArray(ints) ? ints : (ints.integrations || ints.data || []);
        const found = list.find((i) => i.id === integrationId);
        if (!found) throw new Error("That channel is not connected in Postiz anymore. Refresh the channel list and try again.");
        identifier = String(found.identifier || identifier).toLowerCase();
        const settings = postizSettingsForDemo(identifier);
        if (identifier === "youtube") settings.title = text.split("\n")[0].slice(0, 100) || "Andhra Opticals update";
        const payload = {
          type: mode, date: dateIso, shortLink: false, tags: [],
          posts: [{ integration: { id: integrationId }, value: [{ content: text, image: [] }], settings }],
        };
        if (Array.isArray(body.media) && body.media.length) {
          payload.posts[0].value[0].image = body.media
            .filter((m) => m && String(m.path || "").includes("uploads.postiz.com"))
            .map((m) => ({ id: String(m.id || ""), path: String(m.path) }));
        }
        const result = await postizFetchDemo("/public/v1/posts", { method: "POST", body: JSON.stringify(payload) });
        const job = DB.transact((st) => {
          const j = {
            id: DB.uid("soc"), activityId: String(body.activityId || ""), channel: identifier, integrationId,
            text, mode, date: dateIso, status: mode === "draft" ? "draft-in-postiz" : mode === "schedule" ? "scheduled" : "publishing",
            postiz: Array.isArray(result) ? result : [result], createdBy: actor.name, createdAt: new Date().toISOString(),
          };
          st.socialJobs = st.socialJobs || [];
          st.socialJobs.unshift(j);
          DB.audit(st, actor, "social.publish", j.id, `${identifier} · ${mode}`);
          return j;
        });
        return ok({ ok: true, job, postiz: result, note: mode === "draft" ? "Saved as a Postiz draft. Open Postiz to review, then publish/schedule there." : mode === "schedule" ? "Scheduled in Postiz ✓" : "Publishing now via Postiz ✓" });
      } catch (e) {
        DB.transact((st) => {
          const j = {
            id: DB.uid("soc"), activityId: String(body.activityId || ""), channel: identifier, integrationId,
            text, mode, date: dateIso, status: "failed", error: e.message, createdBy: actor.name, createdAt: new Date().toISOString(),
          };
          st.socialJobs = st.socialJobs || [];
          st.socialJobs.unshift(j);
          DB.audit(st, actor, "social.publish.failed", j.id, e.message);
          return j;
        });
        throw e;
      }
    }

    throw new Error("API route not found (frontend demo).");
  }

  global.__PP_DEMO_API__ = demoFetch;
  global.PoliticianDemoApi = { fetch: demoFetch, currentUser: currentUserFromSession };
})(typeof window !== "undefined" ? window : globalThis);
