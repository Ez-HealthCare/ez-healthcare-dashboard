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
    const routes = [
      "",
      "/users",
      "/departments",
      "/schedules",
      "/analytics",
      "/audit-logs",
      "/settings",
    ];
    if (!process.env.ADMIN_QA_STATES_ONLY) {
      for (const width of [1440, 1024, 768, 390]) {
        await viewport(width, width === 390 ? 844 : 900);
        for (const route of routes) {
          await navigate(route);
          await bounded(width + route);
          await shot((route.slice(1) || "overview") + "-" + width);
          if (["/users", "/audit-logs"].includes(route) && width === 1440) {
            const ys = await evaluate(
              '[...document.querySelectorAll("[class*=listFilters] > *")].map(e=>Math.round(e.getBoundingClientRect().top))'
            );
            if (new Set(ys).size !== 1) throw Error("Filters misaligned " + ys);
          }
          if (route === "") {
            const before = requests.filter(
              (r) =>
                r.startsWith("/admin/schedules") ||
                r.startsWith("/admin/reception-shifts") ||
                r.startsWith("/admin/reports/summary") ||
                r.startsWith("/admin/audit-logs")
            ).length;
            await click("Làm mới");
            await sleep(400);
            const after = requests.filter(
              (r) =>
                r.startsWith("/admin/schedules") ||
                r.startsWith("/admin/reception-shifts") ||
                r.startsWith("/admin/reports/summary") ||
                r.startsWith("/admin/audit-logs")
            ).length;
            if (after < before + 4) throw Error("Overview refresh missed operation widgets");
          }
          if (route === "/analytics") {
            await evaluate(
              '[...document.querySelectorAll("h2")].find(e=>e.textContent.includes("Lưu lượng")).scrollIntoView({block:"start"})'
            );
            await sleep(200);
            await shot("analytics-table-" + width);
            await bounded("analytics-table-" + width);
            await evaluate("window.scrollTo(0,0)");
          }
          if (route === "/users") {
            await click("Sửa");
            await modal("user-edit-" + width);
            await click("Hủy");
          }
          if (route === "/departments") {
            await click("Sửa");
            await modal("department-edit-" + width);
            await click("Hủy");
          }
          if (route === "/schedules") {
            await click("Phân ca bác sĩ mới");
            await modal("doctor-shift-" + width);
            await click("Hủy");
            await evaluate(
              '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent.includes("Ca quầy")).click()'
            );
            await sleep(300);
            await click("Phân ca quầy tiếp đón mới");
            await modal("reception-shift-" + width);
            await click("Hủy");
          }
          if (route === "/audit-logs") {
            await click("Xem");
            await modal("audit-detail-" + width);
            await click("Đóng");
          }
        }
        await navigate("/settings");
        await bounded("settings-" + width);
        await shot("settings-" + width);
      }
      await viewport(1366, 768);
      await navigate("/users");
      await click("Sửa");
      await modal("user-short-desktop");
      const saveVisible = await evaluate(
        '(()=>{const b=[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.includes("Lưu thay đổi")),r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()'
      );
      if (!saveVisible) throw Error("Save not visible on short desktop");
      await evaluate('document.querySelector(".ant-modal input#name").focus()');
      await page.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "a",
        code: "KeyA",
        modifiers: 2,
      });
      await page.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "a",
        code: "KeyA",
        modifiers: 2,
      });
      await evaluate('document.querySelector(".ant-modal input#name").select()');
      await page.send("Input.insertText", { text: "Tên cập nhật QA" });
      failWrites = 1;
      await click("Lưu thay đổi");
      await wait(
        'document.body.innerText.includes("Lỗi khi cập nhật thông tin.") || document.body.innerText.includes("Lỗi lưu mô phỏng")'
      );
      if (
        (await evaluate('document.querySelector(".ant-modal input#name").value')) !==
        "Tên cập nhật QA"
      )
        throw Error(
          "Draft after failed save: " +
            (await evaluate('document.querySelector(".ant-modal input#name").value'))
        );
      await click("Lưu thay đổi");
      await wait('!document.querySelector(".ant-modal")');
      if (!writes.some((w) => w.body.name === "Tên cập nhật QA"))
        throw Error("Save payload missing");
      // Search/filter contracts remain unchanged; cancel and Escape never issue writes.
      await navigate("/users");
      const beforeCancel = writes.length;
      await click("Tạo tài khoản nhân viên");
      await modal("user-create-desktop");
      await click("Xác nhận tạo");
      await wait('!!document.querySelector(".ant-form-item-explain-error")');
      if (writes.length !== beforeCancel) throw Error("Invalid form wrote to API");
      await page.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      await page.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      await wait('!document.querySelector(".ant-modal")');
      await evaluate('document.querySelector("input[placeholder*=email]").focus()');
      await page.send("Input.insertText", { text: "Minh An" });
      await click("Tìm");
      await wait(
        'document.querySelector(".ant-table-tbody")?.innerText.includes("Tên cập nhật QA")'
      );
      await evaluate(
        '[...document.querySelectorAll("[aria-label]")].find(e=>e.getAttribute("aria-label")==="Lọc theo vai trò").focus()'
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
        '[...document.querySelectorAll(".ant-select-item-option")].find(e=>e.textContent==="Bác sĩ").click()'
      );
      await sleep(350);
      if (!requests.some((r) => /search=Minh(?:\+|%20)An/.test(r) && r.includes("role=DOCTOR")))
        throw Error("Search/role filter query missing");
      await navigate("/audit-logs");
      await evaluate('document.querySelector("input[placeholder*=hành]").focus()');
      await page.send("Input.insertText", { text: "Department" });
      await click("Tìm");
      await sleep(300);
      if (!requests.some((r) => r.includes("/admin/audit-logs") && r.includes("search=Department")))
        throw Error("Audit search query missing");
      await navigate("/analytics");
      await evaluate(
        '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent.includes("7 ngày qua")).click()'
      );
      await sleep(350);
      if (!requests.some((r) => r.includes("/reports/summary") && r.includes("startDate=")))
        throw Error("Report date filter missing");
      await viewport(390, 600);
      await navigate("/users");
      await click("Tạo tài khoản nhân viên");
      await modal("user-create-short-mobile");
      const footerInView = await evaluate(
        '(()=>{const f=document.querySelector("[class*=formActions]"),r=f.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0})()'
      );
      if (!footerInView) throw Error("Mobile footer not visible");
      await click("Hủy");
      await viewport(768, 1024);
      for (const route of routes) {
        await navigate(route);
        await bounded("tablet" + route);
        await shot((route.slice(1) || "overview") + "-768");
      }
    }
    await viewport(390, 844);
    for (const stateWidth of [1440, 390]) {
      await viewport(stateWidth, stateWidth === 390 ? 844 : 900);
      for (const nextMode of ["loading", "empty", "error"]) {
        mode = nextMode;
        for (const route of routes) {
          await navigate(route);
          await bounded(nextMode + route);
          if (nextMode === "loading") {
            if (!(await evaluate('!!document.querySelector(".ant-spin-spinning, .ant-skeleton")')))
              throw Error("Missing loading " + route);
            await sleep(2100);
          } else if (nextMode === "error") {
            if (!(await evaluate('document.body.innerText.includes("Thử lại")')))
              throw Error("Missing retry " + route);
          }
          await shot((route.slice(1) || "overview") + "-" + nextMode + "-" + stateWidth);
        }
      }
    }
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
        ok: true,
        qa,
        pages: routes.length,
        viewports: [1440, 1024, 768, 390, 1366],
        modes: ["normal", "long names", "loading", "empty", "error"],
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
