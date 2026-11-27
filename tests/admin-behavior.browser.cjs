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
      accountOrigin: "STAFF",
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
  let exportDelay = 0;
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
    if (p === "/admin/users" && url.searchParams.get("search") === "QA User 20") await sleep(1200);
    if (p === "/admin/reports/export") {
      if (exportDelay) await sleep(exportDelay);
      res.setHeader("content-type", "text/csv");
      res.end("name,count\nDemo,1");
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
      await wait(
        '[...document.querySelectorAll("button")].some(e=>e.getClientRects().length && !e.disabled && e.textContent.trim()===' +
          JSON.stringify(text) +
          ")"
      );
      await evaluate(
        '[...document.querySelectorAll("button")].find(e=>e.getClientRects().length && !e.disabled && e.textContent.trim()===' +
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
    const results = [];
    const record = (name) => {
      results.push(name);
      fs.writeFileSync(
        path.join(qa, "behavior-regression.json"),
        JSON.stringify({ results }, null, 2)
      );
    };
    const value = (selector) =>
      evaluate("document.querySelector(" + JSON.stringify(selector) + ").value");
    const input = async (selector, text) => {
      await evaluate("document.querySelector(" + JSON.stringify(selector) + ").focus()");
      await page.send("Input.insertText", { text });
      await sleep(150);
    };
    const tab = async (text) => {
      await evaluate(
        '[...document.querySelectorAll(".ant-tabs-tab")].find(e=>e.textContent===' +
          JSON.stringify(text) +
          ").click()"
      );
      await sleep(350);
    };
    const selectFirst = async (id) => {
      await evaluate("document.querySelector(" + JSON.stringify(".ant-modal #" + id) + ").focus()");
      for (const key of ["ArrowDown", "Enter"]) {
        await page.send("Input.dispatchKeyEvent", {
          type: "keyDown",
          key,
          code: key,
          windowsVirtualKeyCode: key === "Enter" ? 13 : 40,
        });
        await page.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key });
      }
      await sleep(200);
    };
    await viewport(1440, 900);
    await navigate("/departments");
    await click("Thêm phòng khám mới");
    await input(".ant-modal #name", "Nháp cần xác nhận");
    await click("Hủy");
    await wait('document.body.innerText.includes("Bỏ thay đổi chưa lưu?")');
    await click("Tiếp tục chỉnh sửa");
    if ((await value(".ant-modal #name")) !== "Nháp cần xác nhận")
      throw Error("Draft lost on keep editing");
    await click("Hủy");
    await click("Bỏ thay đổi");
    await sleep(450);
    await click("Thêm phòng khám mới");
    if ((await value(".ant-modal #name")) !== "") throw Error("Discard did not reset form");
    record("dirty confirmation keep/discard");
    await input(".ant-modal #code", "P.QA");
    await input(".ant-modal #name", "Phòng QA");
    await selectFirst("roomType");
    writeDelay = 1600;
    const before = writes.length;
    await evaluate(
      '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent==="Lưu cấu hình").click()'
    );
    await sleep(200);
    await evaluate(
      '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent==="Lưu cấu hình").click()'
    );
    await sleep(250);
    if (writes.length - before !== 1) throw Error("Duplicate mutation request");
    const locked = await evaluate(
      '(()=>{const b=[...document.querySelectorAll(".ant-modal button")],save=b.find(e=>e.textContent==="Lưu cấu hình"),cancel=b.find(e=>e.textContent==="Hủy");return save.disabled && save.className.includes("loading") && cancel.disabled && !document.querySelector(".ant-modal-close")})()'
    );
    if (!locked) throw Error("Pending form is not locked");
    await page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" });
    if (!(await evaluate('!!document.querySelector(".ant-modal #name")')))
      throw Error("Escape closed pending form");
    await shot("pending-form-1440");
    await wait('!document.querySelector(".ant-modal #name")');
    writeDelay = 0;
    record("single mutation and pending close lock");
    await click("Thêm phòng khám mới");
    await input(".ant-modal #code", "P.QB");
    await input(".ant-modal #name", "Phiếu sau khi lưu");
    await selectFirst("roomType");
    failWrites = 1;
    writeDelay = 300;
    await click("Lưu cấu hình");
    await wait('document.body.innerText.includes("Lỗi lưu mô phỏng")');
    if ((await value(".ant-modal #name")) !== "Phiếu sau khi lưu")
      throw Error("Mutation error lost input");
    writeDelay = 0;
    await click("Lưu cấu hình");
    await wait('!document.querySelector(".ant-modal #name")');
    record("mutation error preserves draft and retry works");
    await evaluate('document.querySelector(".ant-pagination-item-2").click()');
    await sleep(200);
    await tab("Đã lưu trữ");
    if (
      (await evaluate('document.querySelector(".ant-pagination-item-active").textContent')) !== "1"
    )
      throw Error("Archive inherited page from managed list");
    await tab("Đang quản lý");
    if (
      (await evaluate('document.querySelector(".ant-pagination-item-active").textContent')) !== "2"
    )
      throw Error("Managed tab lost its own page");
    record("independent tab pagination");
    await navigate("/users");
    await click("Tạo tài khoản nhân viên");
    await input(".ant-modal #name", "Nháp nhân viên");
    await click("Hủy");
    await click("Bỏ thay đổi");
    await sleep(400);
    await click("Tạo tài khoản nhân viên");
    if ((await value(".ant-modal #name")) !== "") throw Error("Employee discarded draft persisted");
    await click("Hủy");
    record("employee create reset");
    await click("Đổi vai trò");
    await evaluate('document.querySelector(".ant-modal #role").focus()');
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
    });
    await sleep(300);
    await evaluate(
      '[...document.querySelectorAll(".ant-select-item-option")].find(e=>e.textContent==="Quản trị viên").click()'
    );
    await sleep(200);
    if (
      !(await evaluate(
        'document.body.innerText.includes("Cấp quyền quản trị hệ thống") && !!document.querySelector(".ant-modal #confirmAdminGrant")'
      ))
    )
      throw Error("Admin grant confirmation disappeared");
    const roleBefore = writes.length;
    await click("Xác nhận cấp quyền Admin");
    await sleep(200);
    if (writes.length !== roleBefore) throw Error("Incomplete role grant sent request");
    await click("Hủy");
    await click("Bỏ thay đổi");
    await sleep(350);
    record("role grant retains reason/handover/admin confirmation validation");

    await input('input[aria-label="Từ khóa tìm kiếm"]', "QA User 2");
    await click("Tìm");
    await sleep(400);
    if (
      !requests
        .filter((p) => p.startsWith("/admin/users"))
        .at(-1)
        .includes("page=1")
    )
      throw Error("Search did not reset page");
    mode = "loading";
    const readBefore = requests.filter((p) => p.startsWith("/admin/users")).length;
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent==="Làm mới").click()'
    );
    await sleep(200);
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent==="Làm mới").click()'
    );
    await sleep(200);
    if (!(await evaluate('!!document.querySelector(".ant-spin-spinning")')))
      throw Error("No refresh progress");
    if (requests.filter((p) => p.startsWith("/admin/users")).length - readBefore !== 1)
      throw Error("Refresh requests overlap");
    await sleep(1900);
    mode = "error";
    await click("Làm mới");
    if (
      !(await evaluate(
        'document.querySelectorAll("tr[data-row-key]").length>0 && !!document.querySelector(".ant-alert-error")'
      ))
    )
      throw Error("Refresh error lost old data or alert");
    mode = "normal";
    await click("Thử lại");
    await wait('!document.querySelector(".ant-alert-error")');
    record("refresh progress/dedup/stale data/retry");
    await evaluate(
      '[...document.querySelectorAll("a")].find(e=>e.getAttribute("href")==="/dashboard/admin/departments").click()'
    );
    await wait('document.querySelector("h1")?.textContent.includes("Khoa")');
    await evaluate("history.back()");
    await wait('!!document.querySelector("input[aria-label]")');
    await sleep(600);
    if ((await value('input[aria-label="Từ khóa tìm kiếm"]')) !== "QA User 2")
      throw Error("Back lost search context");
    record("back restores search");
    await navigate("/schedules");
    await click("Sau");
    const week = await evaluate('document.querySelector("[class*=ganttRange]").textContent');
    for (const text of ["Ca quầy", "Lịch bác sĩ"]) {
      await evaluate(
        '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent===' +
          JSON.stringify(text) +
          ").click()"
      );
      await sleep(250);
    }
    if ((await evaluate('document.querySelector("[class*=ganttRange]").textContent')) !== week)
      throw Error("Switching schedule tabs lost week");
    record("schedule tabs preserve week");
    await navigate("/analytics");
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent==="Tùy chọn").click()'
    );
    await sleep(200);
    const summaryBefore = requests.filter((p) => p.startsWith("/admin/reports/summary")).length;
    await evaluate('document.querySelector(".ant-picker-clear").click()');
    await sleep(500);
    if (requests.filter((p) => p.startsWith("/admin/reports/summary")).length !== summaryBefore)
      throw Error("Cleared range sent an unbounded report request");
    if (
      !(await evaluate(
        'document.body.innerText.includes("Chọn đầy đủ ngày bắt đầu") && [...document.querySelectorAll("button")].find(e=>e.textContent.includes("Xuất báo cáo")).disabled'
      ))
    )
      throw Error("Missing incomplete date guard");
    record("incomplete report range keeps applied range");
    await evaluate(
      '[...document.querySelectorAll(".ant-radio-button-wrapper")].find(e=>e.textContent==="7 ngày qua").click()'
    );
    await sleep(350);
    exportDelay = 1200;
    const exportsBefore = requests.filter((p) => p.startsWith("/admin/reports/export")).length;
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent.includes("Xuất báo cáo")).click()'
    );
    await sleep(150);
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent.includes("Xuất báo cáo")).click()'
    );
    await sleep(150);
    if (requests.filter((p) => p.startsWith("/admin/reports/export")).length - exportsBefore !== 1)
      throw Error("Export was duplicated");
    await sleep(1200);
    exportDelay = 0;
    record("export single-flight");

    await viewport(390, 844);
    await navigate("/settings");
    await tab("Quy Tắc Sàng Lọc Lâm Sàng (Triage Rules)");
    await click("+ Thêm Quy Tắc Sàng Lọc");
    await input(".ant-modal #symptomName", "Nháp mobile");
    await click("Hủy");
    await wait('document.body.innerText.includes("Bỏ thay đổi chưa lưu?")');
    await shot("dirty-confirm-390");
    await click("Tiếp tục chỉnh sửa");
    if ((await value(".ant-modal #symptomName")) !== "Nháp mobile")
      throw Error("Mobile confirmation lost draft");
    await click("Hủy");
    await click("Bỏ thay đổi");
    await sleep(400);
    record("mobile dirty confirmation");
    fs.writeFileSync(
      path.join(qa, "behavior-regression.json"),
      JSON.stringify({ results, requests: requests.length, writes: writes.length }, null, 2)
    );
    console.log(JSON.stringify({ ok: true, results, qa }));
    const routes = ["/users", "/departments", "/schedules", "/settings", "/analytics"];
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
