# QALab — Interactive QA Engineering Showcase & Live Test Lab

A zero-dependency, interview-ready interactive web app demonstrating end-to-end Quality Assurance engineering:
- **Live Test Runner** with toggleable defective (`v2.4.0-rc1`) vs. patched (`v2.4.1`) builds executing 12 real functional, boundary, security (XSS/password), idempotency, API contract, latency SLA, and accessibility assertions.
- **Release Readiness Gate** computing live `GO` / `CONDITIONAL` / `NO-GO` decisions and a weighted Quality Score with pass-rate trend history.
- **API Contract Studio** with editable JSON payloads, schema type validation, SLA `< 300ms` checks, security header checks, and one-click **cURL / Playwright snippet** export.
- **Auto-Generated Bug Reports** formatted for Jira/Linear with one-click ticket copy and **Markdown / CSV / JSON** export.
- **Risk-Based Test Matrix & Automation ROI Estimator** with interactive sliders and a shift-left CI/CD gate blueprint.
- **Customize Profile** button (saved in `localStorage`) so you can brand the app with your own name, role, and stack before any interview.

## Open Locally
Open `index.html` directly in any browser — no server or build step required.

## Turn It Into a Public Clickable Link (60 seconds)
1. **Netlify Drop (fastest):** Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag the `qa-interview-lab` folder onto the page. You get an instant `https://...netlify.app` link for your resume & LinkedIn.
2. **GitHub Pages (permanent portfolio URL):** Push this folder to a GitHub repo, open **Settings → Pages → Source: `main` / root**, and share `https://<username>.github.io/<repo>/`.

## 60-Second Interview Demo Flow
1. Click **Run All Tests** on `v2.4.0-rc1 · Buggy` → Gate turns **NO-GO** with live failures.
2. Open **Bug Reports** → Show structured tickets and export Markdown/CSV/JSON.
3. Open **API Contract Studio** → Validate payload schema/SLA and copy a Playwright test snippet.
4. Switch build to **`v2.4.1 · Patched`** → Re-run → Gate turns **GO FOR RELEASE** with 12/12 passing and updated trend chart.
5. Click **Export / Print Sign-Off** to generate a clean PDF release sign-off report.

## Companion Playwright Suite
Already configured in `package.json` and `playwright.config.js` (uses your installed Google Chrome in headless mode):
```bash
npm test
```
