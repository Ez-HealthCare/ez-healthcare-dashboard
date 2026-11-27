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
  const id = "11111111-1111-4111-8111-111111111111";
  const person = {
    id: "22222222-2222-4222-8222-222222222222",
    role: "PATIENT",
    profileComplete: true,
    name: "Patient QA",
    email: "qa@example.test",
  };
  const visit = {
    visitId: id,
    status: "HALL_WAITING",
    ticketStatus: "ACTIVE",
    hallTicketNumber: "A-001",
    businessDate: "2026-11-24",
    intakeCompleted: false,
  };
  const requests = [];
  let declaration = null,
    editable = true;
  const writes = [];
  const api = createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) {
      raw += c;
    }
    const p = new URL(req.url, "http://fixture").pathname;
    requests.push(p);
    res.setHeader("Content-Type", "application/json");
    let body = {};
    if (p === "/api/auth/me") body = person;
    else if (p === "/api/visits/me/current") body = visit;
    else if (p === `/api/visits/${id}`)
      body = { ...visit, patient: person, createdAt: new Date().toISOString(), steps: [] };
    else if (p === `/api/visits/${id}/symptoms`) {
      if (req.method === "PUT") {
        const input = JSON.parse(raw);
        writes.push(input);
        declaration = { ...input, revision: input.revision + 1, savedAt:new Date().toISOString() };
      }
      body = { patientEditable: editable, patientDeclaration: declaration, nurseDeclaration: null };
    } else if (p === "/api/visits/symptom-options") body = [{ code: "HEADACHE", name: "Đau đầu" }];
    else if (p.includes("notifications")) body = p.includes("count") ? { unread: 0, total: 0 } : [];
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
    await page.send("Page.navigate", { url: "http://127.0.0.1:14572/dashboard/patient" });
    const samples = [];
    for (let i = 0; i < 5; i++) {
      await sleep(3000);
      samples.push(
        await evaluate(
          `({overview:document.querySelectorAll('[aria-label="Lượt khám hiện tại"]').length,journey:document.querySelectorAll('#patient-journey').length,declaration:document.querySelectorAll('[data-visit-declaration]').length,form:!!document.querySelector('textarea#chiefComplaint'),height:document.body.scrollHeight,text:document.body.innerText.slice(-300)})`
        )
      );
    }
    console.log(
      JSON.stringify({
        samples,
        pollRequests: requests.filter((p) => p.endsWith("/current")).length,
      })
    );
    fs.writeFileSync(
      qa + "/patient.png",
      Buffer.from(
        (await page.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }))
          .data,
        "base64"
      )
    );
    if (samples.some((s) => s.overview !== 1 || s.journey !== 1 || s.declaration !== 1 || !s.form))
      throw Error("Dashboard duplicates or symptom form missing");
    const wait = async (expression) => {
      for (let i = 0; i < 100; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw Error("UI assertion timed out: " + expression);
    };
    await evaluate('document.querySelector("textarea#chiefComplaint").focus()');
    await page.send("Input.insertText", { text: "Tái khám định kỳ" });
    await evaluate(
      '[...document.querySelectorAll("label")].find(e=>e.textContent.includes("Hiện không có triệu chứng")).click()'
    );
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Lưu nháp").click()'
    );
    await wait('document.body.innerText.includes("Đã lưu nháp theo lượt khám")');
    if (!(await evaluate('[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Lưu nháp").disabled'))) throw Error("DRAFT_SAVE_NOT_DISABLED_AFTER_SUCCESS");
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Hoàn tất khai triệu chứng").click()'
    );
    await wait('document.body.innerText.includes("Đã hoàn tất bản tự khai")');
    if (
      writes.length !== 2 ||
      writes[0].completed ||
      !writes[1].completed ||
      writes[1].revision !== 1 ||
      !writes[1].noCurrentSymptoms
    )
      throw Error("Symptom payload/revision mismatch");
    if (!(await evaluate('[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Hoàn tất khai triệu chứng").disabled'))) throw Error("COMPLETE_NOT_DISABLED_AFTER_SUCCESS");
    await page.send("Page.reload");
    await wait('document.body.innerText.includes("Bản tự khai đã hoàn tất")');
    if (!(await evaluate('[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Hoàn tất khai triệu chứng").disabled'))) throw Error("Reload lost saved state");
    await evaluate('document.querySelector("textarea#chiefComplaint").focus()');
    await page.send("Input.insertText",{text:" bổ sung"});
    await wait('![...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Lưu nháp").disabled');
    if(writes.length!==2)throw Error("Editing caused unintended write");
    await evaluate('document.querySelector("[data-visit-declaration]").scrollIntoView({block:"end"})');
    fs.writeFileSync(path.join(qa,"patient-saved-desktop.png"),Buffer.from((await page.send("Page.captureScreenshot",{format:"png"})).data,"base64"));
    editable = false;
    await wait('document.body.innerText.includes("Bản tự khai đã khóa")');
    if (!(await evaluate('document.querySelector("textarea#chiefComplaint").disabled')))
      throw Error("Patient declaration not locked");
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await sleep(300);
    if (!(await evaluate("document.documentElement.scrollWidth<=innerWidth")))
      throw Error("Mobile overflow");
    console.log("QA artifacts: " + qa);
    console.log(
      "PASS: stable dashboard across polling; draft, completion, revision, nurse lock and mobile 390px."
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
