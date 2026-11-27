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
    if(d.method==="Page.javascriptDialogOpening") ws.send(JSON.stringify({id:++id,method:"Page.handleJavaScriptDialog",params:{accept:true}}));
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
const rows = [
  {
    visitId: "11111111-1111-4111-8111-111111111111",
    patientName: "Sophia Le",
    status: "IN_EXAMINATION",
    clinicTicketNumber: "CL-109-03",
    hallTicketNumber: "A-003",
    chiefComplaint: "Đau vùng thượng vị",
    currentDoctor: { id: "doctor", name: "Bác sĩ Nguyễn Minh" },
  },
  {
    visitId: "22222222-2222-4222-8222-222222222222",
    patientName: "James Pham",
    status: "PARACLINICAL_PENDING",
    clinicTicketNumber: "CL-109-04",
    hallTicketNumber: "A-004",
    chiefComplaint: "Sốt và đau bụng cần làm xét nghiệm",
    currentDoctor: { id: "doctor", name: "Bác sĩ Nguyễn Minh" },
  },
].map((r) => ({
  ...r,
  callAttempts: 0,
  isPriority: false,
  vitals: { bp: "120/80", hr: 78, spo2: 98, temp: 36.8 },
}));

let mode="normal";
const api = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const reply = (data) => res.end(JSON.stringify(data));
  const path = new URL(req.url, "http://fixture").pathname;
  if(path.endsWith("/conclusion") && req.method==="POST") {res.statusCode=503;return reply({message:"Không thể lưu kết luận trong kịch bản QA. Vui lòng thử lại."});}
  if (path === "/api/auth/me")
    return reply({
      id: "doctor",
      role: "DOCTOR",
      name: "Bác sĩ Nguyễn Minh",
      email: "doctor@fixture.test",
      profileComplete: true,
    });
  if (path === "/api/visits/doctor/rooms")
    return reply([{ code: "P.109", name: "Nội tổng quát", shiftType: "MORNING" }]);
  if (path.startsWith("/api/visits/queue/")) {
    if(mode==="error") {res.statusCode=503;return reply({message:"Không tải được hàng đợi QA"});}
    if(mode==="loading") await sleep(1800);
    return reply({queue:mode==="empty"?[]:rows});
  }
  if(path==="/api/visits/doctor/history")return reply({items:[],total:0,page:1,pageSize:20});
  if (path === "/api/departments") return reply([{id:"lab",code:"P.201",name:"Phòng xét nghiệm Huyết học",roomType:"LABORATORY"}]);
  if(path.includes("notifications"))return reply(path.includes("count")?{unread:0,total:0}:[]);
  const row = rows.find((r) => path.includes(r.visitId));
  if (row)
    return reply({
      ...row,
      patient: {
        id: "patient",
        name: row.patientName,
        dateOfBirth: "1990-05-20",
        allergies: ["Penicillin"],
      },
      vital: {
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        heartRate: 78,
        spo2: 98,
        temperature: 36.8,
      },
      steps: [],
      status:row.status,
    });
  res.statusCode = 404;
  return reply({ message: "Not found" });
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
    console.log("Doctor QA artifacts: "+qa);
    const wait=async expression=>{for(let i=0;i<140;i++){if(await evaluate(expression))return;await sleep(100);}fs.writeFileSync(path.join(qa,"failure.json"),JSON.stringify(await evaluate('({text:document.body.innerText,inputs:[...document.querySelectorAll("input")].map(x=>({id:x.id,value:x.value,disabled:x.disabled}))})'),null,2));throw Error("UI wait "+expression);};
    const report=[];
    const routes=[['board','/dashboard/doctor'],['clinical','/dashboard/doctor?view=clinical&visitId='+rows[0].visitId],['orders','/dashboard/doctor?view=orders&visitId='+rows[0].visitId],['conclusion','/dashboard/doctor?view=conclusion&visitId='+rows[0].visitId],['results','/dashboard/doctor/results?visitId='+rows[1].visitId],['history','/dashboard/doctor/history']];
    for(const width of (process.env.QA_MODAL_ONLY ? [] : [1440,768,390])){
      await page.send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:1000,deviceScaleFactor:1,mobile:width<768});
      for(const [name,route] of routes){
        await page.send("Page.navigate",{url:"http://127.0.0.1:14572"+route});
        await wait('!!document.querySelector("h1")');await sleep(700);
        const info=await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,font:getComputedStyle(document.body).fontFamily,title:document.querySelector("h1").textContent})');
        report.push({page:name,...info});
        fs.writeFileSync(path.join(qa,name+'-'+width+'.png'),Buffer.from((await page.send("Page.captureScreenshot",{format:"png"})).data,"base64"));
        if(!process.env.QA_BEFORE && info.scroll>width+1)throw Error("Overflow "+name+" "+width+" "+info.scroll);
      }
    }
    if(!process.env.QA_BEFORE) for(const width of [1440,390]) {
      await page.send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:1000,deviceScaleFactor:1,mobile:width===390});
      await page.send("Page.navigate",{url:"http://127.0.0.1:14572/dashboard/doctor?view=conclusion&visitId="+rows[0].visitId});
      await wait('!!document.querySelector("input#icd10Code")');await sleep(700);
      for(const [id,text] of [['icd10Code','Z00.0'],['icd10Name','KẾT LUẬN QA']]) {
        await evaluate('document.querySelector('+JSON.stringify('input#'+id)+').focus()');
        await page.send('Input.insertText',{text});
      }
      await evaluate('[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Xem lại & Hoàn tất khám").click()');
      await wait('!!document.querySelector(".ant-modal")');await sleep(400);
      const rect=await evaluate('(()=>{const r=document.querySelector(".ant-modal-container").getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight,left:r.left,right:r.right,width:innerWidth}})()');
      if(rect.top<0||rect.bottom>rect.height+1||rect.left<0||rect.right>width+1)throw Error('Modal bounds '+JSON.stringify(rect));
      await evaluate('[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.includes("Ký đơn & Hoàn tất khám")).click()');
      await wait('document.querySelector(".ant-modal").innerText.includes("Chưa hoàn tất thao tác")');
      fs.writeFileSync(path.join(qa,'conclusion-modal-error-'+width+'.png'),Buffer.from((await page.send("Page.captureScreenshot",{format:"png"})).data,'base64'));
      await evaluate('[...document.querySelectorAll(".ant-modal button")].find(e=>e.textContent.trim()==="Quay lại chỉnh sửa").click()');
      await wait('!document.querySelector(".ant-modal-wrap") || getComputedStyle(document.querySelector(".ant-modal-wrap")).display==="none"');
      if(!(await evaluate('document.querySelector("input#icd10Name").value.includes("KẾT LUẬN QA")')))throw Error('Conclusion draft lost');
    }
    for(const state of ['empty','error','loading','long']){
      mode=state;
      if(state==='long') rows[0].patientName="Nguyễn Hoàng Minh Anh — người bệnh kiểm thử tên dài và nội dung hành chính nhiều dòng";
      await page.send("Page.navigate",{url:"http://127.0.0.1:14572/dashboard/doctor"});
      await wait('!!document.querySelector("h1")');await sleep(state==='loading'?100:700);
      fs.writeFileSync(path.join(qa,'board-'+state+'.png'),Buffer.from((await page.send("Page.captureScreenshot",{format:"png"})).data,"base64"));
    }
    fs.writeFileSync(path.join(qa,"report.json"),JSON.stringify(report,null,2));
    console.log(JSON.stringify({ok:true,screens:report.length,qa,overflow:report.filter(x=>x.scroll>x.width+1)}));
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
