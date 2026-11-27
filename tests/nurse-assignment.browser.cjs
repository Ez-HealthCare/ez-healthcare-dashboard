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
    role: "NURSE",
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
  const vital = {
    bloodPressureSystolic: 120,
    bloodPressureDiastolic: 80,
    heartRate: 75,
    temperature: 37,
    spo2: 98,
    respiratoryRate: 16,
  };
  const ready = {
    ...visit,
    visitId: id,
    status: "TRIAGE_PENDING",
    patient: { ...person, name: "Ready Patient" },
    isPriority: false,
    intakeCompleted: true,
    vital,
    createdAt: new Date().toISOString(),
    triageStartedAt: new Date().toISOString(),
  };
  const legacy = {
    ...ready,
    visitId: "33333333-3333-4333-8333-333333333333",
    patient: { ...person, name: "Legacy Patient" },
    hallTicketNumber: "A-002",
    intakeCompleted: false,
    intakeNeedsCompletion: true,
    triageArrival: "waiting",
    canStartTriage: false,
    triageNeedsArrivalConfirmation: true,
    vital: null,
    triageStartedAt: null,
  };
  let triageStarted = false;
  const requests = [];
  let declaration = null;
  const editable = true;
  const writes = [];
  let assignmentCalls=0, assignmentFailed=true, assigned=false;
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
    else if (p.endsWith("/station-arrival/triage")) {
      legacy.triageNeedsArrivalConfirmation = false;
      legacy.canStartTriage = true;
      legacy.triageArrival = "waiting";
      body = { arrived: true };
    } else if (p.endsWith("/triage/start")) {
      triageStarted = true;
      body = { started: true };
    } else if (p === "/api/visits/triage/history")
      body = {
        items: [
          {
            ...ready,
            businessDate: "2026-11-17",
            historyUnfinished: true,
            historyLabel: "Chưa phân phòng khi kết thúc ngày",
          },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      };
    else if (p === "/api/visits/triage/queue") body = assigned ? [legacy] : [ready, legacy];
    else if (p === "/api/visits/reception/expired") body = [];
    else if (p.endsWith("/assign-clinic") && req.method === "POST") {
      assignmentCalls++; await sleep(700);
      if(assignmentFailed) {res.statusCode=409;body={code:"ROOM_SCHEDULE_MISSING",message:"Phòng chưa có lịch bác sĩ tiếp nhận trong ca này."};}
      else {assigned=true;body={visitId:id,status:"CLINIC_WAITING",clinicTicketNumber:"CL-102-01"};}
    }
    else if (p === "/api/departments")
      body = [{ id: "room", code: "P.102", name: "Phòng khám Nội tổng quát", roomType: "CONSULTATION" }];
    else if (p.endsWith("/recommendation"))
      body = {
        status: "INSUFFICIENT_DATA",
        recommendedDepartment: null,
        evidence: [],
        missingInformation: [],
        candidates: [],
      };
    else if (p.endsWith("/symptoms"))
      body = {
        patientEditable: false,
        nurseEditable: false,
        triageStartedAt: triageStarted ? new Date().toISOString() : null,
        patientDeclaration: null,
        nurseDeclaration: null,
      };
    else if (p === "/api/visits/me/current") body = visit;
    else if (p === `/api/visits/${id}`)
      body = { ...visit, patient: person, createdAt: new Date().toISOString(), steps: [] };
    else if (p === `/api/visits/${id}/symptoms`) {
      if (req.method === "PUT") {
        const input = JSON.parse(raw);
        writes.push(input);
        declaration = { ...input, revision: input.revision + 1 };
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
    if(process.env.QA_MOBILE) await page.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await page.send("Page.navigate", { url: "http://127.0.0.1:14572/dashboard/nurse" });

    const wait = async (expression) => {
      for (let i = 0; i < 120; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw Error("UI wait failed: " + expression);
    };
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: process.env.QA_MOBILE ? 390 : 1440,
      height: process.env.QA_MOBILE ? 844 : 1000,
      deviceScaleFactor: 1,
      mobile: !!process.env.QA_MOBILE,
    });
    await wait('document.body.innerText.includes("Ready Patient")');
    if (
      await evaluate(
        '[...document.querySelectorAll("nav a")].some(e=>e.textContent.includes("Hàng đợi sàng lọc"))'
      )
    )
      throw Error("Duplicate queue navigation");
    await sleep(400);
    fs.writeFileSync(
      qa + "/nurse-dashboard.png",
      Buffer.from((await page.send("Page.captureScreenshot", { format: "png" })).data, "base64")
    );
    const card =
      '[...document.querySelectorAll("article")].find(e=>e.textContent.includes("Ready Patient"))';
    if (await evaluate(card + '.innerText.includes("Mở phiếu sàng lọc")'))
      throw Error("Completed intake still opens edit form");
    await evaluate(card + '.querySelector("button").click()');
    await evaluate(
      '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Tiếp tục phân phòng").click()'
    );
    await wait('document.body.innerText.includes("Xác nhận phân phòng")');
    if (!(await evaluate('document.querySelector(".ant-modal-body").innerText.includes("120/80")')))
      throw Error("Persisted vitals not shown");
    await sleep(400);
    fs.writeFileSync(
      qa + "/nurse-assignment.png",
      Buffer.from((await page.send("Page.captureScreenshot", { format: "png" })).data, "base64")
    );
    await evaluate('document.querySelector(".ant-modal textarea").focus()');
    await page.send("Input.insertText", {text:"Lý do QA chọn thủ công"});
    await evaluate('document.querySelector(".ant-modal .ant-select").dispatchEvent(new MouseEvent("mousedown",{bubbles:true}))');
    await wait('!!document.querySelector(".ant-select-item-option")');
    await evaluate('document.querySelector(".ant-select-item-option").click()');
    const confirm = '[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.trim()==="Xác nhận phân phòng")';
    await evaluate(confirm+'.click()');
    await wait('document.querySelector(".ant-modal").innerText.includes("chưa có lịch bác sĩ")');
    if(assigned)throw Error("False successful handoff");
    if(!(await evaluate('document.querySelector(".ant-modal textarea").value.includes("Lý do QA")'))) throw Error("Reason lost on failure");
    if(process.env.QA_MOBILE && !(await evaluate('document.documentElement.scrollWidth<=innerWidth'))) throw Error("Mobile horizontal overflow");
    fs.writeFileSync(qa+"/assignment-error.png",Buffer.from((await page.send("Page.captureScreenshot",{format:"png"})).data,"base64"));
    console.log("QA artifacts: "+qa);
    assignmentFailed=false;
    await evaluate('(()=>{const b='+confirm+';b.click();b.click();})()');
    await wait('![...document.querySelectorAll(".ant-modal-wrap")].some(e=>getComputedStyle(e).display!=="none" && e.querySelector("textarea"))');
    if(assignmentCalls!==2)throw Error("Duplicate assignment: "+assignmentCalls);
    if(!assigned)throw Error("No handoff persisted");
    console.log("PASS: Nurse assignment modal exposes schedule error, retains inputs and retries once");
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
