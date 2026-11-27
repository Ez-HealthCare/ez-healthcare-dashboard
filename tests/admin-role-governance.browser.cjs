const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { createServer } = require("node:http");
const path = require("node:path"),
  os = require("node:os");
const qa = fs.mkdtempSync(path.join(os.tmpdir(), "admin-ui-"));
const WebSocket = globalThis.WebSocket;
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
  users[0].role = "NURSE";
  users[0].accountOrigin = "STAFF";
  users.push({
    ...users[0],
    id: "patient-fixture",
    name: "Patient không được đổi quyền",
    role: "PATIENT",
    accountOrigin: "PATIENT",
  });
  users.push({
    ...users[0],
    id: "unknown-fixture",
    name: "Nhân viên cần đối soát",
    role: "NURSE",
    accountOrigin: "UNVERIFIED",
  });
  users.push({
    ...users[0],
    id: person.id,
    name: "Admin hiện tại",
    role: "ADMIN",
    accountOrigin: "STAFF",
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
      if (raw && JSON.parse(raw).role) await sleep(1200);
      if (failWrites-- > 0) {
        res.statusCode = 409;
        res.end(
          JSON.stringify({ message: "Cần bàn giao trước: 1 lịch bác sĩ hôm nay/tương lai." })
        );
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
    const _bounded = async (label) => {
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
    const _routes = ["", "/users", "/departments", "/schedules", "/analytics", "/audit-logs"];

    await viewport(1440, 900);
    await navigate("/users");
    const rowClick = async (id, text) => {
      await evaluate(
        '(()=>{const row=[...document.querySelectorAll("tr")].find(e=>e.dataset.rowKey===' +
          JSON.stringify(id) +
          ');[...row.querySelectorAll("button")].find(e=>e.textContent.trim()===' +
          JSON.stringify(text) +
          ").click()})()"
      );
      await sleep(450);
    };
    for (const id of ["patient-fixture", "unknown-fixture", person.id]) {
      const disabled = await evaluate(
        '(()=>{const row=[...document.querySelectorAll("tr")].find(e=>e.dataset.rowKey===' +
          JSON.stringify(id) +
          ');return [...row.querySelectorAll("button")].find(e=>e.textContent.trim()==="Đổi vai trò").disabled})()'
      );
      if (!disabled) throw Error("Role action not blocked for " + id);
    }
    await rowClick("patient-fixture", "Sửa");
    await modal("patient-fixed-role");
    if (!(await evaluate('document.querySelector(".ant-modal #role").disabled')))
      throw Error("Patient role editable");
    if (
      !(await evaluate(
        'document.querySelector(".ant-modal").innerText.includes("Patient cố định")'
      ))
    )
      throw Error("Missing Patient explanation");
    await click("Hủy");
    await rowClick("user-fixture", "Sửa");
    await click("Lưu thay đổi");
    await wait('!document.querySelector(".ant-modal")');
    if ("role" in writes.at(-1).body) throw Error("Normal profile edit sends role");
    const open = async () => {
      await rowClick("user-fixture", "Đổi vai trò");
      await wait('!!document.querySelector(".ant-modal #role")');
    };
    const choose = async (label) => {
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
        windowsVirtualKeyCode: 40,
      });
      await wait('!!document.querySelector(".ant-select-item-option")');
      await evaluate(
        '[...document.querySelectorAll(".ant-select-item-option")].find(e=>e.textContent===' +
          JSON.stringify(label) +
          ").click()"
      );
      await sleep(300);
    };
    await open();
    await choose("Bác sĩ");
    await evaluate('document.querySelector("textarea#roleChangeReason").focus()');
    await page.send("Input.insertText", { text: "Bàn giao ca và thay đổi phân công" });
    await evaluate('document.querySelector("#handoverConfirmed").click()');
    failWrites = 1;
    await click("Xác nhận đổi vai trò");
    await page.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: 8,
      y: 100,
      button: "left",
      clickCount: 1,
    });
    await page.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: 8,
      y: 100,
      button: "left",
      clickCount: 1,
    });
    if (!(await evaluate('!!document.querySelector(".ant-modal")')))
      throw Error("Saving modal closed on mask click");
    await wait('document.querySelector(".ant-modal")?.innerText.includes("Cần bàn giao trước")');
    if (
      (await evaluate('document.querySelector("textarea#roleChangeReason").value')) !==
      "Bàn giao ca và thay đổi phân công"
    )
      throw Error("Draft lost after work blocker");
    await shot("role-change-work-blocker");
    await click("Hủy");
    const beforeGrant = writes.length;
    await open();
    await choose("Quản trị viên");
    await click("Xác nhận cấp quyền Admin");
    await wait('document.querySelectorAll(".ant-modal .ant-form-item-explain-error").length>=2');
    if (writes.length !== beforeGrant) throw Error("Unconfirmed grant sent");
    await evaluate('document.querySelector("textarea#roleChangeReason").focus()');
    await page.send("Input.insertText", { text: "Phân công làm quản trị viên hệ thống" });
    await evaluate('document.querySelector("#handoverConfirmed").click()');
    await evaluate('document.querySelector("#confirmAdminGrant").click()');
    await viewport(390, 600);
    await modal("admin-grant-mobile");
    const footer = await evaluate(
      '(()=>{const r=document.querySelector(".ant-modal [class*=formActions]").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()'
    );
    if (!footer) throw Error("Grant footer outside viewport");
    await viewport(1440, 900);
    await modal("admin-grant-desktop");
    await click("Xác nhận cấp quyền Admin");
    await wait('!document.querySelector(".ant-modal")');
    const payload = writes.at(-1).body;
    if (
      payload.role !== "ADMIN" ||
      payload.expectedRole !== "NURSE" ||
      !payload.handoverConfirmed ||
      !payload.confirmAdminGrant ||
      !payload.roleChangeReason.trim()
    )
      throw Error("Invalid grant contract " + JSON.stringify(payload));
    await wait('document.body.innerText.includes("Đã thay đổi vai trò")');
    console.log(
      JSON.stringify({
        ok: true,
        qa,
        patientLocked: true,
        unknownOriginLocked: true,
        selfChangeLocked: true,
        profileDoesNotChangeRole: true,
        workErrorPreservesDraft: true,
        adminGrantRequiresConfirmation: true,
        mobileDialogFits: true,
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
