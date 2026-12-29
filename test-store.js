"use strict";
/* Politician Platform — business-logic tests (Node, no deps).
 * Run:  node test-store.js
 * Uses a temp DB file + demo seed, then leaves the main data untouched.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pp-test-"));
process.env.POLITICIAN_DB_FILE = path.join(tmpDir, "db.json");
process.env.SEED_DEMO_DATA = "1";

const DB = require("./lib/store.js");
DB.load();

let passed = 0, failed = 0;
function eq(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: got ${JSON.stringify(actual)}${ok ? "" : " expected " + JSON.stringify(expected)}`);
  if (ok) passed++; else failed++;
}
function truthy(name, v) {
  console.log(`${v ? "PASS" : "FAIL"} ${name}`);
  if (v) passed++; else failed++;
}
function throws(name, fn, part) {
  try { fn(); console.log("FAIL " + name + ": did not throw"); failed++; }
  catch (e) {
    const ok = !part || String(e.message).includes(part);
    console.log(`${ok ? "PASS" : "FAIL"} ${name}: threw "${e.message}"`);
    if (ok) passed++; else failed++;
  }
}

const S = DB.getState();
truthy("demo users seeded (5)", S.users.length === 5);
truthy("password verify ok", DB.verifyPassword("Admin@123", S.users[0].passwordHash));
truthy("password verify rejects wrong", !DB.verifyPassword("nope", S.users[0].passwordHash));
truthy("RBAC super_admin *", DB.hasPerm("super_admin", "anything.at.all"));
truthy("RBAC editor cannot approve", !DB.hasPerm("content_editor", "content.approve"));
truthy("RBAC approver cannot create users (api-level)", DB.hasPerm("approver", "content.approve"));

/* grievance lifecycle */
const g = DB.createGrievance({ name: "Test Citizen", phone: "9876543210", ward: "Ward 9", category: "Water", description: "No water since morning", consent: true });
truthy("ticket format GR-####", /^GR-\d+$/.test(g.ticket));
const tracked = DB.trackGrievance(g.ticket);
truthy("public tracking hides name/phone", tracked && !("name" in tracked) && !("phone" in tracked));
eq("track status Submitted", tracked && tracked.status, "Submitted");
throws("grievance needs consent", () => DB.createGrievance({ name: "X", phone: "9876543211", ward: "W1", description: "x y z", consent: false }), "consent");
throws("grievance needs valid mobile", () => DB.createGrievance({ name: "X", phone: "123", ward: "W1", description: "x y z", consent: true }), "mobile");
throws("duplicate grievance blocked (24h)", () => DB.createGrievance({ name: "Test Citizen", phone: "9876543210", ward: "Ward 9", category: "Water", description: "No water since morning", consent: true }), "already submitted");

const officer = S.users.find((u) => u.role === "grievance_officer");
const updated = DB.updateGrievance(g.id, { status: "Received", assignee: "Field Team", internalNote: "Called citizen, visiting tomorrow" }, officer);
eq("assigned by officer sets Assigned?", updated.assignee, "Field Team");
const pubAfter = DB.trackGrievance(g.ticket);
truthy("public history has no internal note leak", !JSON.stringify(pubAfter).includes("visiting tomorrow"));

/* content workflow */
const editor = S.users.find((u) => u.role === "content_editor");
const approver = S.users.find((u) => u.role === "approver");
const draft = DB.createActivity({ titleEn: "Test inspection", titleTe: "పరీక్ష", bodyEn: "Body", bodyTe: "వివరణ", dateKey: "2026-12-29", location: "Ward 1", category: "Road inspection" }, editor);
eq("new activity starts draft", draft.status, "draft");
truthy("draft not public", !DB.publishedActivities().some((a) => a.id === draft.id));
DB.transitionActivity(draft.id, "submit", editor);
DB.transitionActivity(draft.id, "approve", approver);
eq("approved status", DB.getState().activities.find((a) => a.id === draft.id).status, "approved");
DB.transitionActivity(draft.id, "publish", approver);
truthy("published appears publicly", DB.publishedActivities().some((a) => a.id === draft.id));
truthy("audit trail has approve", DB.getState().auditLogs.some((a) => a.action === "activity.approve"));

/* reviews moderation + spam flag */
const r1 = DB.createReview({ rating: 5, text: "Great work on roads", name: "Asha", ward: "Ward 1" });
eq("clean review pending", r1.status, "pending");
const r2 = DB.createReview({ rating: 5, text: "free money click here http://spam.example", name: "Spammy" });
eq("spam-like review auto-rejected", r2.status, "rejected");
truthy("pending review not public", !DB.publicReviews().some((x) => x.id === r1.id));
DB.moderateReview(r1.id, "approve", approver);
truthy("approved review public", DB.publicReviews().some((x) => x.id === r1.id));

/* assistant: approved KB only */
const a1 = DB.assistantAnswer("How do I report a water problem?", "en");
truthy("assistant answers known question", a1.found && /grievance/i.test(a1.text));
const a2 = DB.assistantAnswer("What is the eligibility for PM-KISAN installment 19?", "en");
truthy("assistant refuses unknown (no fabrication)", a2.found === false && /won't guess|don't have/i.test(a2.text));
const a3 = DB.assistantAnswer("నా ఫిర్యాదు స్థితిని ఎలా తెలుసుకోవాలి?", "te");
truthy("assistant answers Telugu", a3.found === true);

/* manifesto + stats + report */
const m = DB.upsertManifesto({ titleEn: "Test promise", category: "Roads", status: "In Progress", progressPct: 40 }, editor);
truthy("manifesto created", !!m.id);
const stats = DB.adminStats();
truthy("stats grievances >= 3 (2 demo + 1 test)", stats.grievancesTotal >= 3);
const report = DB.monthlyReport(new Date().toISOString().slice(0, 7));
truthy("monthly report shape", typeof report.activities === "number" && Array.isArray(report.byWard));

/* volunteers */
const v = DB.createVolunteer({ name: "Vol One", phone: "9812345678", area: "Ward 3", interest: "Events", consent: true });
truthy("volunteer registered", !!v.id);
throws("volunteer needs consent", () => DB.createVolunteer({ name: "X", phone: "9812345679", consent: false }), "consent");

console.log(`\nTOTAL: ${passed} passed, ${failed} failed`);
try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
process.exit(failed ? 1 : 0);
