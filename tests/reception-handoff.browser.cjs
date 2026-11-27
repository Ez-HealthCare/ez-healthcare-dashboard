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
    if (d.method === "Page.javascriptDialogOpening") ws.send(JSON.stringify({id:++id,method:"Page.handleJavaScriptDialog",params:{accept:true}}));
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
    role: "RECEPTIONIST",
    profileComplete: true,
    name: "Reception QA",
    email: "qa@example.test",
  };
  const visit = { visitId: id, status: "HALL_WAITING", ticketStatus: "CALLED", ticketKind: "HALL", receptionWorkflowEnabled: !process.env.QA_DESK_DISABLED, hallTicketNumber: "A-001", isPriority: false, callAttempts:1, patient: {id:"patient",name:"Patient A QA",nationalId:"123456789012",dateOfBirth:"1990-01-01"} };
  let queue = [visit], verifyCount = 0, startCount = 0;
  const api = createServer(async (req,res) => {
    let raw=""; for await (const chunk of req) raw+=chunk;
    const p=new URL(req.url,"http://fixture").pathname;
    res.setHeader("Content-Type","application/json");
    let body={};
    if(p==="/api/auth/me") body=person;
    else if(p==="/api/visits/reception/queue") body=queue;
    else if(p===`/api/visits/${id}/reception/start-verification` && req.method==="PUT") {startCount++; if(process.env.QA_START_ERROR){res.statusCode=403;body={message:"Bạn chưa được phân quầy trong ca hiện tại."};} else body={visitId:id,verificationStartedAt:new Date().toISOString()};}
    else if(p===`/api/visits/${id}/verify` && req.method==="PUT") {
      verifyCount++; await sleep(4000);
      if(verifyCount===1) {res.statusCode=503;body={message:"Lỗi thử nghiệm, vui lòng thử lại"};}
      else {queue=[];body={visitId:id,status:"TRIAGE_PENDING"};}
    } else if(p.includes("notifications")) body=p.includes("count")?{unread:0,total:0}:[];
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
    const wait = async expression => {for(let i=0;i<120;i++){if(await evaluate(expression))return;await sleep(100);}throw Error("UI wait: "+expression);};
    if(process.env.QA_MOBILE) await page.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await page.send("Page.navigate",{url:"http://127.0.0.1:14572/dashboard/receptionist"});
    await wait('document.body.innerText.includes("Patient A QA")');
    await evaluate('[...document.querySelectorAll("button")].find(e=>e.textContent.includes("Mở phiếu tiếp nhận")).click()');
    if (process.env.QA_START_ERROR) {
      await wait('document.body.innerText.includes("Bạn chưa được phân quầy")');
      if(await evaluate('!!document.querySelector(".ant-modal input[type=checkbox]")')) throw Error("Opened form after start failure");
      if(verifyCount) throw Error("Verified despite start failure");
      console.log("PASS: failed start stays outside form, no verify submitted");return;
    }
    await wait('!!document.querySelector(".ant-modal input[type=checkbox]")');
    if(process.env.QA_MOBILE) {
      const fit=await evaluate('(()=>{const r=document.querySelector(".ant-modal-container").getBoundingClientRect();return {left:r.left,right:r.right,w:innerWidth}})()');
      if(fit.left<0 || fit.right>fit.w+1) throw Error("Mobile modal horizontal overflow");
    }
    if(startCount!==(process.env.QA_DESK_DISABLED ? 0 : 1)) throw Error("RECEPTION_VERIFICATION_NEVER_STARTED");
    await evaluate('document.querySelector(".ant-modal input[type=checkbox]").click()');
    await evaluate('[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.trim()==="Xác nhận tiếp nhận").click()');
    for(let i=0;i<100 && !verifyCount;i++) await sleep(20);
    await evaluate('document.querySelector(".ant-modal-close")?.click()');
    await sleep(700);
    if(!(await evaluate('!!document.querySelector(".ant-modal input[type=checkbox]")'))) throw Error("RECEPTION_MODAL_CLOSED_WHILE_VERIFY_PENDING");
    await wait('document.body.innerText.includes("Chưa hoàn tất xác minh")');
    if(!(await evaluate('document.querySelector(".ant-modal input[type=checkbox]").checked'))) throw Error("Draft lost on failure");
    await evaluate('(()=>{const b=[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.trim()==="Xác nhận tiếp nhận");b.click();b.click();})()');
    await wait('!document.querySelector(".ant-modal input[type=checkbox]")');
    if(verifyCount!==2) throw Error("Duplicate verification: "+verifyCount);
    console.log("PASS: Reception pending close guard, error keeps draft, retry and double-click guard");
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
