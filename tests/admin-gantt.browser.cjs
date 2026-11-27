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
  const fixtureWeek = new Date(today + "T00:00:00Z");
  fixtureWeek.setUTCDate(fixtureWeek.getUTCDate() - ((fixtureWeek.getUTCDay() + 6) % 7));
  const fixtureDay = (offset) => {
    const d = new Date(fixtureWeek);
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const template = { ...schedules[0] };
  schedules.splice(0);
  for (let i = 0; i < 7; i++)
    schedules.push({
      ...template,
      id: "11111111-1111-4111-8111-" + String(i).padStart(12, "0"),
      shiftDate: fixtureDay(i),
      shiftType: i % 2 ? "AFTERNOON" : "MORNING",
      departmentId: departments[i % 2].id,
      department: departments[i % 2],
      doctor: {
        name: "Bác sĩ lịch tuần " + i + " — tên đầy đủ để kiểm tra thanh phân công",
        email: "doctor" + i + "@example.test",
      },
    });
  schedules.push({
    ...template,
    id: "22222222-2222-4222-8222-222222222222",
    shiftDate: fixtureDay(7),
    doctor: { name: "Bác sĩ tuần sau", email: "next@example.test" },
  });
  schedules.push({
    ...template,
    id: "previous-week",
    shiftDate: fixtureDay(-1),
    doctor: { name: "Bác sĩ tuần trước", email: "previous@example.test" },
  });
  schedules.push({
    ...template,
    id: "legacy-shift",
    shiftDate: fixtureDay(0),
    shiftType: "EVENING",
    doctor: { name: "Ca cũ ngoài khung", email: "legacy@example.test" },
  });
  reception.splice(0, reception.length, {
    id: "reception-week",
    businessDate: fixtureDay(3),
    shiftType: "MORNING",
    deskCode: "01",
    receptionistId: "reception-fixture",
    receptionist: { name: "Lễ tân lịch tuần", email: "reception@example.test" },
    acceptingCalls: true,
  });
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
      if (failWrites-- > 0) {
        res.statusCode = 503;
        res.end(JSON.stringify({ message: "Lỗi lưu mô phỏng" }));
        return;
      }
      if (req.method === "DELETE" && p.startsWith("/admin/schedules/")) {
        const id = p.split("/").at(-1),
          at = schedules.findIndex((x) => x.id === id);
        if (at >= 0) schedules.splice(at, 1);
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
      const items = empty ? [] : users;
      body = { items, total: items.length, page: 1, limit: 10, totalPages: 1 };
    } else if (p === "/admin/departments") body = empty ? [] : departments;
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
    const bounded = async (label) => {
      const d = await evaluate("({w:innerWidth,scroll:document.documentElement.scrollWidth})");
      if (d.scroll > d.w + 1) throw Error(label + " page overflow " + JSON.stringify(d));
    };
    const modal = async (label) => {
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
    const _routes = [
      "",
      "/users",
      "/departments",
      "/schedules",
      "/analytics",
      "/audit-logs",
      "/settings",
    ];

    const chooseStation = async () => {
      await evaluate(
        '[...document.querySelectorAll("[aria-label]")].find(e=>e.getAttribute("aria-label")==="Lọc phòng hoặc quầy").focus()'
      );
      await page.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "ArrowDown",
        code: "ArrowDown",
        windowsVirtualKeyCode: 40,
      });
      await page.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "ArrowDown",
        code: "ArrowDown",
        windowsVirtualKeyCode: 40,
      });
      await wait('!!document.querySelector(".ant-select-item-option")');
      await evaluate(
        '[...document.querySelectorAll(".ant-select-item-option")].find(e=>e.textContent.startsWith("P.102")).click()'
      );
      await sleep(300);
    };
    const barClick = async () => {
      await evaluate('document.querySelector("button[class*=ganttBar]").click()');
      await sleep(400);
    };
    for (const width of [1440, 1024, 768, 390]) {
      await viewport(width, width === 390 ? 844 : 900);
      await navigate("/schedules");
      await wait('!!document.querySelector("[class*=ganttTable]")');
      await bounded("gantt-" + width);
      const dimensions = await evaluate(
        '(()=>{const e=document.querySelector("[class*=ganttViewport]"),r=e.getBoundingClientRect();return {right:r.right,width:innerWidth,scroll:e.scrollWidth,client:e.clientWidth}})()'
      );
      if (
        dimensions.right > dimensions.width ||
        (width < 1280 && dimensions.scroll <= dimensions.client)
      )
        throw Error("Gantt containment failed " + JSON.stringify(dimensions));
      if (
        (await evaluate('document.querySelectorAll("[class*=ganttTable] tbody tr").length')) !== 12
      )
        throw Error("Missing empty station rows");
      await shot("gantt-" + width);
      await barClick();
      await modal("gantt-detail-" + width);
      await click("Đóng");
      await page.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }],
      });
      await evaluate('document.querySelector("[class*=ganttViewport]").scrollLeft=10000');
      const sticky = await evaluate(
        '(()=>{const v=document.querySelector("[class*=ganttViewport]").getBoundingClientRect(),h=document.querySelector("[class*=ganttTable] tbody th").getBoundingClientRect();return Math.abs(v.left-h.left)<3})()'
      );
      if (!sticky) throw Error("Station column not sticky");
      await shot("gantt-scrolled-" + width);
    }
    await viewport(1440, 900);
    await navigate("/schedules");
    await chooseStation();
    if ((await evaluate('document.querySelectorAll("[class*=ganttTable] tbody tr").length')) !== 1)
      throw Error("Station filter failed");
    await click("Sau");
    await wait('document.body.innerText.includes("Bác sĩ tuần sau")');
    await click("Trước");
    await click("Trước");
    await wait('document.body.innerText.includes("Bác sĩ tuần trước")');
    await click("Hôm nay");
    await wait('document.body.innerText.includes("Phân công ngoài hai khung ca")');
    await click("Sau");
    await click("Sau");
    await wait('document.body.innerText.includes("Tuần này chưa có phân công phù hợp")');
    await shot("gantt-empty-week");
    await click("Hôm nay");
    await evaluate(
      '[...document.querySelectorAll("input")].find(e=>e.getAttribute("aria-label")==="Tuần có ngày").focus()'
    );
    await evaluate(
      '[...document.querySelectorAll("input")].find(e=>e.getAttribute("aria-label")==="Tuần có ngày").select()'
    );
    await page.send("Input.insertText", { text: "31/12/2026" });
    await page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await page.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await wait('document.body.innerText.includes("28/12/2026 – 03/01/2027")');
    await shot("gantt-year-boundary");
    await click("Hôm nay");
    await barClick();
    if (await evaluate('!![...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.includes("Hủy phân công"))')) throw Error("Past shift can still be cancelled");
    await click("Đóng");
    await click("Sau");
    await barClick();
    await click("Hủy phân công");
    await wait('!!document.querySelector(".ant-popconfirm")');
    await click("Đồng ý");
    await sleep(700);
    await wait('!document.querySelector(".ant-modal")');
    if (
      !writes.some(
        (w) =>
          w.method === "DELETE" &&
          w.path === "/admin/schedules/22222222-2222-4222-8222-222222222222"
      )
    )
      throw Error("Wrong cancellation endpoint");
    const beforeDenied = writes.length;
    const denied = await fetch(
      "http://127.0.0.1:14572/api/clinical/admin/users/11111111-1111-4111-8111-000000000000",
      {
        method: "DELETE",
        headers: { Cookie: "ez_access=fixture", Origin: "http://127.0.0.1:14572" },
      }
    );
    if (denied.status !== 405)
      throw Error("Unexpected non-schedule DELETE status " + denied.status);
    const crossOrigin = await fetch(
      "http://127.0.0.1:14572/api/clinical/admin/schedules/11111111-1111-4111-8111-000000000000",
      {
        method: "DELETE",
        headers: { Cookie: "ez_access=fixture", Origin: "https://untrusted.example" },
      }
    );
    if (crossOrigin.status !== 403 || writes.length !== beforeDenied)
      throw Error("DELETE origin/path guard bypass");
    await click("Phân ca bác sĩ mới");
    await modal("gantt-create-doctor");
    const beforeInvalid = writes.length;
    await click("Xác nhận phân ca");
    await wait('!!document.querySelector(".ant-form-item-explain-error")');
    if (writes.length !== beforeInvalid) throw Error("Invalid assignment sent");
    await click("Hủy");
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent.includes("Ca quầy")).click()'
    );
    await wait('document.body.innerText.includes("Lễ tân lịch tuần")');
    await shot("gantt-reception");
    await barClick();
    await modal("gantt-reception-detail");
    await click("Đóng");
    await click("Phân ca quầy tiếp đón mới");
    await modal("gantt-create-reception");
    await click("Hủy");
    for (const nextMode of ["loading", "empty", "error"]) {
      mode = nextMode;
      await navigate("/schedules");
      if (nextMode === "loading") {
        await wait('!!document.querySelector(".ant-skeleton")');
        await shot("gantt-loading");
        await sleep(2100);
      } else if (nextMode === "error") {
        await wait('document.body.innerText.includes("Thử lại")');
        if (await evaluate('!!document.querySelector("[class*=ganttTable]")'))
          throw Error("Failed load displayed empty calendar");
        await shot("gantt-error");
      } else {
        await wait('document.body.innerText.includes("Tuần này chưa có phân công phù hợp")');
        await shot("gantt-empty");
      }
    }
    const errors = browserMessages.filter(
      (e) =>
        e.type === "exception" ||
        /Hydration failed|Minified React error|maskClosable/.test(e.message)
    );
    if (errors.length) throw Error(JSON.stringify(errors));
    fs.writeFileSync(path.join(qa, "gantt-console.json"), JSON.stringify(browserMessages, null, 2));
    console.log(
      JSON.stringify({
        ok: true,
        qa,
        viewports: [1440, 1024, 768, 390],
        checks: [
          "week navigation",
          "date/year boundary",
          "station filtering",
          "empty stations",
          "sticky column",
          "details",
          "cancel contract",
          "create validation",
          "reception tab",
          "loading/empty/error",
          "unknown legacy shifts",
        ],
        mockWrites: writes.length,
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
