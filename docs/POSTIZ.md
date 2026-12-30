# Postiz integration — upload & post to many channels

**Engine:** [Postiz](https://github.com/gitroomhq/postiz-app) (AGPL-3.0 upstream; this portal integrates its public API, no Postiz code is vendored). Cloud: https://postiz.com · API base: `https://api.postiz.com` · Docs: https://docs.postiz.com/public-api/introduction

## How it connects

```
Admin → Social publishing
  ├─ (Demo browser mode) API key saved in this browser (localStorage pp.postiz)
  │     → js/demo-api.js calls Postiz directly
  └─ (Production server mode) POSTIZ_API_KEY env var on the server
        → server.js proxies /api/admin/postiz/*  (key never reaches the browser)
```

Endpoints used (verified against official docs, Dec 2026):
- `GET  /public/v1/integrations` — list connected channels (= integrations)
- `POST /public/v1/posts` — `{type: now|schedule|draft, date, posts:[{integration:{id}, value:[{content, image}], settings:{__type}}]}`
- `GET  /public/v1/social/{provider}` — OAuth connect URL (facebook, instagram, x, youtube, linkedin, telegram, …)
- `GET  /public/v1/posts?startDate=&endDate=` — recent/scheduled posts

Per-channel settings sent by this portal: X `{__type:"x", who_can_reply_post:"everyone"}`, Facebook `{__type:"facebook"}`, Instagram `{__type:"instagram", post_type:"post"}`, YouTube `{__type:"youtube", title, type:"short"}`. Media: only pre-uploaded `uploads.postiz.com` URLs are passed through (see Postiz upload flow).

Rate limit: ~90–100 create-post calls/hour per instance; schedule many posts in one request where possible.

**Who can publish:** the `social.publish` permission — granted to Super Admin, Approver and Office Manager only. Content Editors can draft activities but cannot post/schedule (server returns 403), so publishing always stays with a senior office role.

## You do this once (5 minutes)

1. Create/login at **postiz.com** (or self-host Postiz — see upstream README/docker-compose).
2. Connect channels in Postiz: **Add Channel** → Facebook Page / Instagram / X / YouTube / LinkedIn / Telegram → approve OAuth. (Instagram needs a Business/Creator account linked to the Facebook Page.)
3. Get the key: Postiz → **Settings → API → Reveal** → copy the key.
4. **Demo today:** Admin → Social publishing → paste key → **Save key in this browser** → **Load my channels** → pick channel → write/pick activity text → **Post now / Schedule / Save as draft**.
5. **Production:** set `POSTIZ_API_KEY` (+ optional `POSTIZ_API_URL` for self-hosted) in the host env vars and redeploy — the same Social tab then uses the server key automatically (status line shows “Connected via server key”).

WhatsApp: intentionally **manual-share only** (no Status/group automation), per platform policy.

## Troubleshooting

| Symptom | Fix |
|---|---|
| “POSTIZ_API_KEY is not set” | Set the env var (production) or paste the key in the Social tab (demo), then reload channels |
| 401 from Postiz | Key rotated/expired — copy a fresh key from Postiz Settings |
| Channel missing from list | Connect it in Postiz first (Add Channel), then tap Load channels |
| “refreshNeeded” channel | Reconnect it in Postiz (avatar reconnect marker); due posts may fail until refreshed |
| Schedule rejected | Pick a future date/time, or use Post now |
| 413 payload too large | Upload media in Postiz first; don't inline base64 images |
| “You don't have permission” on Post now | Log in as Super Admin / Approver / Office Manager — Editors cannot publish (`social.publish`) |
