const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { createServer } = require("node:http");
const path = require("node:path"),
  os = require("node:os");
const qa = fs.mkdtempSync(path.join(os.tmpdir(), "patient-polling-"));
const WebSocket = globalThis.WebSocket;
const repo = path.resolve(__dirname, "..");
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
  const person = {
    id: "22222222-2222-4222-8222-222222222222",
    role: "LAB_TECHNICIAN",
    profileComplete: true,
    name: "Lab QA",
    email: "lab@example.test",
  };
  const visitId = "33333333-3333-4333-8333-333333333333";
  const first = "11111111-1111-4111-8111-111111111111",
    second = "44444444-4444-4444-8444-444444444444";
  const base = {
    visitId,
    patientName: "Patient Lab QA",
    hallTicketNumber: "A-001",
    clinicTicketNumber: "CL-102-01",
    roomType: "LABORATORY",
    createdAt: new Date().toISOString(),
  };
  const active = [
    {
      ...base,
      stepId: first,
      sequenceOrder: 1,
      departmentCode: "P.201",
      departmentName: "Xét nghiệm máu",
      status: "WAITING",
      canSubmitResult: true,
    },
    {
      ...base,
      stepId: second,
      sequenceOrder: 2,
      departmentCode: "P.203",
      departmentName: "Xét nghiệm bước sau",
      status: "PENDING",
      prerequisiteStepId: first,
      canSubmitResult: false,
    },
  ];
  const done = [],
    results = {};
  let failures = 1,
    writes = 0;
  const api = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const url = new URL(req.url, "http://fixture"),
      p = url.pathname;
    res.setHeader("Content-Type", "application/json");
    let body = {};
    if (p === "/api/auth/me") body = person;
    else if (p === "/api/departments")
      body = [
        { id: "station", code: "P.201", name: "Xét nghiệm máu", roomType: "LABORATORY" },
        { id: "station2", code: "P.203", name: "Xét nghiệm bước sau", roomType: "LABORATORY" },
      ];
    else if (p === "/api/paraclinical/worklist")
      body = url.searchParams.get("completed") === "true" ? done : active;
    else if (p.startsWith("/api/paraclinical/") && p.endsWith("/result")) {
      const id = p.split("/")[3];
      if (req.method === "POST") {
        writes++;
        if (failures-- > 0) {
          res.statusCode = 503;
          res.end(JSON.stringify({ message: "Fixture unavailable" }));
          return;
        }
        const index = active.findIndex((row) => row.stepId === id),
          row = active[index];
        if (!row?.canSubmitResult) {
          res.statusCode = 409;
          res.end(JSON.stringify({ message: "Complete prerequisite" }));
          return;
        }
        const input = JSON.parse(raw);
        results[id] = {
          ...input,
          resultId: id,
          stepId: id,
          stepStatus: "COMPLETED",
          serviceName: row.departmentName,
          approvedAt: new Date().toISOString(),
          technician: { id: person.id, name: person.name },
        };
        active.splice(index, 1);
        done.push({ ...row, status: "COMPLETED", canSubmitResult: false });
        if (active[0]) active[0].canSubmitResult = true;
        body = {
          resultId: id,
          stepId: id,
          stepStatus: "COMPLETED",
          remainingDiagnosticSteps: active.length,
          autoRecallTriggered: !active.length,
        };
      } else body = results[id];
    } else if (p.includes("notifications")) body = [];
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
    const evaluate = async (expression) =>
      (await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))
        .result.value;
    await page.send("Network.setCookie", {
      name: "ez_access",
      value: "fixture",
      url: "http://127.0.0.1:14572",
      httpOnly: true,
    });
    await sleep(1500);

    const wait = async (expression) => {
      for (let i = 0; i < 140; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw Error("UI wait failed: " + expression);
    };
    const click = async (text) =>
      evaluate(
        '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()===' +
          JSON.stringify(text) +
          ").click()"
      );
    const openRow = async (code) =>
      evaluate(
        '[...document.querySelectorAll("button[aria-pressed]")].find(e=>e.textContent.includes(' +
          JSON.stringify(code) +
          ")).click()"
      );
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await page.send("Page.navigate", { url: "http://127.0.0.1:14572/dashboard/lab" });
    await wait('document.body.innerText.includes("Xét nghiệm bước sau")');
    await openRow("P.203");
    await wait('!!document.querySelector("textarea#findings")');
    if (
      !(await evaluate(
        '[...document.querySelectorAll("button")].find(e=>e.textContent.includes("Kiểm tra & trả kết quả")).disabled'
      ))
    )
      throw Error("Blocked step editable");
    await openRow("P.201");
    await click("Kiểm tra & trả kết quả");
    await wait('document.body.innerText.includes("Nhập ít nhất một chỉ số")');
    await click("Thêm chỉ số");
    await wait('!!document.querySelector("input#measurements_0_name")');
    for (const [field, text] of [
      ["name", "QA_MARKER"],
      ["value", "1"],
      ["unit", "test"],
      ["referenceRange", "Chỉ dữ liệu kiểm thử"],
    ]) {
      await evaluate('document.querySelector("input#measurements_0_' + field + '").focus()');
      await page.send("Input.insertText", { text });
    }
    await evaluate('document.querySelector("textarea#findings").focus()');
    await page.send("Input.insertText", { text: "Kết quả giả QA lần một" });
    await click("Kiểm tra & trả kết quả");
    await wait('!!document.querySelector(".ant-modal")');
    await click("Xác nhận & trả kết quả");
    await wait('document.body.innerText.includes("Chưa kết nối được dịch vụ")');
    if (
      !(await evaluate('document.querySelector("textarea#findings").value.includes("QA lần một")'))
    )
      throw Error("Failed submission lost content");
    await click("Kiểm tra & trả kết quả");
    await click("Xác nhận & trả kết quả");
    await wait('document.body.innerText.includes("Đã xác nhận và trả kết quả")');
    await wait('document.body.innerText.includes("Kết quả giả QA lần một")');
    if (results[first].quantitativeValues?.QA_MARKER?.unit !== "test")
      throw Error("Quantitative unit lost");
    if (done.length !== 1 || writes !== 2) throw Error("Incorrect save count");
    await openRow("P.203");
    await wait('!!document.querySelector("textarea#findings")');
    await evaluate('document.querySelector("textarea#findings").focus()');
    await page.send("Input.insertText", { text: "Kết quả giả QA lần hai" });
    await click("Kiểm tra & trả kết quả");
    await click("Xác nhận & trả kết quả");
    await wait('document.body.innerText.includes("Đã đủ kết quả CLS")');
    await sleep(400);
    fs.writeFileSync(
      qa + "/lab-desktop.png",
      Buffer.from((await page.send("Page.captureScreenshot", { format: "png" })).data, "base64")
    );
    await page.send("Page.navigate", { url: "http://127.0.0.1:14572/dashboard/lab/results" });
    await wait('document.body.innerText.includes("2 chỉ định")');
    await openRow("P.201");
    await wait('document.body.innerText.includes("Kết quả giả QA lần một")');
    if (
      await evaluate(
        '[...document.querySelectorAll("button")].some(e=>e.textContent.includes("Kiểm tra & trả kết quả"))'
      )
    )
      throw Error("Completed result editable");
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await sleep(400);
    if (!(await evaluate("document.documentElement.scrollWidth<=innerWidth")))
      throw Error("Lab mobile overflow");
    fs.writeFileSync(
      qa + "/lab-mobile.png",
      Buffer.from((await page.send("Page.captureScreenshot", { format: "png" })).data, "base64")
    );
    await page.send("Page.reload");
    await wait('document.body.innerText.includes("2 chỉ định")');
    console.log(
      "PASS Lab UI: blocked prerequisite, empty validation, failure retains content, two-step submission/recall, read-only history after reload, desktop and mobile 390px. Screenshots: " +
        qa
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
  console.error(e.message);
  process.exitCode = 1;
});
