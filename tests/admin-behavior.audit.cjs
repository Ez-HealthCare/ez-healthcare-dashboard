const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { createServer } = require("node:http");
const path = require("node:path"),
  os = require("node:os");
const qa = fs.mkdtempSync(path.join(os.tmpdir(), "admin-ui-"));
const WebSocket = globalThis.WebSocket;
const browserMessages = [];
const repo = path.resolve(__dirname, "..");
console.log("QA artifacts: " + qa);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cdp(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const raw = event.data;
    const d = JSON.parse(raw);
    if (d.method === "Runtime.consoleAPICalled")
      browserMessages.push({
        type: d.params.type,
        message: d.params.args.map((arg) => arg.value || arg.description || "").join(" "),
      });
    if (d.method === "Runtime.exceptionThrown")
      browserMessages.push({
        type: "exception",
        message: d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text,
      });
    if (!d.id) return;
    const p = pending.get(d.id);
    pending.delete(d.id);
    d.error ? p?.reject(Error(d.error.message)) : p?.resolve(d.result);
  });
  return {
    ready: new Promise((r) => ws.addEventListener("open", r)),
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const next = ++id;
        pending.set(next, { resolve, reject });
        ws.send(JSON.stringify({ id: next, method, params }));
      });
    },
    close() {
      ws.close();
    },
  };
}
(async () => {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date()
  );
  const person = {
    id: "admin-fixture",
    role: "ADMIN",
    profileComplete: true,
    name: "Admin QA",
    email: "admin@example.test",
  };
  const users = [
    {
      id: "user-fixture",
      name: "Nguyễn Minh An — nhân viên kiểm thử tên dài tại phòng khám tổng quát",
      email: "long.employee.address.for.layout@example.test",
      role: "DOCTOR",
      phone: "0901234567",
      nationalId: "012345678901",
      gender: "Nam",
      isActive: true,
      createdAt: new Date().toISOString(),
    },
  ];
  for (let i = 2; i <= 25; i++)
    users.push({
      ...users[0],
      id: "user-" + i,
      name: "QA User " + i,
      email: "qa" + i + "@example.test",
    });
  const departments = [
    {
      id: "dept-fixture",
      code: "P.102",
      name: "Phòng khám Nội tổng quát và quản lý bệnh mạn tính — tên dài để kiểm tra bố cục",
      roomType: "CONSULTATION",
      floor: 1,
      avgServiceTimeMin: 15,
      maxQuotaPerSlot: 40,
      isActive: true,
    },
  ];
  const schedules = [
    {
      id: "schedule-fixture",
      doctorId: users[0].id,
      doctor: users[0],
      departmentId: departments[0].id,
      department: departments[0],
      shiftDate: today,
      shiftType: "MORNING",
      maxQuota: 40,
    },
  ];
  for (let i = 2; i <= 12; i++) {
    const dept = {
      ...departments[0],
      id: "dept-" + i,
      code: "P." + (200 + i),
      name: "Phòng chuyên khoa " + i + " — tên dài kiểm tra bố cục",
    };
    departments.push(dept);
    if (i <= 8)
      schedules.push({
        ...schedules[0],
        id: "schedule-" + i,
        departmentId: dept.id,
        department: dept,
        shiftType: i % 2 ? "AFTERNOON" : "MORNING",
        doctor: { name: "Bác sĩ kiểm thử " + i, email: "doctor" + i + "@example.test" },
      });
  }
  const reception = [
    {
      id: "shift-fixture",
      businessDate: today,
      shiftType: "MORNING",
      deskCode: "01",
      receptionistId: "reception-fixture",
      receptionist: { name: "Lễ tân kiểm thử", email: "reception@example.test" },
      acceptingCalls: true,
    },
  ];
  const logs = [
    {
      id: "log-fixture",
      actorRole: "ADMIN",
      action: "UPDATE_DEPARTMENT",
      targetEntityType: "Department",
      targetEntityId: "12345678-1234-1234-1234-123456789012",
      createdAt: new Date().toISOString(),
      ipAddress: "127.0.0.1",
      metadata: { note: "Dữ liệu kiểm thử", long: "x".repeat(300) },
    },
  ];
  let writeDelay = 0;
  let mode = "normal",
    failWrites = 0;
  const requests = [],
    writes = [];
  const api = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const url = new URL(req.url, "http://fixture"),
      p = url.pathname.replace("/api", "");
    res.setHeader("content-type", "application/json");
    requests.push(p + url.search);
    if (p === "/auth/me") {
      res.end(JSON.stringify(person));
      return;
    }
    if (p.includes("/admin/") && mode === "loading") await sleep(1800);
    if (p.includes("/admin/") && mode === "error") {
      res.statusCode = 503;
      res.end(JSON.stringify({ message: "Fixture unavailable" }));
      return;
    }
    if (req.method !== "GET") {
      writes.push({ method: req.method, path: p, body: raw ? JSON.parse(raw) : {} });
      if (writeDelay) await sleep(writeDelay);
      if (failWrites-- > 0) {
        res.statusCode = 503;
        res.end(JSON.stringify({ message: "Lỗi lưu mô phỏng" }));
        return;
      }
      if (p.endsWith("/users/user-fixture")) Object.assign(users[0], JSON.parse(raw));
      res.end(JSON.stringify(users[0]));
      return;
    }
    const empty = mode === "empty";
    let body = {};
    if (p === "/admin/stats")
      body = {
        users: {
          total: empty ? 0 : 21,
          active: empty ? 0 : 21,
          byRole: empty
            ? {}
            : {
                PATIENT: 6,
                DOCTOR: 7,
                NURSE: 2,
                RECEPTIONIST: 3,
                ADMIN: 1,
                LAB_TECHNICIAN: 1,
                EMERGENCY_STAFF: 1,
              },
        },
        departments: { total: 12, active: 11 },
        schedules: { total: 202 },
        visits: { total: empty ? 0 : 8 },
      };
    else if (p === "/admin/users") {
      const filtered = empty
        ? []
        : users.filter(
            (u) =>
              !url.searchParams.get("search") ||
              (u.name + " " + u.email)
                .toLowerCase()
                .includes(url.searchParams.get("search").toLowerCase())
          );
      const pageNum = Number(url.searchParams.get("page") || 1),
        limit = Number(url.searchParams.get("limit") || 10);
      body = {
        items: filtered.slice((pageNum - 1) * limit, pageNum * limit),
        total: filtered.length,
        page: pageNum,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      };
    } else if (p === "/admin/departments")
      body = empty
        ? []
        : url.searchParams.get("archived") === "true"
          ? departments.map((d) => ({
              ...d,
              id: "archived-" + d.id,
              isActive: false,
              archivedAt: "2026-11-26T10:00:00Z",
            }))
          : departments;
    else if (p === "/admin/schedules") body = empty ? [] : schedules;
    else if (p === "/admin/reception-shifts") body = empty ? [] : reception;
    else if (p === "/admin/audit-logs")
      body = { items: empty ? [] : logs, total: empty ? 0 : 1, page: 1, limit: 10, totalPages: 1 };
    else if (p === "/admin/reports/summary")
      body = {
        totalVisits: empty ? 0 : 8,
        uniquePatients: empty ? 0 : 7,
        statEmergencyCount: 0,
        emergencyRate: 0,
        byStatus: empty ? {} : { COMPLETED: 5, CLINIC_WAITING: 3 },
      };
    else if (p === "/admin/reports/departments")
      body = empty
        ? []
        : [{ ...departments[0], totalInitialVisits: 8, totalCurrentVisits: 8, completedVisits: 5 }];
    else if (p === "/admin/reports/eta-performance")
      body = {
        totalForecasts: 8,
        evaluatedCount: empty ? 0 : 5,
        maeMinutes: 2,
        avgActualWaitMinutes: 12,
        avgEstimatedWaitMinutes: 10,
        within3MinCount: 4,
        within3MinRate: 80,
        within5MinCount: 5,
        within5MinRate: 100,
        distribution: { under3Min: 4, from3To5Min: 1, from5To10Min: 0, over10Min: 0 },
      };
    else if (p === "/admin/reports/triage-risk")
      body = {
        totalVitals: 0,
        riskTiers: {
          low: { count: 0, percentage: 0 },
          medium: { count: 0, percentage: 0 },
          high: { count: 0, percentage: 0 },
        },
        redFlags: { count: 0, percentage: 0, reasons: {} },
      };
    else if (p.includes("configs") || p.includes("triage-rules") || p.includes("notifications"))
      body = [];
    res.end(JSON.stringify(body));
  });
  await new Promise((r) => api.listen(0, "127.0.0.1", r));
  const web = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "14572"],
    {
      cwd: repo,
      env: {
        ...process.env,
        API_URL: `http://127.0.0.1:${api.address().port}/api`,
        APP_ORIGIN: "http://127.0.0.1:14572",
      },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  const chrome = spawn(
    process.env.CHROMIUM_EXECUTABLE ||
      path.join(
        os.homedir(),
        "AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe"
      ),
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--remote-debugging-port=0",
      "--user-data-dir=" + qa + "/browser-profile",
      "about:blank",
    ],
    { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }
  );
  let browser, page;
  try {
    const url = await new Promise((resolve, reject) => {
      chrome.stderr.on("data", (raw) => {
        const m = raw.toString().match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) resolve(m[1]);
      });
      setTimeout(() => reject(Error("chrome timeout")), 10000).unref();
    });
    browser = cdp(url);
    await browser.ready;
    const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
    const targets = await (await fetch("http://" + new URL(url).host + "/json/list")).json();
    page = cdp(targets.find((t) => t.id === targetId).webSocketDebuggerUrl);
    await page.ready;
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    const evaluate = async (expression) => {
      const r = await page.send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (r.exceptionDetails)
        throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await page.send("Network.setCookie", {
      name: "ez_access",
      value: "fixture",
      url: "http://127.0.0.1:14572",
      httpOnly: true,
    });

    const wait = async (expression) => {
      for (let i = 0; i < 160; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw Error("UI wait: " + expression);
    };
    const click = async (text) => {
      await evaluate(
        '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()===' +
          JSON.stringify(text) +
          ").click()"
      );
      await sleep(450);
    };
    const navigate = async (route) => {
      await page.send("Page.navigate", { url: "http://127.0.0.1:14572/dashboard/admin" + route });
      await wait('!!document.querySelector("h1")');
      await sleep(mode === "loading" ? 150 : 800);
    };
    const viewport = async (width, height) =>
      page.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 768,
      });
    const shot = async (name) => {
      const result = await page.send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(qa, name + ".png"), Buffer.from(result.data, "base64"));
    };
    const _bounded = async (label) => {
      const d = await evaluate("({w:innerWidth,scroll:document.documentElement.scrollWidth})");
      if (d.scroll > d.w + 1) throw Error(label + " page overflow " + JSON.stringify(d));
    };
    const _modal = async (label) => {
      await wait('!!document.querySelector(".ant-modal")');
      await sleep(400);
      const b = await evaluate(
        '(()=>{const e=document.querySelector(".ant-modal-container")||document.querySelector(".ant-modal-content"),r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight}})()'
      );
      if (b.top < 0 || b.bottom > b.height + 1)
        throw Error(label + " modal outside viewport " + JSON.stringify(b));
      await shot(label);
    };
    // Wait for the isolated production server, never use the developer's running web/API.
    for (let i = 0; i < 80; i++) {
      try {
        const r = await fetch("http://127.0.0.1:14572/");
        if (r.status < 500) break;
      } catch {}
      await sleep(250);
    }
    const findings = [];
    const note = (id, value) => {
      findings.push({ id, ...value });
      fs.writeFileSync(path.join(qa, "behavior-findings.json"), JSON.stringify(findings, null, 2));
    };
    const input = async (selector, value) => {
      await evaluate("document.querySelector(" + JSON.stringify(selector) + ").focus()");
      await page.send("Input.insertText", { text: value });
      await sleep(150);
    };
    await viewport(1440, 900);
    await navigate("/departments");
    await click("Thêm phòng khám mới");
    await input(".ant-modal #name", "Bản nháp chưa lưu");
    await click("Hủy");
    await sleep(350);
    note("dirty-close", {
      closedWithoutPrompt: !(await evaluate('!!document.querySelector(".ant-modal")')),
    });
    await click("Thêm phòng khám mới");
    note("department-create-reset", {
      name: await evaluate('document.querySelector(".ant-modal #name").value'),
    });
    await input(".ant-modal #code", "P.QA");
    await input(".ant-modal #name", "Phòng kiểm thử hành vi");
    await evaluate('document.querySelector(".ant-modal #roomType").focus()');
    for (const key of ["ArrowDown", "Enter"]) {
      await page.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key,
        code: key,
        windowsVirtualKeyCode: key === "Enter" ? 13 : 40,
      });
      await page.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key });
    }
    await sleep(250);
    writeDelay = 2000;
    const before = writes.length;
    await evaluate(
      '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent==="Lưu cấu hình").click()'
    );
    await sleep(250);
    const savingUI = await evaluate(
      '(()=>{const buttons=[...document.querySelectorAll(".ant-modal button")];const save=buttons.find(e=>e.textContent==="Lưu cấu hình"),cancel=buttons.find(e=>e.textContent==="Hủy");return {saveDisabled:save.disabled,saveLoading:save.className.includes("loading"),cancelDisabled:cancel.disabled}})()'
    );
    await evaluate(
      '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent==="Lưu cấu hình").click()'
    );
    await sleep(250);
    note("duplicate-submit", { writesInFlight: writes.length - before, ...savingUI });
    await click("Hủy");
    await click("Thêm phòng khám mới");
    await input(".ant-modal #name", "Phiếu khác đang nhập");
    await sleep(2300);
    note("late-save", {
      newDraftStillOpen: await evaluate('!!document.querySelector(".ant-modal #name")'),
    });
    writeDelay = 0;
    await shot("late-save-desktop");
    await evaluate('document.querySelector(".ant-pagination-item-2").click()');
    await sleep(250);
    const managedFirst = await evaluate(
      'document.querySelector("tr[data-row-key]").dataset.rowKey'
    );
    await evaluate(
      '[...document.querySelectorAll(".ant-tabs-tab")].find(e=>e.textContent==="Đã lưu trữ").click()'
    );
    await sleep(550);
    note("department-tab-pagination", {
      managedFirst,
      archiveFirst: await evaluate('document.querySelector("tr[data-row-key]").dataset.rowKey'),
      page: await evaluate('document.querySelector(".ant-pagination-item-active").textContent'),
    });
    await navigate("/users");
    await click("Tạo tài khoản nhân viên");
    await input(".ant-modal #name", "Nháp nhân viên");
    await click("Hủy");
    await sleep(350);
    await click("Tạo tài khoản nhân viên");
    note("user-create-reset", {
      name: await evaluate('document.querySelector(".ant-modal #name").value'),
    });
    await click("Hủy");
    await wait('!!document.querySelector(".ant-pagination-item-2")');
    await evaluate('document.querySelector(".ant-pagination-item-2").click()');
    await sleep(600);
    note("users-page2", { request: requests.filter((p) => p.startsWith("/admin/users")).at(-1) });
    await input('input[aria-label="Từ khóa tìm kiếm"]', "QA User 2");
    await click("Tìm");
    await sleep(500);
    note("search-resets-page", {
      request: requests.filter((p) => p.startsWith("/admin/users")).at(-1),
    });
    mode = "loading";
    await click("Làm mới");
    note("refresh-progress", {
      spinner: await evaluate('!!document.querySelector(".ant-spin-spinning,.ant-skeleton")'),
      rowCount: await evaluate('document.querySelectorAll("tr[data-row-key]").length'),
    });
    await sleep(1800);
    mode = "error";
    await click("Làm mới");
    note("refresh-error", {
      alert: await evaluate('!!document.querySelector(".ant-alert-error")'),
      rowCount: await evaluate('document.querySelectorAll("tr[data-row-key]").length'),
    });
    mode = "normal";
    await click("Thử lại");
    await sleep(500);
    note("retry", {
      errorStillVisible: await evaluate('!!document.querySelector(".ant-alert-error")'),
    });
    await evaluate(
      '[...document.querySelectorAll("a")].find(e=>e.getAttribute("href")==="/dashboard/admin/departments").click()'
    );
    await wait('document.querySelector("h1")?.textContent.includes("Khoa")');
    await evaluate("history.back()");
    await wait(
      'document.querySelector("h1")?.textContent.includes("Tài khoản") || document.querySelector("h1")?.textContent.includes("tài khoản")'
    );
    await sleep(500);
    note("back-context", {
      searchValue: await evaluate(
        '[...document.querySelectorAll("input")].find(e=>e.getAttribute("aria-label")==="Từ khóa tìm kiếm").value'
      ),
      request: requests.filter((p) => p.startsWith("/admin/users")).at(-1),
    });
    await navigate("/schedules");
    await click("Sau");
    const range = await evaluate('document.querySelector("[class*=ganttRange]").textContent');
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent==="Ca quầy").click()'
    );
    await sleep(250);
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent==="Lịch bác sĩ").click()'
    );
    await sleep(250);
    note("schedule-tab-context", {
      before: range,
      after: await evaluate('document.querySelector("[class*=ganttRange]").textContent'),
    });
    await navigate("/settings");
    await evaluate(
      '[...document.querySelectorAll(".ant-tabs-tab")].find(e=>e.textContent.includes("Triage Rules")).click()'
    );
    await sleep(200);
    await click("+ Thêm Quy Tắc Sàng Lọc");
    await input(".ant-modal #symptomName", "Nháp triệu chứng");
    await click("Hủy");
    await sleep(350);
    note("settings-dirty-close", {
      closedWithoutPrompt: !(await evaluate('!!document.querySelector(".ant-modal")')),
    });
    await navigate("/audit-logs");
    await input('input[aria-label="Từ khóa tìm kiếm"]', "Department");
    await click("Tìm");
    await sleep(350);
    note("audit-search", {
      request: requests.filter((p) => p.startsWith("/admin/audit-logs")).at(-1),
    });
    await navigate("/analytics");
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent==="Tùy chọn").click()'
    );
    await sleep(250);
    const clear = await evaluate('!!document.querySelector(".ant-picker-clear")');
    if (clear) {
      await evaluate('document.querySelector(".ant-picker-clear").click()');
      await sleep(500);
    }
    note("analytics-empty-range", {
      clearAvailable: clear,
      request: requests.filter((p) => p.startsWith("/admin/reports/summary")).at(-1),
    });
    await viewport(390, 844);
    await navigate("/departments");
    await click("Thêm phòng khám mới");
    await input(".ant-modal #name", "Nháp mobile");
    await click("Hủy");
    await sleep(300);
    note("dirty-close-mobile", {
      closedWithoutPrompt: !(await evaluate('!!document.querySelector(".ant-modal")')),
    });
    fs.writeFileSync(path.join(qa, "behavior-findings.json"), JSON.stringify(findings, null, 2));
    console.log(JSON.stringify({ findings, qa }));
    const _routes = ["/departments", "/users", "/schedules"];
    const unexpected = browserMessages.filter(
      (e) =>
        e.type === "exception" ||
        /\[antd.*deprecated|maskClosable|Hydration failed|Minified React error/.test(e.message)
    );
    if (unexpected.length)
      throw Error("Unexpected browser warnings: " + JSON.stringify(unexpected));
    fs.writeFileSync(
      path.join(qa, "browser-console.json"),
      JSON.stringify(browserMessages, null, 2)
    );
    console.log(
      JSON.stringify({
        auditCompleted: true,
        qa,
        pages: 6,
        viewports: [1440, 390],
        modes: ["scoped behavior probes"],
        mockWrites: writes.length,
        requests: requests.length,
      })
    );
  } finally {
    page?.close();
    browser?.close();
    chrome.kill();
    web.kill();
    api.closeAllConnections();
    api.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
