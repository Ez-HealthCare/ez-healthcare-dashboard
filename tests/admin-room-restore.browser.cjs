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
  departments[0].id = "44444444-4444-4444-8444-000000000000";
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
    dept.id = "44444444-4444-4444-8444-" + String(i).padStart(12, "0");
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
  const mode = "normal",
    failWrites = 0;
  const requests = [],
    writes = [];
  const archivedRooms = [];
  let restoreFailNext = true;
  let closureMode = "blocked";
  const checks = (id) => ({
    departmentId: id,
    code: departments[0].code,
    canPause: closureMode === "eligible" || closureMode === "race",
    blockers:
      closureMode === "blocked" ? ["Còn phân công tương lai."] : ["Ca hiện tại chưa kết thúc."],
    schedules:
      closureMode === "blocked" ? [{ id: "schedule-1", date: "2027-05-03", type: "MORNING" }] : [],
    work: { visits: 0, steps: 0, tickets: 0 },
  });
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
    if (p.endsWith("/closure-check")) {
      if (closureMode === "loading") await sleep(900);
      if (closureMode === "error") {
        res.statusCode = 503;
        res.end(JSON.stringify({ message: "Không tải được kiểm tra phòng" }));
        return;
      }
      res.end(JSON.stringify(checks(p.split("/")[3])));
      return;
    }
    if (req.method === "POST" && p.endsWith("/restore")) {
      writes.push({ method: req.method, path: p });
      if (restoreFailNext) {
        restoreFailNext = false;
        res.statusCode = 409;
        res.end(JSON.stringify({ message: "Chưa khôi phục được. Vui lòng thử lại." }));
        return;
      }
      const i = archivedRooms.findIndex((d) => d.id === p.split("/")[3]);
      const room = archivedRooms.splice(i, 1)[0];
      room.archivedAt = null;
      room.isActive = false;
      departments.push(room);
      departments.sort((a, b) => a.code.localeCompare(b.code));
      res.end(JSON.stringify(room));
      return;
    }
    if (req.method === "PUT" && p.startsWith("/admin/departments/")) {
      writes.push({ method: req.method, path: p, body: JSON.parse(raw) });
      if (closureMode === "race") {
        closureMode = "blocked";
        res.statusCode = 409;
        res.end(JSON.stringify({ message: "Vừa phát sinh phân công mới. Không thể tạm dừng." }));
        return;
      }
      const d = departments.find((d) => d.id === p.split("/").pop());
      Object.assign(d, JSON.parse(raw));
      res.end(JSON.stringify(d));
      return;
    }
    if (req.method === "DELETE" && p.startsWith("/admin/departments/")) {
      writes.push({ method: req.method, path: p });
      const i = departments.findIndex((d) => d.id === p.split("/").pop());
      const saved = departments.splice(i, 1)[0];
      saved.isActive = false;
      saved.archivedAt = "2026-11-26T10:01:00Z";
      archivedRooms.push(saved);
      res.end(JSON.stringify({ message: "Đã lưu trữ" }));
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
    } else if (p === "/admin/departments")
      body = empty ? [] : url.searchParams.get("archived") === "true" ? archivedRooms : departments;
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
    else if (p.includes("triage-rules"))
      body = empty
        ? []
        : [
            {
              id: "rule-1",
              symptomCode: "SYM_CHEST_PAIN_STAT",
              symptomName: "Acute Crushing Chest Pain, Suspected Myocardial Infarction",
              targetDepartment: departments[0],
              isRedFlag: true,
              priorityWeight: 10,
            },
            {
              id: "rule-2",
              symptomCode: "SYM_ABDOMINAL_PAIN",
              symptomName: "Persistent Epigastric Pain",
              targetDepartment: departments[1],
              isRedFlag: false,
              priorityWeight: 2,
            },
          ];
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
    for (const width of [1440, 390]) {
      await viewport(width, width === 390 ? 844 : 900);
      await navigate("/departments");
      const roomId = departments.find((room) => room.isActive).id;
      const action = async (label) => {
        const selector = 'tr[data-row-key="' + roomId + '"] button';
        await wait(
          "!![...document.querySelectorAll(" +
            JSON.stringify(selector) +
            ")].find(e=>e.textContent===" +
            JSON.stringify(label) +
            ")"
        );
        await evaluate(
          "(()=>{const e=[...document.querySelectorAll(" +
            JSON.stringify(selector) +
            ")].find(e=>e.textContent===" +
            JSON.stringify(label) +
            ');e.scrollIntoView({block:"center",inline:"nearest"});e.click()})()'
        );
        await sleep(300);
      };
      closureMode = "blocked";
      await action("Tạm dừng");
      await modal("pause-blocked-" + width);
      if (
        !(await evaluate(
          '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent==="Xác nhận tạm dừng").disabled'
        ))
      )
        throw Error("Blocked pause enabled");
      const href = await evaluate('document.querySelector(".ant-modal a").getAttribute("href")');
      if (!href.includes("date=2027-05-03") || !href.includes("department="))
        throw Error("Wrong schedule context");
      await click("Quay lại");
      await page.send("Page.navigate", { url: "http://127.0.0.1:14572" + href });
      await wait('!!document.querySelector("[class*=ganttTable]")');
      await sleep(600);
      if (!(await evaluate('document.body.innerText.includes("03/05/2027")')))
        throw Error("Wrong linked week");
      await navigate("/departments");
      closureMode = "error";
      await action("Tạm dừng");
      await wait('document.body.innerText.includes("Chưa kiểm tra được điều kiện")');
      await click("Quay lại");
      closureMode = "loading";
      await action("Tạm dừng");
      if (!(await evaluate('!!document.querySelector(".ant-modal .ant-skeleton")')))
        throw Error("Missing check loading");
      await sleep(1000);
      await click("Quay lại");
      closureMode = "race";
      await action("Tạm dừng");
      await click("Xác nhận tạm dừng");
      await wait('document.body.innerText.includes("Vừa phát sinh phân công mới")');
      await click("Quay lại");
      closureMode = "eligible";
      await action("Tạm dừng");
      await modal("pause-eligible-" + width);
      await click("Xác nhận tạm dừng");
      await sleep(500);
      if (
        !(await evaluate(
          "document.querySelector(" +
            JSON.stringify('tr[data-row-key="' + roomId + '"]') +
            ').innerText.includes("Tạm dừng")'
        ))
      )
        throw Error("Pause did not update row");
      await action("Mở lại");
      await evaluate(
        '[...document.querySelectorAll(".ant-popconfirm button")].find(e=>e.textContent==="Mở lại").click()'
      );
      await sleep(400);
      await action("Tạm dừng");
      await click("Xác nhận tạm dừng");
      await sleep(400);
      await action("Lưu trữ");
      await modal("archive-" + width);
      await click("Xác nhận lưu trữ");
      await sleep(500);
      await wait(
        "!document.querySelector(" + JSON.stringify('tr[data-row-key="' + roomId + '"]') + ")"
      );
      await bounded("rooms-" + width);
      await shot("rooms-final-" + width);
      const tab = async (label) => {
        await evaluate(
          '[...document.querySelectorAll(".ant-tabs-tab")].find(e=>e.textContent===' +
            JSON.stringify(label) +
            ").click()"
        );
        await sleep(450);
      };
      await tab("Đã lưu trữ");
      await wait(
        "!!document.querySelector(" + JSON.stringify('tr[data-row-key="' + roomId + '"]') + ")"
      );
      if (!(await evaluate('document.body.innerText.includes("Thời điểm lưu trữ")')))
        throw Error("Missing archive timestamp column");
      const beforeCancel = writes.length;
      await action("Khôi phục");
      await click("Giữ lưu trữ");
      if (writes.length !== beforeCancel) throw Error("Cancel sent restore request");
      await action("Khôi phục");
      await shot("restore-confirm-" + width);
      await click("Xác nhận khôi phục");
      if (width === 1440) {
        await wait('document.body.innerText.includes("Chưa khôi phục được")');
        if (
          !(await evaluate(
            "!!document.querySelector(" + JSON.stringify('tr[data-row-key="' + roomId + '"]') + ")"
          ))
        )
          throw Error("Failed restore removed room");
        await action("Khôi phục");
        await click("Xác nhận khôi phục");
      }
      await wait(
        "!document.querySelector(" + JSON.stringify('tr[data-row-key="' + roomId + '"]') + ")"
      );
      await shot("archive-empty-" + width);
      await tab("Đang quản lý");
      await wait(
        "!!document.querySelector(" + JSON.stringify('tr[data-row-key="' + roomId + '"]') + ")"
      );
      if (
        !(await evaluate(
          "document.querySelector(" +
            JSON.stringify('tr[data-row-key="' + roomId + '"]') +
            ').innerText.includes("Tạm dừng")'
        ))
      )
        throw Error("Restore unexpectedly active");
      if (
        !writes.some(
          (w) => w.method === "POST" && w.path === "/admin/departments/" + roomId + "/restore"
        )
      )
        throw Error("Missing restore endpoint");
      await shot("restored-paused-" + width);
    }
    const routes = ["/departments", "/schedules"];
    const unexpected = browserMessages.filter(
      (e) =>
        e.type === "exception" ||
        /\[antd.*deprecated|maskClosable|Hydration failed|Minified React error|defaultValue.*controlled|useForm.*not connected/.test(
          e.message
        )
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
        modes: ["blocked", "eligible", "loading", "error", "race", "pause/resume/archive/restore"],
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
