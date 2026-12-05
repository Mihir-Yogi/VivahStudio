# VIVAH security audit — 5 Dec 2026

## Result
No secrets were leaked and no critical holes were found. 14 weaknesses were fixed and tested locally.
**Three steps are left for you** (see the end).

## What was checked
| Area | Finding | Status |
|---|---|---|
| Git history (all commits) | No passwords, keys or tokens ever committed. Only `server/.env.example`, which is empty. | ✅ Clean |
| API keys / env vars | `MONGODB_URI`, `BLOB_READ_WRITE_TOKEN` and `ADMIN_KEY` are read only by the server and never reach the browser. `GOOGLE_CLIENT_ID` is public by design. | ✅ Clean |
| `.gitignore` | Covered `.env`, but not `.env.local`/`.env.production`, `.vercel/` or key files | 🔧 Fixed |
| Exposed files | An old local preview server (port 5173) shared the **whole project folder, including `server/.env` and `.git`**, with anyone on the same Wi-Fi | 🔧 Stopped and removed |
| Admin sign-in | Signed 12h/30-day passes; timing-safe compare; lockout for 5 wrong tries per address | 🔧 Added: hashed password option, lockout for attackers spread over many addresses, password length cap |
| Admin routes | Every `/api/admin/*` route needs a valid pass. On Vercel the admin stays locked until a password is set. | ✅ Verified (401 without a pass, 401 for a forged pass) |
| "Reset demo data" | Would wipe all real photos, bookings and reviews if triggered on the live site | 🔧 Disabled on the live site |
| Blob uploads | Any file name/folder could be requested | 🔧 Only `media/<name>` is allowed |
| Privacy | The public calendar showed the first name of everyone waiting for a booking | 🔧 Names removed. The booking reply no longer echoes the phone number |
| Forms / input | All fields are trimmed and length-limited. Dates, times, stars, status and celebration type are checked against fixed lists | ✅ Plus: max 3 years ahead, max 300 waiting requests, broken review lists can't crash the server |
| XSS | Every place that puts text on the page was reviewed. Visitor/admin text is escaped or set as plain text. Uploads can't be SVG/HTML. | ✅ Clean. Plus: a strict Content-Security-Policy blocks injected outside scripts and frames |
| Database injection | Queries use plain string ids | 🔧 Mongoose `sanitizeFilter` + `strictQuery` added as a safety net |
| Rate limiting | Already limited: sign-in, reviews, booking requests | 🔧 Added 300 requests/min per visitor for the whole API; Google token checks limited before they run |
| Error messages / debug | Bad JSON gave a 500 error; one upload error echoed internal text | 🔧 Safe 400/413 messages; details only in server logs. No source maps, no `X-Powered-By` |
| CORS | No CORS headers, so other websites can't call the API from a browser | ✅ Clean |
| Security headers | Only `/admin` had some | 🔧 Site-wide: CSP, HSTS, `nosniff`, frame blocking, Referrer-Policy, Permissions-Policy. The API and uploads got the same. Uploads are served sandboxed |
| Dependencies | 4 high-severity issues (old `zod` inside Vercel Blob). `next`/`react` were set to "latest". | 🔧 `npm audit`: **0 vulnerabilities**. Versions pinned. Nothing unused found |

## Passwords
The site has no user accounts, so no user passwords are stored. The admin password is the only one.
You can now store only a **scrypt hash** of it: `ADMIN_PASSWORD_HASH`. Sign-in checks the hash, and the real password is kept nowhere.

## Your three steps
1. **Use a strong admin password stored as a hash:**
   - Run `npm run hash-password -w server` and type a new password: 12+ characters; 4 random words is ideal.
   - In Vercel → Settings → Environment Variables, add `ADMIN_PASSWORD_HASH`. For the value, paste only the printed value (it starts with `scrypt$`), then redeploy.
   - Sign in with the new password. Once it works, delete `ADMIN_KEY` and redeploy. Until then the old password keeps working too. Everyone signed in gets signed out once.
2. **Hide the admin's address:** in Vercel, add `ADMIN_PATH` with a private word only you know, e.g. `studio-k7q2m9x4`.
   - The admin then opens at `yoursite/studio-k7q2m9x4`. Bookmark it.
   - `yoursite/admin` shows "page not found".
   - The website no longer links to the admin anywhere.
3. **Push these changes** so the live site gets them.

## Known limits (fine for a studio site)
- Rate limits and lockouts are counted per server instance. On Vercel, a determined attacker who spreads requests across instances gets more tries. A long password is what really protects the admin.
- The CSP allows inline scripts, which Next.js needs. Outside scripts are blocked.
- Old prototype files in the project root are not deployed: `index.html`, `admin.html`, `Canon_DSLR/`, `assets/`, `gallery/`, `dslr/`. They can be deleted to tidy up.
