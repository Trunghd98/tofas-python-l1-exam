# Production Deploy & Operations Runbook — TOFAS Python L1 Exam Web

This runbook provides the **manual production deployment**, **Render cleanup**, **emergency rollback**, and **Change Request (`CR`)** procedures for `tofas-python-l1-exam`.

> **Safety Boundary:** AI agents never hold production credentials and never run `git push` or mutate production Render settings. The repository owner executes the steps below manually after Gate 2 approval.

---

## 1. Staging Verification Summary

- **Iteration:** `1` (`it-dept/iter-1`, HEAD `6fce68a`)
- **Automated Checks (`.it-dept/verify.sh`):** `7/7` tests passed (`AC-01` through `AC-07`), `node --check` passed on `server.js` and `public/app.js`, `npm prune` confirmed `0 vulnerabilities` across `69` packages.
- **Staging Smoke Test (`PORT=3458 node server.js`):**
  - `GET /api/health` -> `200 {"ok":true,"exams":2}`
  - `GET /api/exams` -> `200`, 2 exams × 20 questions, zero answer/explanation leaks
  - `POST /api/submit` -> `400` on blank `studentName`, `200` on valid submission with `score10`, `details`, and no `emailStatus`
  - `GET /` -> `200`, only `#student-name` rendered (`#student-class` and `#student-email` removed)
- **Evidence Reports:**
  - `.it-dept/reports/qa-report.md`
  - `.it-dept/reports/review.md`
  - `.it-dept/reports/release-staging.md`

---

## 2. Manual Production Deploy Commands

### Step 1: Ensure `it-dept/iter-1` working tree is clean
Before merging, verify whether `package-lock.json` (and any release report files) need to be committed on `it-dept/iter-1`:

```bash
cd /Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app
git status
# If package-lock.json or docs remain uncommitted:
git add package-lock.json .it-dept/
git commit -m "chore(release): finalize lockfile and release artifacts for iter-1"
npm test
```

### Step 2: Merge `it-dept/iter-1` into `main` and push to GitHub
```bash
cd /Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app
git checkout main
git pull origin main
git merge --no-ff it-dept/iter-1 -m "Release iter-1: simplify TOFAS Python L1 exam flow (remove email delivery)"
npm ci
npm test
git push origin main
```
Remote repository: `https://github.com/Trunghd98/tofas-python-l1-exam.git`.

### Step 3: Clean Up Unused Email Environment Variables in Render Dashboard
Render's `render.yaml` no longer declares any secret/email environment variables, but variables previously added manually in the Render Dashboard persist until deleted:

1. Open [Render Dashboard](https://dashboard.render.com/) -> select service **`tofas-python-l1-exam`**.
2. Go to **Environment** -> **Environment Variables**.
3. Delete any leftover email/SMTP variables if present:
   - `BREVO_API_KEY`
   - `RESEND_API_KEY`
   - `SENDER_EMAIL`
   - `RECIPIENT_EMAILS`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`
4. Click **Save Changes**. (Keep `PORT` if managed by Render automatically; no custom secrets are required.)

### Step 4: Verify Render Production Deploy & Health Check
1. In Render Dashboard -> **Events / Deploys**, confirm the deploy from `main` reaches **Live** (`buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`).
2. Run post-deploy smoke checks against your production URL (replace `<RENDER_URL>` with your live Render URL):

```bash
curl -fsS "https://<RENDER_URL>/api/health"
# Expected: {"ok":true,"exams":2}

curl -fsS "https://<RENDER_URL>/api/exams" | node -e '
  const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
  console.log({ ok: d.ok, exams: d.exams.length, qCounts: d.exams.map(e => e.questions.length),
    leaks: d.exams.some(e => e.questions.some(q => "correct_answers" in q || "explanation" in q)) });
'
# Expected: { ok: true, exams: 2, qCounts: [ 20, 20 ], leaks: false }
```

3. Open `https://<RENDER_URL>/` in a browser and verify:
   - Only **Họ và tên** (`#student-name`) and exam selector are displayed (no Class or Email inputs).
   - Submitting an exam immediately displays the score (`10`-point scale & `%`), **Sao chép tóm tắt**, and Vietnamese explanations with no email banner.

---

## 3. Emergency Production Rollback Procedures

### Option A: Immediate Rollback via Render Dashboard (Fastest)
1. Open Render Dashboard -> **`tofas-python-l1-exam`** -> **Deploys**.
2. Locate the previous known-good deploy (e.g., commit `9609871`).
3. Click **Rollback to this deploy** and wait for status **Live**.
4. Verify `curl -fsS "https://<RENDER_URL>/api/health"` returns HTTP `200`.

> **Note:** Commit `9609871` includes the legacy Brevo/SMTP email flow; if you roll back to `9609871` and still need email sending there, restore the required email env vars in Render Dashboard. Otherwise, use Option B or push a forward fix on `main`.

### Option B: Git Revert on `main` (Clean Source Rollback)
```bash
cd /Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app
git checkout main
git pull origin main
git log -n 5 --oneline
# Replace <MERGE_COMMIT_SHA> with the merge commit from Step 2:
git revert -m 1 <MERGE_COMMIT_SHA>
npm ci
npm test
git push origin main
```
Wait for Render to redeploy `main` and re-verify `https://<RENDER_URL>/api/health`.

---

## 4. Opening Future Change Requests (`CR`) with `it-department`

Once this iteration reaches `DONE`, you can request future enhancements or bug fixes without overwriting prior history:

1. Ensure `.it-dept/state.json` is in `DONE` state.
2. Start a new session or ask the IT Orchestrator in this workspace:
   - e.g., *"Open a Change Request to add `<new feature or bugfix>`"*
3. Or initialize the next iteration explicitly via `state-cli.py`:
   ```bash
   python3 /Users/trunghd/.gemini/config/plugins/it-department/scripts/state-cli.py open-cr \
     --workspace /Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app \
     --summary "<Short description of the change request>"
   ```
   This increments `iteration` (`1` -> `2`), preserves prior task records in `.it-dept/backlog.json`, and creates a fresh `it-dept/iter-2` workflow cycle (`Intake -> Design -> Build -> Verify -> Release -> Handover`).
