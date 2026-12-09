import assert from "node:assert/strict";
import { test, after } from "node:test";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const repo = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const { build } = require(process.env.ESBUILD_MODULE || "esbuild");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const entry = `import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ConfigProvider} from 'antd';
import {PATIENT_THEME} from './lib/constants/theme';
import {VisitDeclaration} from './components/patient/visit-declaration';
import {PatientVisitOverview} from './components/patient/patient-journey';
window.saved=null;window.previousDeclaration=null;window.writes=[];window.hold=false;window.fail=false;window.editable=!location.search.includes('locked');
window.current={visitId:'qa-visit',status:'HALL_WAITING',ticketStatus:'ACTIVE',hallTicketNumber:'A-007',intakeCompleted:false,canPatientReissue:false};
function App(){const [visit,setVisit]=useState(window.current);window.newVisit=()=>{window.previousDeclaration=window.saved;window.saved=null;window.editable=true;window.current={...window.current,visitId:'qa-next',status:'HALL_WAITING',hallTicketNumber:'A-008'};setVisit(window.current)};window.setStage=status=>{window.current={...visit,status,room:{code:'P.105',name:'Phòng khám Hô hấp'}};setVisit(window.current)};
return <ConfigProvider theme={PATIENT_THEME}><main data-workspace="patient" style={{maxWidth:1280,margin:'auto',padding:16}}><PatientVisitOverview visit={visit} loading={false} onRefresh={async()=>{}}/><VisitDeclaration visitId={visit.visitId} status={visit.status}/></main></ConfigProvider>};
createRoot(document.getElementById('root')).render(<App/>);`;
const bundle = await build({
  stdin: { contents: entry, resolveDir: repo, sourcefile: "patient-probe.jsx", loader: "jsx" },
  bundle: true,
  write: false,
  outdir: "patient-probe",
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"', "process.env": "{}" },
  plugins: [
    {
      name: "fixture",
      setup(b) {
        b.onResolve({ filter: /^@\/services\/clinical.service$/ }, () => ({
          path: "service",
          namespace: "fixture",
        }));
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "fixture" }));
        b.onResolve({ filter: /^next\/image$/ }, () => ({ path: "image", namespace: "fixture" }));
        b.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({
          resolveDir: repo,
          loader: "js",
          contents:
            path === "link"
              ? `import React from 'react';export default function Link(props){return React.createElement('a',props)}`
              : path === "image"
                ? `import React from 'react';export default function Image({priority,fill,...props}){return React.createElement('img',props)}`
                : `import {HttpError} from '@/lib/api/http';export const clinicalService={
    visitSymptoms:async()=>({visitId:window.current.visitId,patientDeclaration:window.saved,patientEditable:window.editable,nurseEditable:false,triageStartedAt:window.editable?null:'2026-12-03T04:00:00Z'}),
    symptomOptions:async()=>[{code:'SYM_COUGH_CHEST',name:'Ho có đờm kèm tức ngực'}],
    saveVisitSymptoms:async(id,input)=>{window.writes.push(input);if(window.hold)await new Promise(resolve=>window.release=resolve);if(window.fail)throw new HttpError(409,{message:'Bản khai đã thay đổi. Vui lòng tải lại.'});window.saved={...input,revision:input.revision+1,savedAt:'2026-12-03T04:00:00Z'};return {visitId:id,patientDeclaration:window.saved,patientEditable:window.editable,nurseEditable:false,triageStartedAt:null}},
  };`,
        }));
      },
    },
  ],
});
const js = bundle.outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = bundle.outputFiles.find((f) => f.path.endsWith(".css"))?.text || "";
const tokens = readFileSync(join(repo, "app/design-tokens.css"), "utf8");
const feedbackCss = readFileSync(join(repo, "app/feedback.css"), "utf8");
const output = process.env.PATIENT_UX_SCREENSHOTS;
if (output) mkdirSync(output, { recursive: true });
const server = createServer((req, res) => {
  if (req.url === "/bundle.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(js);
    return;
  }
  if (req.url === "/font.ttf") {
    res.setHeader("Content-Type", "font/ttf");
    res.end(readFileSync(join(repo, "app/fonts/BeVietnamPro-Regular.ttf")));
    return;
  }
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      tokens +
      feedbackCss +
      '@font-face{font-family:"Be Vietnam Pro";src:url(/font.ttf)}:root{--font-body:"Be Vietnam Pro",sans-serif;--font-display:var(--font-body);--patient-brand:#0d9488;--patient-cta:#c2410c;--patient-cta-hover:#9a3412}*{box-sizing:border-box}body{margin:0;font:16px/1.5 var(--font-body);background:var(--color-patient-background);color:var(--color-text)}' +
      css +
      '</style><div id="root"></div><script src="/bundle.js"></script>'
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  headless: true,
});
after(async () => {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
});
const base = `http://127.0.0.1:${server.address().port}`;
async function open(width = 1366, height = 1000, query = "") {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(7000);
  await page.goto(base + query);
  const section = page.getByRole("region", { name: "Khai triệu chứng theo lượt khám" });
  await section.getByLabel("Lý do đến khám", { exact: true }).waitFor();
  if (!query.includes("locked"))
    await page.waitForFunction(() => !document.querySelector("textarea")?.disabled);
  return { page, section };
}
test("draft: floating success, compact saved state, right-aligned actions and no inline success log", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Ho nhiều, rát cổ");
    await section.getByLabel("Bắt đầu từ khi nào?", { exact: true }).fill("Hôm qua");
    await section
      .locator("button")
      .filter({ hasText: /^Lưu nháp$/ })
      .click();
    await page.locator(".ant-message").getByText("Đã lưu nháp", { exact: true }).waitFor();
    assert.equal(await section.locator(".ant-alert-success").count(), 0);
    await page.waitForFunction(
      () =>
        document.querySelector("[data-visit-declaration] button.ant-btn-default") &&
        !document.querySelector("textarea").disabled
    );
    assert.equal(
      await section
        .locator("button")
        .filter({ hasText: /^Lưu nháp$/ })
        .isDisabled(),
      true
    );
    assert.equal(
      await section.getByLabel("Lý do đến khám", { exact: true }).inputValue(),
      "Ho nhiều, rát cổ"
    );
    const card = await section.boundingBox();
    const main = await page.locator("main").boundingBox();
    assert.ok(Math.abs(card.x + card.width / 2 - (main.x + main.width / 2)) < 2);
    const onset = await section.getByLabel("Bắt đầu từ khi nào?", { exact: true }).boundingBox();
    const severity = await section.getByLabel("Mức độ ảnh hưởng", { exact: true }).boundingBox();
    assert.ok(severity.x > onset.x);
    assert.equal(await section.getByLabel("Thời gian / diễn biến", { exact: true }).count(), 0);
    assert.equal(
      await page.evaluate(() =>
        window.writes.some((input) => Object.hasOwn(input, "symptomDuration"))
      ),
      false
    );
    const action = await section
      .getByRole("button", { name: "Hoàn tất khai triệu chứng", exact: true })
      .boundingBox();
    const note = await section.getByLabel("Thông tin muốn bổ sung", { exact: true }).boundingBox();
    assert.ok(Math.abs(action.x + action.width - note.x - note.width) < 2);
    if (output)
      await page.screenshot({
        path: join(output, "patient-declaration-desktop.png"),
        fullPage: true,
        animations: "disabled",
      });
  } finally {
    await page.close();
  }
});
test("completion: success only after response; duplicate click blocked and unchanged buttons disabled", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Khám định kỳ");
    await section.getByRole("checkbox", { name: "Hiện không có triệu chứng" }).check();
    await page.evaluate(() => (window.hold = true));
    const submit = section.getByRole("button", { name: "Hoàn tất khai triệu chứng", exact: true });
    await submit.click();
    await page.waitForFunction(() => window.writes.length === 1);
    assert.equal(await page.locator(".ant-message").count(), 0);
    assert.equal(await section.getByLabel("Lý do đến khám", { exact: true }).isDisabled(), true);
    assert.equal(await page.evaluate(() => window.writes.length), 1);
    await page.evaluate(() => window.release());
    await page
      .locator(".ant-message")
      .getByText("Đã hoàn tất khai triệu chứng", { exact: true })
      .waitFor();
    assert.equal(await page.evaluate(() => window.saved.completed), true);
    assert.equal(await submit.isDisabled(), true);
  } finally {
    await page.close();
  }
});
test("failed save: preserves text, shows error and allows retry without false success", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Ho nhiều chưa lưu");
    await page.evaluate(() => (window.fail = true));
    await section
      .locator("button")
      .filter({ hasText: /^Lưu nháp$/ })
      .click();
    await section.getByText("Chưa lưu được bản khai", { exact: true }).waitFor();
    assert.equal(await page.locator(".ant-message").count(), 0);
    assert.equal(
      await section.getByLabel("Lý do đến khám", { exact: true }).inputValue(),
      "Ho nhiều chưa lưu"
    );
    await page.evaluate(() => (window.fail = false));
    await section
      .locator("button")
      .filter({ hasText: /^Lưu nháp$/ })
      .click();
    await page.locator(".ant-message").getByText("Đã lưu nháp", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.writes.length), 2);
  } finally {
    await page.close();
  }
});
test("invalid completion stays in form and does not send or report success", async () => {
  const { page, section } = await open();
  try {
    await section.getByRole("button", { name: "Hoàn tất khai triệu chứng", exact: true }).click();
    await section.getByText("Chưa lưu được bản khai", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.writes.length), 0);
    assert.equal(await page.locator(".ant-message").count(), 0);
  } finally {
    await page.close();
  }
});
test("locked declaration remains read-only and has no save controls", async () => {
  const { page, section } = await open(1366, 1000, "?locked");
  try {
    await section.getByText("Bản tự khai đã khóa", { exact: true }).waitFor();
    assert.equal(await section.getByLabel("Lý do đến khám", { exact: true }).isDisabled(), true);
    assert.equal(
      await section
        .locator("button")
        .filter({ hasText: /^Lưu nháp$/ })
        .count(),
      0
    );
  } finally {
    await page.close();
  }
});
test("guidance: read-only stage-specific disclosure, no misleading pre-clinic heading", async () => {
  const { page } = await open();
  try {
    const overview = page.getByRole("region", { name: "Lượt khám hiện tại" });
    const button = overview.getByRole("button", { name: "Xem hướng dẫn tiếp nhận", exact: true });
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    await button.click();
    assert.equal(await button.getAttribute("aria-expanded"), "true");
    await overview.getByText("Hướng dẫn tại khu tiếp nhận", { exact: true }).waitFor();
    assert.equal(await overview.getByText("Phòng khám được phân", { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => window.writes.length), 0);
    await button.click();
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    await page.evaluate(() => window.setStage("TRIAGE_PENDING"));
    await overview.getByRole("button", { name: "Xem hướng dẫn sàng lọc", exact: true }).click();
    await overview.getByText("Hướng dẫn trước khi sàng lọc", { exact: true }).waitFor();
    await page.evaluate(() => window.setStage("CLINIC_WAITING"));
    await overview.getByRole("button", { name: "Xem hướng dẫn đến phòng", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.writes.length), 0);
  } finally {
    await page.close();
  }
});
for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [844, 390],
])
  test(
    "responsive " + width + "x" + height + ": grid, buttons and toast stay within viewport",
    async () => {
      const { page, section } = await open(width, height);
      try {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await section.getByLabel("Lý do đến khám", { exact: true }).fill("Ho nhiều, rát cổ");
        await section
          .locator("button")
          .filter({ hasText: /^Lưu nháp$/ })
          .click();
        await page.locator(".ant-message").getByText("Đã lưu nháp", { exact: true }).waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          true
        );
        const toast = await page.locator(".ant-message-notice").first().boundingBox();
        assert.ok(toast.x >= 0 && toast.x + toast.width <= width + 1);
        if (width === 375) {
          const a = await section.getByLabel("Bắt đầu từ khi nào?", { exact: true }).boundingBox();
          const b = await section.getByLabel("Mức độ ảnh hưởng", { exact: true }).boundingBox();
          assert.ok(Math.abs(a.x - b.x) < 2 && b.y > a.y);
        }
        if (output)
          await page.screenshot({
            path: join(output, "patient-declaration-" + width + ".png"),
            fullPage: true,
            animations: "disabled",
          });
      } finally {
        await page.close();
      }
    }
  );

test("Nurse starting triage locks an unsaved Patient draft without discarding its text", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Nội dung đang nhập chưa lưu");
    await page.evaluate(() => {
      window.editable = false;
      window.dispatchEvent(new Event("focus"));
    });
    await section
      .getByText("Có nội dung chưa lưu trước khi bản khai bị khóa", { exact: true })
      .waitFor();
    assert.equal(
      await section.getByLabel("Lý do đến khám", { exact: true }).inputValue(),
      "Nội dung đang nhập chưa lưu"
    );
    assert.equal(await section.getByLabel("Lý do đến khám", { exact: true }).isDisabled(), true);
    assert.equal(await page.evaluate(() => window.writes.length), 0);
    assert.equal(await page.locator(".ant-message").count(), 0);
  } finally {
    await page.close();
  }
});

test("completed visit hides the declaration, keeps the saved record and offers the exact record link", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Bản khai đã lưu của lượt cũ");
    await section.getByRole("button", { name: "Lưu nháp", exact: true }).click();
    await page.waitForFunction(() => window.saved?.revision === 1);
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Nội dung chưa lưu");
    await page.evaluate(() => window.setStage("COMPLETED"));
    await section.waitFor({ state: "detached" });
    assert.equal(await page.getByText("Bản tự khai đã khóa", { exact: true }).count(), 0);
    const record = page.getByRole("link", { name: "Xem kết luận & Đơn thuốc" });
    assert.equal(await record.getAttribute("href"), "/dashboard/patient/records?visitId=qa-visit");
    assert.equal(
      await page.evaluate(() => window.saved.chiefComplaint),
      "Bản khai đã lưu của lượt cũ"
    );
    if (output)
      await page.screenshot({ path: join(output, "completed-no-declaration.png"), fullPage: true });
  } finally {
    await page.close();
  }
});

test("switching visits resets fields, saved state and revision without carrying the old declaration", async () => {
  const { page, section } = await open();
  try {
    await section.getByLabel("Lý do đến khám", { exact: true }).fill("Triệu chứng của lượt trước");
    await section.getByLabel("Bắt đầu từ khi nào?", { exact: true }).fill("Hôm qua");
    await section.getByRole("button", { name: "Lưu nháp", exact: true }).click();
    await page.waitForFunction(() => window.saved?.revision === 1);
    await page.evaluate(() => window.newVisit());
    const fresh = page.locator('[data-visit-declaration="qa-next"]');
    await fresh.getByText("Chưa có bản khai đã lưu", { exact: true }).waitFor();
    assert.equal(await fresh.getByLabel("Lý do đến khám", { exact: true }).inputValue(), "");
    assert.equal(await fresh.getByLabel("Bắt đầu từ khi nào?", { exact: true }).inputValue(), "");
    assert.equal(
      await page.evaluate(() => window.previousDeclaration.chiefComplaint),
      "Triệu chứng của lượt trước"
    );
    await fresh.getByLabel("Lý do đến khám", { exact: true }).fill("Bản khai của lượt mới");
    await fresh.getByRole("button", { name: "Lưu nháp", exact: true }).click();
    await page.waitForFunction(() => window.writes.length === 2);
    assert.equal(await page.evaluate(() => window.writes[1].revision), 0);
    if (output)
      await page.screenshot({ path: join(output, "new-visit-clean-form.png"), fullPage: true });
  } finally {
    await page.close();
  }
});

test("ongoing examination and diagnostic waiting retain the locked declaration", async () => {
  const { page, section } = await open(1366, 1000, "?locked");
  try {
    for (const status of ["IN_EXAMINATION", "PARACLINICAL_PENDING", "RE_EXAM_CALLING"]) {
      await page.evaluate((value) => window.setStage(value), status);
      assert.equal(await section.isVisible(), true);
      assert.equal(await section.getByLabel("Lý do đến khám", { exact: true }).isDisabled(), true);
    }
    for (const status of ["CANCELLED", "EMERGENCY_DISPATCHED"]) {
      await page.evaluate((value) => window.setStage(value), status);
      await section.waitFor({ state: "detached" });
    }
  } finally {
    await page.close();
  }
});
