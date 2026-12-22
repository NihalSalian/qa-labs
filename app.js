(() => {
  "use strict";

  // ---------- Default Profile & State ----------
  const DEFAULT_PROFILE = {
    name: "Quality Assurance Showcase",
    role: "QA ENGINEER · END-TO-END QUALITY ARCHITECTURE",
    bio: "Interactive quality engineering sandbox demonstrating real-time automated test execution, defect triage, API contract verification, risk-based prioritization, and release go/no-go gating.",
    skills: ["Playwright", "Selenium", "Postman / REST API", "SQL", "CI/CD Gates", "Performance & SLA", "XSS / Security", "Accessibility"]
  };

  const STORAGE_KEY = "qalab_profile_v1";
  const UNIT_PRICE = 49;

  const state = {
    build: "buggy", // "buggy" | "fixed"
    running: false,
    results: {},
    bugs: [],
    history: [],
    apiChecksCount: 0,
    profile: loadProfile()
  };

  // ---------- Helpers ----------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function logConsole(line) {
    const box = $("#assertionConsole");
    const ts = new Date().toLocaleTimeString([], { hour12: false });
    box.textContent += `\n[${ts}] ${line}`;
    box.scrollTop = box.scrollHeight;
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function loadProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.name && Array.isArray(saved.skills)) return saved;
    } catch (_) { /* ignore corrupt storage */ }
    return { ...DEFAULT_PROFILE };
  }

  function renderProfile() {
    $("#profileName").textContent = state.profile.name;
    $("#profileRole").textContent = state.profile.role;
    $("#profileBio").textContent = state.profile.bio;
    $("#headerSubtitle").textContent = `${state.profile.name} · QA Automation & Release Showcase`;
    $("#profileSkills").innerHTML = state.profile.skills
      .map((s) => `<span class="chip">${esc(s)}</span>`)
      .join("");
  }

  // ---------- System Under Test (Real Logic With Toggleable Defects) ----------
  const sut = {
    validateEmail(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
    },

    validatePassword(pw, build) {
      const s = String(pw || "");
      if (build === "buggy") {
        // Defect: accepts weak passwords >= 4 chars with no complexity
        return s.length >= 4;
      }
      return s.length >= 8 && /[A-Z]/.test(s) && /\d/.test(s) && /[^A-Za-z0-9]/.test(s);
    },

    calculateTotal(qtyRaw, promoRaw, build) {
      const qty = Number(qtyRaw);
      const promo = String(promoRaw || "").trim().toUpperCase();

      if (build === "fixed") {
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          return { ok: false, error: "Quantity must be an integer between 1 and 50." };
        }
      }
      // Buggy build skips negative/overflow validation!
      let subtotal = qty * UNIT_PRICE;
      let discount = 0;

      if (promo === "SAVE20") {
        discount = subtotal * 0.2;
      } else if (promo === "SAVE20,SAVE20" || promo === "SAVE20 SAVE20") {
        // Defect: double-stacks promo code in buggy build
        discount = build === "buggy" ? subtotal * 0.4 : subtotal * 0.2;
      }

      const total = Math.max(0, Number((subtotal - discount).toFixed(2)));
      return { ok: true, subtotal, discount: Number(discount.toFixed(2)), total };
    },

    sanitizeNote(note, build) {
      const raw = String(note || "");
      if (build === "buggy") return raw; // Defect: unsanitized HTML/script passthrough
      return raw.replace(/[<>"'&]/g, (c) => ({
        "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;"
      })[c]);
    },

    submitOrder(idempotencyKey, cache, build) {
      if (build === "buggy") {
        // Defect: ignores idempotency key causing duplicate charges
        return { ok: true, orderId: "ORD-" + Math.floor(1000 + Math.random() * 9000), duplicate: cache.has(idempotencyKey) };
      }
      if (cache.has(idempotencyKey)) {
        return { ok: false, status: 409, error: "Duplicate request blocked via idempotency key." };
      }
      cache.add(idempotencyKey);
      return { ok: true, status: 201, orderId: "ORD-" + Math.floor(1000 + Math.random() * 9000) };
    },

    mockCheckoutApi(build) {
      if (build === "buggy") {
        return {
          status: 200,
          latencyMs: 640, // Defect: violates < 300ms SLA
          headers: { "content-type": "application/json" }, // Defect: missing X-Content-Type-Options & CSP
          body: { orderId: null, total: "98.00" } // Defect: wrong schema types
        };
      }
      return {
        status: 201,
        latencyMs: 142,
        headers: {
          "content-type": "application/json",
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'self'"
        },
        body: { orderId: "ORD-8421", total: 98, currency: "USD", status: "CONFIRMED" }
      };
    }
  };

  // ---------- Automated Test Suite (12 Real Assertions) ----------
  const TEST_CASES = [
    {
      id: "TC-001",
      title: "Valid email format accepted on checkout",
      category: "Functional",
      severity: "High",
      run: () => {
        const ok = sut.validateEmail("qa.lead@example.com") && !sut.validateEmail("bad-email");
        return ok
          ? { pass: true, detail: "Valid email accepted and malformed email rejected." }
          : { pass: false, expected: "Accept valid email, reject invalid", actual: "Validation mismatch" };
      }
    },
    {
      id: "TC-002",
      title: "Standard order total calculation (qty=2 × $49)",
      category: "Functional",
      severity: "Critical",
      run: (build) => {
        const res = sut.calculateTotal(2, "", build);
        return res.ok && res.total === 98
          ? { pass: true, detail: `Computed total = $${res.total.toFixed(2)}` }
          : { pass: false, expected: "$98.00", actual: JSON.stringify(res) };
      }
    },
    {
      id: "TC-003",
      title: "Reject negative quantity boundary (-5)",
      category: "Boundary",
      severity: "Critical",
      steps: "1. Open DemoShop Checkout\n2. Enter Qty = -5\n3. Click Simulate Checkout",
      run: (build) => {
        const res = sut.calculateTotal(-5, "", build);
        return !res.ok
          ? { pass: true, detail: "Rejected negative quantity with validation error." }
          : { pass: false, expected: "Validation error (Qty >= 1)", actual: `Order allowed with total $${res.total}` };
      }
    },
    {
      id: "TC-004",
      title: "Reject upper-bound quantity overflow (999)",
      category: "Boundary",
      severity: "High",
      steps: "1. Enter Qty = 999 (max allowed 50)\n2. Submit checkout",
      run: (build) => {
        const res = sut.calculateTotal(999, "", build);
        return !res.ok
          ? { pass: true, detail: "Overflow quantity blocked cleanly." }
          : { pass: false, expected: "HTTP 400 / Max qty 50 error", actual: `Accepted qty=999 ($${res.total})` };
      }
    },
    {
      id: "TC-005",
      title: "Apply valid promo code SAVE20 (20% off)",
      category: "Functional",
      severity: "High",
      run: (build) => {
        const res = sut.calculateTotal(2, "SAVE20", build);
        return res.ok && res.total === 78.4
          ? { pass: true, detail: `SAVE20 applied -> $${res.total.toFixed(2)}` }
          : { pass: false, expected: "$78.40", actual: `$${res.total}` };
      }
    },
    {
      id: "TC-006",
      title: "Prevent duplicate promo stacking (SAVE20,SAVE20)",
      category: "Functional",
      severity: "Critical",
      steps: "1. Enter Qty = 2\n2. Enter Promo = 'SAVE20,SAVE20'\n3. Verify discount does not exceed 20%",
      run: (build) => {
        const res = sut.calculateTotal(2, "SAVE20,SAVE20", build);
        return res.ok && res.total === 78.4
          ? { pass: true, detail: "Double-stacking prevented; single 20% discount applied." }
          : { pass: false, expected: "$78.40 (max 20% off)", actual: `$${res.total} (40% stacked discount!)` };
      }
    },
    {
      id: "TC-007",
      title: "Block weak password policy bypass ('1234')",
      category: "Security",
      severity: "Critical",
      steps: "1. Enter Password = '1234'\n2. Attempt account checkout",
      run: (build) => {
        const accepted = sut.validatePassword("1234", build);
        return !accepted
          ? { pass: true, detail: "Weak password rejected; strong policy enforced." }
          : { pass: false, expected: "Reject password < 8 chars / missing complexity", actual: "Password '1234' accepted" };
      }
    },
    {
      id: "TC-008",
      title: "Escape XSS payload in delivery note",
      category: "Security",
      severity: "Critical",
      steps: "1. Enter '<script>alert(1)</script>' in Delivery Note\n2. Inspect rendered/stored output",
      run: (build) => {
        const out = sut.sanitizeNote("<script>alert(1)</script>", build);
        return !out.includes("<script>")
          ? { pass: true, detail: "Script tags neutralized before rendering." }
          : { pass: false, expected: "HTML-escaped string (&lt;script&gt;...)", actual: `Raw executable output: ${out}` };
      }
    },
    {
      id: "TC-009",
      title: "Idempotency prevents double-click duplicate charge",
      category: "Functional",
      severity: "Critical",
      steps: "1. Double-click Checkout within 100ms\n2. Send identical Idempotency-Key twice",
      run: (build) => {
        const seen = new Set();
        const first = sut.submitOrder("idem-key-99", seen, build);
        const second = sut.submitOrder("idem-key-99", seen, build);
        return first.ok && !second.ok && second.status === 409
          ? { pass: true, detail: "Second request rejected with 409 Conflict." }
          : { pass: false, expected: "409 Conflict on duplicate submit", actual: `Both succeeded (duplicate=${Boolean(second.duplicate)})` };
      }
    },
    {
      id: "TC-010",
      title: "Checkout API contract schema types valid",
      category: "API",
      severity: "High",
      steps: "1. Call POST /api/v2/checkout\n2. Validate orderId (string) and total (number)",
      run: (build) => {
        const resp = sut.mockCheckoutApi(build);
        const ok = typeof resp.body.orderId === "string" && typeof resp.body.total === "number";
        return ok
          ? { pass: true, detail: `Schema valid (orderId=${resp.body.orderId}, total=${resp.body.total})` }
          : { pass: false, expected: "orderId:string, total:number", actual: `orderId:${typeof resp.body.orderId}, total:${typeof resp.body.total}` };
      }
    },
    {
      id: "TC-011",
      title: "Checkout API latency SLA < 300ms",
      category: "Performance",
      severity: "Medium",
      steps: "1. Measure p95 latency of POST /api/v2/checkout\n2. Assert latency < 300ms",
      run: (build) => {
        const resp = sut.mockCheckoutApi(build);
        return resp.latencyMs < 300
          ? { pass: true, detail: `Latency ${resp.latencyMs}ms (within 300ms SLA).` }
          : { pass: false, expected: "< 300ms SLA", actual: `${resp.latencyMs}ms (+${resp.latencyMs - 300}ms breach)` };
      }
    },
    {
      id: "TC-012",
      title: "Form inputs have accessible labels & ARIA feedback",
      category: "A11y",
      severity: "Medium",
      run: () => {
        const inputs = $$("#sutForm input");
        const unlabeled = inputs.filter((el) => !document.querySelector(`label[for="${el.id}"]`));
        const hasLive = $("#sutFeedback").getAttribute("aria-live") === "polite";
        return unlabeled.length === 0 && hasLive
          ? { pass: true, detail: `All ${inputs.length} form controls labeled + aria-live present.` }
          : { pass: false, expected: "0 unlabeled inputs + aria-live", actual: `${unlabeled.length} unlabeled` };
      }
    }
  ];

  // ---------- Rendering: Test Table ----------
  function getFilteredTests() {
    const filter = $("#suiteFilter").value;
    return filter === "all" ? TEST_CASES : TEST_CASES.filter((t) => t.category === filter);
  }

  function renderTestTable() {
    const rows = getFilteredTests().map((tc) => {
      const r = state.results[tc.id];
      let badge = `<span class="status-badge sb-idle">PENDING</span>`;
      let time = "—";
      if (r?.status === "running") badge = `<span class="status-badge sb-run">RUNNING…</span>`;
      if (r?.status === "pass") {
        badge = `<span class="status-badge sb-pass">✓ PASS</span>`;
        time = `${r.ms}ms`;
      }
      if (r?.status === "fail") {
        badge = `<span class="status-badge sb-fail">✕ FAIL</span>`;
        time = `${r.ms}ms`;
      }
      return `
        <tr>
          <td class="tc-id">${esc(tc.id)}</td>
          <td>${esc(tc.title)}</td>
          <td>${esc(tc.category)}</td>
          <td><span class="sev-pill sev-${esc(tc.severity)}">${esc(tc.severity)}</span></td>
          <td>${badge}</td>
          <td>${esc(time)}</td>
        </tr>
      `;
    });
    $("#testTableBody").innerHTML = rows.join("");
  }

  // ---------- Run Test Suite ----------
  async function runSuite({ jumpToRunner = false } = {}) {
    if (state.running) return;
    if (jumpToRunner) switchTab("runner");

    state.running = true;
    state.bugs = [];
    const tests = getFilteredTests();
    const buildLabel = state.build === "buggy" ? "v2.4.0-rc1 (Buggy)" : "v2.4.1 (Patched)";
    $("#assertionConsole").textContent = `[QALab] Starting run on build ${buildLabel} — ${tests.length} cases...`;
    $("#runnerProgressLabel").textContent = `Running 0 / ${tests.length}`;
    $("#runnerProgressFill").style.width = "0%";

    let passed = 0;
    let failed = 0;
    let totalMs = 0;

    for (let i = 0; i < tests.length; i++) {
      const tc = tests[i];
      state.results[tc.id] = { status: "running" };
      renderTestTable();

      const t0 = performance.now();
      await sleep(110);
      const outcome = tc.run(state.build);
      const ms = Math.max(8, Math.round(performance.now() - t0));
      totalMs += ms;

      if (outcome.pass) {
        passed++;
        state.results[tc.id] = { status: "pass", ms, detail: outcome.detail };
        logConsole(`PASS ${tc.id} (${ms}ms) — ${outcome.detail}`);
      } else {
        failed++;
        state.results[tc.id] = { status: "fail", ms, detail: outcome.actual };
        logConsole(`FAIL ${tc.id} (${ms}ms) — Expected: ${outcome.expected} | Actual: ${outcome.actual}`);
        state.bugs.push({
          bugId: `BUG-${2400 + i}`,
          testId: tc.id,
          title: tc.title,
          category: tc.category,
          severity: tc.severity,
          priority: tc.severity === "Critical" ? "P0" : tc.severity === "High" ? "P1" : "P2",
          build: buildLabel,
          steps: tc.steps || `1. Run ${tc.id} on ${buildLabel}\n2. Observe assertion failure`,
          expected: outcome.expected,
          actual: outcome.actual
        });
      }

      const pct = Math.round(((i + 1) / tests.length) * 100);
      $("#runnerProgressFill").style.width = `${pct}%`;
      $("#runnerProgressLabel").textContent = `Running ${i + 1} / ${tests.length}`;
      renderTestTable();
    }

    const passRate = Math.round((passed / tests.length) * 100);
    const critBugs = state.bugs.filter((b) => b.severity === "Critical").length;
    state.history.push({
      label: state.build === "buggy" ? "rc1" : "v2.4.1",
      passRate,
      passed,
      failed,
      total: tests.length
    });
    if (state.history.length > 8) state.history.shift();

    $("#runnerProgressLabel").textContent = `Done · ${passed}/${tests.length} passed`;
    logConsole(`[QALab] Suite finished in ${totalMs}ms — Pass Rate: ${passRate}% (${passed} passed, ${failed} failed).`);

    updateDashboardKPIs({ passed, failed, total: tests.length, totalMs, critBugs, passRate });
    renderBugs();
    renderTrend();
    state.running = false;
    showToast(failed === 0 ? "All tests passed! Release Gate: GO" : `Run complete: ${failed} defect(s) logged`);
  }

  function updateDashboardKPIs({ passed, failed, total, totalMs, critBugs, passRate }) {
    $("#statTotalTests").textContent = TEST_CASES.length;
    $("#statPassed").textContent = passed;
    $("#statFailed").textContent = failed;
    $("#kpiPassRate").textContent = `${passRate}%`;
    $("#kpiOpenCrit").textContent = critBugs;
    $("#kpiDuration").textContent = `${(totalMs / 1000).toFixed(2)}s`;

    const sevPenalty = state.bugs.reduce((acc, b) => acc + (b.severity === "Critical" ? 12 : b.severity === "High" ? 7 : 3), 0);
    const qScore = Math.max(0, Math.min(100, 100 - sevPenalty));
    $("#statQualityScore").textContent = `${qScore}/100`;

    const badge = $("#bugCountBadge");
    badge.textContent = state.bugs.length;
    badge.classList.toggle("zero", state.bugs.length === 0);

    const gateEl = $("#gateStatus");
    gateEl.classList.remove("status-idle", "status-go", "status-nogo", "status-cond");
    if (critBugs > 0 || passRate < 80) {
      gateEl.classList.add("status-nogo");
      gateEl.textContent = "NO-GO";
      $("#gateNote").textContent = `${critBugs} critical defect(s) block release. Review Bug Reports tab.`;
    } else if (failed > 0 || passRate < 95) {
      gateEl.classList.add("status-cond");
      gateEl.textContent = "CONDITIONAL";
      $("#gateNote").textContent = `No critical blockers, but ${failed} test(s) need sign-off waiver.`;
    } else {
      gateEl.classList.add("status-go");
      gateEl.textContent = "GO FOR RELEASE";
      $("#gateNote").textContent = `${passed}/${total} checks green with 0 critical defects.`;
    }
  }

  function renderTrend() {
    const box = $("#trendChart");
    if (state.history.length === 0) return;
    box.innerHTML = state.history.map((h) => {
      const color = h.passRate >= 95 ? "var(--pass)" : h.passRate >= 75 ? "var(--warn)" : "var(--fail)";
      const heightPx = Math.max(10, Math.round(h.passRate * 0.88));
      return `
        <div class="trend-bar-col" title="${esc(h.label)}: ${h.passed}/${h.total} passed">
          <span class="trend-val">${h.passRate}%</span>
          <div class="trend-bar" style="height:${heightPx}px;background:${color};"></div>
          <span class="trend-lbl">${esc(h.label)}</span>
        </div>
      `;
    }).join("");
  }

  // ---------- Bug Reports & Export ----------
  function renderBugs() {
    const el = $("#bugList");
    if (state.bugs.length === 0) {
      el.innerHTML = `<div class="card empty-state">Zero open defects for <strong>${esc(state.build === "buggy" ? "v2.4.0-rc1" : "v2.4.1 (Patched)")}</strong>. Clean build!</div>`;
      return;
    }
    el.innerHTML = state.bugs.map((b, idx) => `
      <article class="bug-card">
        <div class="bug-top">
          <div>
            <span class="tc-id">${esc(b.bugId)}</span>
            <span class="bug-title"> · ${esc(b.title)}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="sev-pill sev-${esc(b.severity)}">${esc(b.priority)} · ${esc(b.severity)}</span>
            <button class="btn btn-ghost btn-sm" data-copy-bug="${idx}">Copy Ticket</button>
          </div>
        </div>
        <div class="muted">Linked Test: <code>${esc(b.testId)}</code> · Category: ${esc(b.category)} · Build: ${esc(b.build)}</div>
        <div class="bug-grid">
          <div class="bug-box"><div class="bug-box-lbl">Expected Result</div>${esc(b.expected)}</div>
          <div class="bug-box"><div class="bug-box-lbl">Actual Result</div>${esc(b.actual)}</div>
        </div>
        <div class="bug-box mt-12">
          <div class="bug-box-lbl">Steps to Reproduce</div>
          <div style="white-space:pre-line">${esc(b.steps)}</div>
        </div>
      </article>
    `).join("");

    $$("[data-copy-bug]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = state.bugs[Number(btn.dataset.copyBug)];
        const md = formatBugMarkdown(b);
        navigator.clipboard?.writeText(md).then(() => showToast(`${b.bugId} copied in Markdown!`));
      });
    });
  }

  function formatBugMarkdown(b) {
    return `### [${b.bugId}] ${b.title}\n- **Priority/Severity:** ${b.priority} / ${b.severity}\n- **Build:** ${b.build}\n- **Test Case:** ${b.testId} (${b.category})\n\n**Steps to Reproduce:**\n${b.steps}\n\n**Expected:** ${b.expected}\n**Actual:** ${b.actual}\n`;
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`Exported ${name}`);
  }

  // ---------- Live SUT Interactive Form ----------
  function updateSutTotal() {
    const qty = $("#sutQty").value;
    const promo = $("#sutPromo").value;
    const res = sut.calculateTotal(qty, promo, state.build);
    $("#sutTotal").textContent = res.ok ? `$${res.total.toFixed(2)}` : "Invalid Qty";
  }

  // ---------- API Contract Studio ----------
  const API_PRESETS = [
    {
      name: "POST /api/v2/auth/login — User Auth",
      method: "POST",
      path: "/api/v2/auth/login",
      payload: { email: "qa.lead@example.com", password: "Password#2026" },
      schema: { token: "string", expiresIn: "number", role: "string" },
      mockResponse: (payload, build) => {
        if (!sut.validatePassword(payload.password, build)) {
          return { status: 400, latencyMs: 88, headers: { "x-content-type-options": "nosniff" }, body: { error: "Weak password rejected" } };
        }
        return {
          status: 200,
          latencyMs: build === "buggy" ? 412 : 118,
          headers: build === "buggy" ? {} : { "x-content-type-options": "nosniff", "content-security-policy": "default-src 'self'" },
          body: { token: "eyJhbGciOiJIUzI1NiJ9.mock.sig", expiresIn: 3600, role: "QA_LEAD" }
        };
      }
    },
    {
      name: "POST /api/v2/checkout — Order Creation",
      method: "POST",
      path: "/api/v2/checkout",
      payload: { sku: "PRO-PLAN-01", qty: 2, promo: "SAVE20" },
      schema: { orderId: "string", total: "number", currency: "string", status: "string" },
      mockResponse: (_payload, build) => sut.mockCheckoutApi(build)
    },
    {
      name: "GET /api/v2/orders/ORD-8421 — Order Lookup",
      method: "GET",
      path: "/api/v2/orders/ORD-8421",
      payload: {},
      schema: { orderId: "string", total: "number", paid: "boolean" },
      mockResponse: (_payload, build) => ({
        status: 200,
        latencyMs: build === "buggy" ? 355 : 94,
        headers: build === "buggy" ? {} : { "x-content-type-options": "nosniff", "content-security-policy": "default-src 'self'" },
        body: { orderId: "ORD-8421", total: 98, paid: true }
      })
    }
  ];

  function initApiStudio() {
    $("#apiPreset").innerHTML = API_PRESETS.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join("");
    loadApiPreset(0);
    $("#apiPreset").addEventListener("change", (e) => loadApiPreset(Number(e.target.value)));
    $("#btnSendApi").addEventListener("click", runApiRequest);
    $("#btnCopyCurl").addEventListener("click", () => {
      const p = API_PRESETS[Number($("#apiPreset").value)];
      const body = $("#apiPayload").value.replace(/\s+/g, " ");
      const cmd = p.method === "GET"
        ? `curl -i https://api.demoshop.local${p.path}`
        : `curl -i -X ${p.method} https://api.demoshop.local${p.path} -H "Content-Type: application/json" -d '${body}'`;
      navigator.clipboard?.writeText(cmd).then(() => showToast("cURL command copied!"));
    });
    $("#btnCopyPlaywright").addEventListener("click", () => {
      const p = API_PRESETS[Number($("#apiPreset").value)];
      const snippet = `test('${p.method} ${p.path} contract', async ({ request }) => {\n  const t0 = Date.now();\n  const res = await request.${p.method.toLowerCase()}('${p.path}', {\n    data: ${$("#apiPayload").value}\n  });\n  expect(res.ok()).toBeTruthy();\n  expect(Date.now() - t0).toBeLessThan(300);\n  expect(res.headers()['x-content-type-options']).toBe('nosniff');\n});`;
      navigator.clipboard?.writeText(snippet).then(() => showToast("Playwright API test copied!"));
    });
  }

  function loadApiPreset(idx) {
    const p = API_PRESETS[idx];
    $("#apiMethod").textContent = p.method;
    $("#apiPath").textContent = p.path;
    $("#apiPayload").value = JSON.stringify(p.payload, null, 2);
  }

  function runApiRequest() {
    const p = API_PRESETS[Number($("#apiPreset").value)];
    let payload;
    try {
      payload = JSON.parse($("#apiPayload").value || "{}");
    } catch (e) {
      $("#apiStatusTag").textContent = "Invalid JSON";
      $("#apiResponseBody").textContent = `JSON Parse Error: ${e.message}`;
      return;
    }

    const res = p.mockResponse(payload, state.build);
    state.apiChecksCount++;
    $("#statApiChecks").textContent = state.apiChecksCount;
    $("#apiStatusTag").textContent = `HTTP ${res.status} · ${res.latencyMs}ms`;
    $("#apiResponseBody").textContent = JSON.stringify(res.body, null, 2);

    const checks = [];
    checks.push({ label: "HTTP Status 2xx", pass: res.status >= 200 && res.status < 300, detail: `HTTP ${res.status}` });

    if ($("#chkSchema").checked) {
      const mismatches = Object.entries(p.schema)
        .filter(([k, t]) => typeof res.body[k] !== t)
        .map(([k, t]) => `${k} expected ${t}, got ${typeof res.body[k]}`);
      checks.push({ label: "JSON Schema Types", pass: mismatches.length === 0, detail: mismatches.length ? mismatches.join("; ") : "All types match" });
    }
    if ($("#chkSla").checked) {
      checks.push({ label: "Latency SLA < 300ms", pass: res.latencyMs < 300, detail: `${res.latencyMs}ms` });
    }
    if ($("#chkHeaders").checked) {
      const ok = Boolean(res.headers["x-content-type-options"]) && Boolean(res.headers["content-security-policy"]);
      checks.push({ label: "Security Headers (CSP / nosniff)", pass: ok, detail: ok ? "Present" : "Missing CSP/nosniff" });
    }

    $("#apiAssertionResults").innerHTML = checks.map((c) => `
      <div class="check-row">
        <span><strong>${esc(c.label)}</strong> · <span class="muted">${esc(c.detail)}</span></span>
        <span class="status-badge ${c.pass ? "sb-pass" : "sb-fail"}">${c.pass ? "PASS" : "FAIL"}</span>
      </div>
    `).join("");
  }

  // ---------- Risk Matrix & Effort Estimator ----------
  const RISK_MODULES = [
    { name: "Payment Checkout", level: "high", meta: "P0 · High Impact · High Likelihood" },
    { name: "Auth & Session", level: "high", meta: "P0 · Security Critical · E2E + API" },
    { name: "Promo / Pricing", level: "high", meta: "P0 · Revenue Risk · Boundary Suite" },
    { name: "Order Search", level: "med", meta: "P1 · API Contract + Pagination" },
    { name: "Cart Sync", level: "med", meta: "P1 · Integration + Concurrency" },
    { name: "Webhooks / Email", level: "med", meta: "P1 · Contract + Retry Policy" },
    { name: "User Preferences", level: "low", meta: "P2 · Unit + Smoke" },
    { name: "Help Docs / FAQ", level: "low", meta: "P2 · Link Check + A11y" },
    { name: "Release Notes", level: "low", meta: "P2 · Visual Spot Check" }
  ];

  function renderRiskMatrix() {
    $("#riskMatrix").innerHTML = RISK_MODULES.map((m) => `
      <div class="risk-cell risk-${m.level}">
        <span class="risk-name">${esc(m.name)}</span>
        <span class="risk-meta">${esc(m.meta)}</span>
      </div>
    `).join("");
  }

  function updateEstimator() {
    const total = Number($("#rngCases").value);
    const autoPct = Number($("#rngAuto").value);
    const avgMin = Number($("#rngMin").value);

    $("#lblCases").textContent = total;
    $("#lblAuto").textContent = `${autoPct}%`;
    $("#lblMin").textContent = avgMin;

    const manualHrs = (total * avgMin) / 60;
    const autoCases = total * (autoPct / 100);
    const manCases = total - autoCases;
    const hybridHrs = (manCases * avgMin) / 60 + (autoCases * 0.4) / 60; // ~24s/case automated + triage buffer
    const saved = Math.max(0, Math.round(((manualHrs - hybridHrs) / manualHrs) * 100));

    $("#outManual").textContent = `${manualHrs.toFixed(1)} hrs`;
    $("#outHybrid").textContent = `${hybridHrs.toFixed(1)} hrs`;
    $("#outSaved").textContent = `${saved}%`;
  }

  // ---------- Build & Tab Switching ----------
  function setBuild(build) {
    state.build = build;
    const label = build === "buggy" ? "v2.4.0-rc1 (Buggy)" : "v2.4.1 (Patched)";
    $("#btnBuildBuggy").classList.toggle("active", build === "buggy");
    $("#btnBuildFixed").classList.toggle("active", build === "fixed");
    $("#gateBuildLabel").textContent = label;
    $("#sutTag").textContent = build === "buggy" ? "v2.4.0-rc1" : "v2.4.1";
    updateSutTotal();
    showToast(`Switched target build to ${label}`);
  }

  function switchTab(tabId) {
    $$(".tab-btn").forEach((b) => {
      const active = b.dataset.tab === tabId;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabId}`));
  }

  // ---------- Events & Init ----------
  function init() {
    renderProfile();
    renderTestTable();
    initApiStudio();
    renderRiskMatrix();
    updateEstimator();
    updateSutTotal();
    $("#footerStamp").textContent = `Session ready · ${new Date().toLocaleDateString()}`;

    $$(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
    $$("[data-jump]").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.jump)));

    $("#btnQuickRun").addEventListener("click", () => runSuite({ jumpToRunner: true }));
    $("#btnRunSuite").addEventListener("click", () => runSuite());
    $("#btnBuildBuggy").addEventListener("click", () => setBuild("buggy"));
    $("#btnBuildFixed").addEventListener("click", () => setBuild("fixed"));
    $("#suiteFilter").addEventListener("change", renderTestTable);
    $("#btnClearConsole").addEventListener("click", () => { $("#assertionConsole").textContent = "[QALab] Console cleared."; });
    $("#btnPrintReport").addEventListener("click", () => window.print());

    // Theme toggle
    $("#btnTheme").addEventListener("click", () => {
      const html = document.documentElement;
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      $("#themeIcon").textContent = next === "dark" ? "☀️" : "🌙";
    });

    // SUT interactive form
    $("#sutQty").addEventListener("input", updateSutTotal);
    $("#sutPromo").addEventListener("input", updateSutTotal);
    $("#sutForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const email = $("#sutEmail").value;
      const pw = $("#sutPassword").value;
      const qty = $("#sutQty").value;
      const promo = $("#sutPromo").value;
      const fb = $("#sutFeedback");
      fb.classList.add("show");

      if (!sut.validateEmail(email)) {
        fb.className = "sut-feedback show err";
        fb.textContent = "Invalid email format.";
        return;
      }
      if (!sut.validatePassword(pw, state.build)) {
        fb.className = "sut-feedback show err";
        fb.textContent = "Password must be 8+ chars with uppercase, number, and symbol.";
        return;
      }
      const res = sut.calculateTotal(qty, promo, state.build);
      if (!res.ok) {
        fb.className = "sut-feedback show err";
        fb.textContent = res.error;
        return;
      }
      fb.className = "sut-feedback show ok";
      fb.textContent = `Simulated checkout succeeded on ${state.build === "buggy" ? "v2.4.0-rc1" : "v2.4.1"} — Charged $${res.total.toFixed(2)}.`;
    });

    // Exports
    $("#btnExportMd").addEventListener("click", () => {
      if (!state.bugs.length) return showToast("No bugs to export.");
      downloadFile("qa-bug-reports.md", state.bugs.map(formatBugMarkdown).join("\n---\n\n"), "text/markdown");
    });
    $("#btnExportJson").addEventListener("click", () => {
      if (!state.bugs.length) return showToast("No bugs to export.");
      downloadFile("qa-bug-reports.json", JSON.stringify(state.bugs, null, 2), "application/json");
    });
    $("#btnExportCsv").addEventListener("click", () => {
      if (!state.bugs.length) return showToast("No bugs to export.");
      const hdr = "BugID,TestID,Priority,Severity,Category,Title,Build,Expected,Actual";
      const rows = state.bugs.map((b) =>
        [b.bugId, b.testId, b.priority, b.severity, b.category, b.title, b.build, b.expected, b.actual]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
      );
      downloadFile("qa-bug-reports.csv", [hdr, ...rows].join("\n"), "text/csv");
    });

    // Estimator sliders
    ["rngCases", "rngAuto", "rngMin"].forEach((id) => $("#" + id).addEventListener("input", updateEstimator));

    // Customize Profile Modal
    $("#btnCustomize").addEventListener("click", () => {
      $("#inpName").value = state.profile.name;
      $("#inpRole").value = state.profile.role;
      $("#inpBio").value = state.profile.bio;
      $("#inpSkills").value = state.profile.skills.join(", ");
      $("#profileModal").classList.remove("hidden");
    });
    $("#btnCloseModal").addEventListener("click", () => $("#profileModal").classList.add("hidden"));
    $("#profileModal").addEventListener("click", (e) => {
      if (e.target.id === "profileModal") $("#profileModal").classList.add("hidden");
    });
    $("#btnResetProfile").addEventListener("click", () => {
      state.profile = { ...DEFAULT_PROFILE };
      localStorage.removeItem(STORAGE_KEY);
      renderProfile();
      $("#profileModal").classList.add("hidden");
      showToast("Profile reset to default.");
    });
    $("#profileForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.profile = {
        name: $("#inpName").value.trim() || DEFAULT_PROFILE.name,
        role: $("#inpRole").value.trim() || DEFAULT_PROFILE.role,
        bio: $("#inpBio").value.trim() || DEFAULT_PROFILE.bio,
        skills: $("#inpSkills").value.split(",").map((s) => s.trim()).filter(Boolean)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.profile));
      renderProfile();
      $("#profileModal").classList.add("hidden");
      showToast("Interview profile saved!");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
