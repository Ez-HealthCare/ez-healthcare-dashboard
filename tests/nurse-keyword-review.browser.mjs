import assert from "node:assert/strict";
import { test, after } from "node:test";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL("..", import.meta.url));
const { build } = require(process.env.ESBUILD_MODULE || "esbuild");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const entry = `import React from 'react';
import {createRoot} from 'react-dom/client';
import {ConfigProvider} from 'antd';
import {NursePanel} from './components/clinical/staff-clinical-panel';
window.assigned=[]; window.revision=1; window.failReview=false; window.failAssignment=false;
window.review=()=>({status:'INSUFFICIENT_DATA',recommendedDepartment:null,candidates:[],evidence:[],missingInformation:[],message:'Chọn thủ công có lý do.',revision:window.revision,source:'NURSE',
keywordReview:{version:'pilot-keywords-v1',token:'snapshot-'+window.revision,required:true,status:'SUGGESTION_AVAILABLE',candidates:[{code:'P.105',name:'Phòng khám Hô hấp'}],reviewReasons:[],
evidence:[{ruleId:'KW-RESP-02',finding:'PRODUCTIVE_COUGH',label:'Ho có đờm',alias:'ho có đòm',originalClause:'Ho có đòm, ho nhiều và rát cổ',assertion:'AFFIRMED',departmentCode:'P.105',department:{code:'P.105',name:'Phòng khám Hô hấp'},source:'PATIENT',revision:window.revision,field:'chiefComplaint',kind:'DIRECT'}]}});
window.row={visitId:'v1',hallTicketNumber:'A-001',patient:{id:'p1',name:'Bệnh nhân kiểm thử có tên dài để kiểm tra hiển thị'},status:'TRIAGE_PENDING',isPriority:false,intakeCompleted:true,createdAt:new Date().toISOString(),vital:{bloodPressureSystolic:120,bloodPressureDiastolic:80,heartRate:75,spo2:98,temperature:37,respiratoryRate:16}};
if(location.search.includes('intake')){window.row.intakeCompleted=false;window.row.triageStartedAt=new Date().toISOString();} window.intakes=[];
createRoot(document.getElementById('root')).render(<ConfigProvider theme={{token:{fontFamily:'"Be Vietnam Pro",sans-serif',colorPrimary:'#00685f',fontSize:14}}}><div data-workspace="nurse"><NursePanel section="queue" /></div></ConfigProvider>);`;
const bundle = await build({
  stdin: { contents: entry, resolveDir: repo, loader: "jsx", sourcefile: "keyword-browser.jsx" },
  bundle: true,
  write: false,
  outdir: "keyword-browser",
  format: "iife",
  platform: "browser",
  jsx: "automatic",
  define: { "process.env": "{}", "process.env.NODE_ENV": '"development"' },
  plugins: [
    {
      name: "fixture",
      setup(b) {
        b.onResolve({ filter: /^@\/services\/clinical.service$/ }, () => ({
          path: "service",
          namespace: "fixture",
        }));
        b.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "fixture",
        }));
        b.onResolve({ filter: /^@\/hooks\/use-reception-live$/ }, () => ({
          path: "live",
          namespace: "fixture",
        }));
        b.onResolve({ filter: /^@\/components\/doctor\/doctor-workspace$/ }, () => ({
          path: "doctor",
          namespace: "fixture",
        }));
        b.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({
          resolveDir: repo,
          loader: "js",
          contents:
            path === "navigation"
              ? "export const useSearchParams=()=>new URLSearchParams();"
              : path === "live"
                ? "export const useReceptionLive=()=>{};"
                : path === "doctor"
                  ? "export const DoctorWorkspace=()=>null;"
                  : `import {HttpError} from '@/lib/api/http'; export const clinicalService={
        triageQueue:async()=>window.finished?[]:[window.row],expiredReceptionQueue:async()=>[],
        departments:async()=>[{id:'d1',code:'P.105',name:'Phòng khám Hô hấp',roomType:'CONSULTATION',isActive:true},{id:'d2',code:'P.106',name:'Phòng khám Thận–Tiết niệu',roomType:'CONSULTATION',isActive:true}],
        visitRecommendation:async()=>{if(window.failReview)throw new HttpError(503,{message:'Không tải được gợi ý'});return window.review()},
        visitSymptoms:async()=>({visitId:'v1',triageStartedAt:new Date().toISOString(),patientEditable:false,nurseEditable:true,nurseDeclaration:null,patientDeclaration:{chiefComplaint:'Ho nhiều',symptomCodes:[],noCurrentSymptoms:false,revision:1,completed:false,patientNote:'Ho có đòm'}}),
        symptomOptions:async()=>[],
        intake:async(id,input)=>{window.intakes.push(input);window.row.intakeCompleted=true;return {visitId:id,status:'TRIAGE_PENDING'}},
        assign:async(id,departmentCode,overrideReason,review,idempotencyKey)=>{window.assigned.push({id,departmentCode,overrideReason,...review,idempotencyKey});if(window.failAssignment)throw new HttpError(409,{message:'Bản khai đã thay đổi. Tải lại đề xuất và xác minh lại.'});await new Promise(resolve=>window.finishAssign=resolve);window.finished=true;return {}},
      };`,
        }));
      },
    },
  ],
});
const js = bundle.outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = bundle.outputFiles.find((f) => f.path.endsWith(".css"))?.text || "";
const tokens = readFileSync(join(repo, "app/design-tokens.css"), "utf8");
const output = process.env.KEYWORD_SCREENSHOTS;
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
  if (req.url.startsWith("/assets/")) {
    const path = join(repo, "public", decodeURI(req.url));
    if (existsSync(path)) {
      res.end(readFileSync(path));
      return;
    }
  }
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      tokens +
      '@font-face{font-family:"Be Vietnam Pro";src:url(/font.ttf)}:root{--font-body:"Be Vietnam Pro",sans-serif;--font-display:var(--font-body);--primary:var(--color-primary);--background:var(--color-background);--foreground:var(--color-text)}body{margin:0;background:var(--background);font:14px/1.5 var(--font-body)}' +
      css +
      '</style><div id="root"></div><script src="/bundle.js"></script>'
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({
  headless: true,
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
after(async () => {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
});
const base = `http://127.0.0.1:${server.address().port}`;
async function open(width = 1366) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (error) => console.error("BROWSER:", error.message));
  await page.goto(base);
  await page.getByRole("button", { name: "Tiếp tục phân phòng", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Đề xuất từ nội dung bản khai" }).waitFor();
  await dialog.getByRole("combobox").focus();
  await dialog.getByRole("combobox").press("ArrowDown");
  await dialog.getByRole("combobox").press("Enter");
  await dialog.locator(".ant-select").filter({ hasText: "P.105" }).waitFor();
  await dialog.locator("textarea").fill("Đã đối chiếu trực tiếp triệu chứng với người bệnh.");
  const roomTop = await dialog.getByRole("combobox").boundingBox();
  const evidenceTop = await dialog
    .getByRole("heading", { name: "Đề xuất từ nội dung bản khai", exact: true })
    .boundingBox();
  assert(roomTop.y < evidenceTop.y, "Room selection must precede evidence");
  if (output)
    await page.screenshot({ path: join(output, `compact-${width}.png`), animations: "disabled" });
  await dialog.getByText("Xem căn cứ nhận diện", { exact: false }).click();
  await dialog
    .getByText(/1 căn cứ · Xem câu gốc/)
    .first()
    .click();
  return {
    page,
    dialog,
    confirm: dialog.locator("button.ant-btn-primary").filter({ hasText: "Xác nhận phân phòng" }),
    ack: dialog.getByRole("checkbox"),
  };
}
test("desktop: requires review; sends token once; preserves text without synthetic codes", async () => {
  const { page, dialog, confirm, ack } = await open();
  try {
    await dialog.getByText("Xem sinh hiệu đã lưu", { exact: true }).click();
    const vitals = dialog
      .locator("details")
      .filter({ has: page.getByText("Xem sinh hiệu đã lưu", { exact: true }) });
    const valueTops = await vitals
      .locator("strong")
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
    assert.equal(valueTops.length, 4);
    assert(Math.max(...valueTops) - Math.min(...valueTops) < 1, "All four vital values must align");
    assert.equal(await confirm.isDisabled(), true);
    assert.match(await dialog.textContent(), /Ho có đòm, ho nhiều và rát cổ/);
    await ack.check();
    await page.waitForFunction(
      () => !document.querySelector(".ant-modal-footer .ant-btn-primary")?.disabled
    );
    assert.equal(await confirm.isEnabled(), true);
    if (output)
      await page.screenshot({
        path: join(output, "nurse-keyword-desktop.png"),
        fullPage: true,
        animations: "disabled",
      });
    await confirm.click();
    await page.waitForFunction(() => window.assigned.length === 1);
    assert.equal(await confirm.isDisabled(), true);
    assert.equal(await page.evaluate(() => window.assigned.length), 1);
    const payload = await page.evaluate(() => window.assigned[0]);
    assert.equal(payload.keywordReviewConfirmed, true);
    assert.equal(payload.keywordReviewToken, "snapshot-1");
    assert.equal(payload.departmentCode, "P.105");
    assert.equal("symptomCodes" in payload, false);
    await page.evaluate(() => window.finishAssign());
    await page.getByRole("heading", { name: "Đã hoàn tất sàng lọc", exact: true }).waitFor();
  } catch (error) {
    console.error(
      await page.getByRole("dialog").evaluate((el) => ({
        text: el.textContent,
        inputs: [...el.querySelectorAll("input,textarea,button")].map((e) => ({
          tag: e.tagName,
          value: e.value,
          text: e.textContent,
          checked: e.checked,
          disabled: e.disabled,
        })),
      }))
    );
    if (output)
      await page.screenshot({
        path: join(output, "debug-failure.png"),
        fullPage: true,
        animations: "disabled",
      });
    throw error;
  } finally {
    await page.close();
  }
});
test("stale assignment: preserves reason, blocks old confirmation and reloads new snapshot", async () => {
  const { page, dialog, confirm, ack } = await open();
  try {
    await page.evaluate(() => (window.failAssignment = true));
    await ack.check();
    await confirm.click();
    await dialog
      .locator(".ant-modal-footer")
      .getByText("Chưa phân phòng được", { exact: true })
      .waitFor();
    assert.equal(await confirm.isDisabled(), true);
    assert.equal(await ack.isDisabled(), true);
    assert.match(await dialog.locator("textarea").inputValue(), /Đã đối chiếu/);
    await page.evaluate(() => {
      window.revision = 2;
      window.failAssignment = false;
    });
    await dialog.locator("button").filter({ hasText: "Tải lại đề xuất" }).click();
    await dialog.getByText(/Bản 2/).waitFor();
    assert.equal(await ack.isChecked(), false);
    await ack.check();
    await confirm.click();
    assert.equal(
      await page.evaluate(() => window.assigned.at(-1).keywordReviewToken),
      "snapshot-2"
    );
    await page.evaluate(() => window.finishAssign());
  } catch (error) {
    console.error(
      await page.getByRole("dialog").evaluate((el) => ({
        text: el.textContent,
        inputs: [...el.querySelectorAll("input,textarea,button")].map((e) => ({
          tag: e.tagName,
          value: e.value,
          text: e.textContent,
          checked: e.checked,
          disabled: e.disabled,
        })),
      }))
    );
    if (output)
      await page.screenshot({
        path: join(output, "debug-failure.png"),
        fullPage: true,
        animations: "disabled",
      });
    throw error;
  } finally {
    await page.close();
  }
});
test("reload error keeps room and reason, requires successful retry before confirmation", async () => {
  const { page, dialog, confirm } = await open();
  try {
    await page.evaluate(() => (window.failReview = true));
    await dialog.locator("button").filter({ hasText: "Tải lại đề xuất" }).click();
    await dialog.getByText("Chưa có bản đề xuất để xác minh", { exact: true }).waitFor();
    assert.equal(await confirm.isDisabled(), true);
    assert.match(await dialog.locator("textarea").inputValue(), /Đã đối chiếu/);
    await page.evaluate(() => (window.failReview = false));
    await dialog.locator("button").filter({ hasText: "Tải lại đề xuất" }).click();
    await dialog.getByRole("checkbox").waitFor();
    assert.equal(await confirm.isDisabled(), true);
  } catch (error) {
    console.error(
      await page.getByRole("dialog").evaluate((el) => ({
        text: el.textContent,
        inputs: [...el.querySelectorAll("input,textarea,button")].map((e) => ({
          tag: e.tagName,
          value: e.value,
          text: e.textContent,
          checked: e.checked,
          disabled: e.disabled,
        })),
      }))
    );
    if (output)
      await page.screenshot({
        path: join(output, "debug-failure.png"),
        fullPage: true,
        animations: "disabled",
      });
    throw error;
  } finally {
    await page.close();
  }
});
test("mobile: readable evidence, no horizontal overflow, reachable checkbox and actions", async () => {
  const { page, dialog, ack, confirm } = await open(390);
  try {
    await ack.scrollIntoViewIfNeeded();
    await ack.check();
    await page.waitForFunction(
      () => !document.querySelector(".ant-modal-footer .ant-btn-primary")?.disabled
    );
    assert.equal(await confirm.isEnabled(), true);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      true
    );
    assert.equal(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
    if (output)
      await page.screenshot({
        path: join(output, "nurse-keyword-mobile.png"),
        fullPage: true,
        animations: "disabled",
      });
    await confirm.scrollIntoViewIfNeeded();
    assert.equal(await confirm.isVisible(), true);
  } catch (error) {
    console.error(
      await page.getByRole("dialog").evaluate((el) => ({
        text: el.textContent,
        inputs: [...el.querySelectorAll("input,textarea,button")].map((e) => ({
          tag: e.tagName,
          value: e.value,
          text: e.textContent,
          checked: e.checked,
          disabled: e.disabled,
        })),
      }))
    );
    if (output)
      await page.screenshot({
        path: join(output, "debug-failure.png"),
        fullPage: true,
        animations: "disabled",
      });
    throw error;
  } finally {
    await page.close();
  }
});

test("Nurse verifies free text without adding a composite code; changing text clears verification", async () => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(6000);
  try {
    await page.goto(base + "?intake");
    await page.getByRole("button", { name: "Mở phiếu sàng lọc", exact: true }).first().click();
    await page.getByRole("heading", { name: "Phiếu sàng lọc", exact: true }).waitFor();
    const textReview = page.getByRole("checkbox", {
      name: /Tôi đã xác minh triệu chứng mô tả bằng văn bản/,
    });
    await textReview.check();
    await page.getByLabel("Lý do khám", { exact: true }).fill("Ho nhiều và rát cổ");
    await page.waitForFunction(() => {
      const labels = [...document.querySelectorAll("label")];
      const label = labels.find((el) =>
        el.textContent.includes("Tôi đã xác minh triệu chứng mô tả")
      );
      return label && !label.querySelector("input").checked;
    });
    await textReview.check();
    for (const [label, value] of [
      ["HA tâm thu", "120"],
      ["HA tâm trương", "80"],
      ["Mạch", "75"],
      ["SpO₂", "98"],
      ["Nhiệt độ", "37"],
      ["Nhịp thở", "16"],
    ])
      await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole("button", { name: "Lưu sàng lọc", exact: true }).click();
    await page.waitForFunction(() => window.intakes.length === 1);
    const payload = await page.evaluate(() => window.intakes[0]);
    assert.equal(payload.freeTextSymptomsVerified, true);
    assert.deepEqual(payload.symptomCodes, []);
    assert.equal(payload.patientNote, "Ho có đòm");
    await page
      .getByRole("dialog")
      .getByRole("heading", { name: "Đề xuất từ nội dung bản khai" })
      .waitFor();
  } finally {
    await page.close();
  }
});

test("retrying the same confirmed payload reuses the assignment key", async () => {
  const { page, dialog, confirm, ack } = await open();
  try {
    await page.evaluate(() => (window.failAssignment = true));
    await ack.check();
    await confirm.click();
    await dialog
      .locator(".ant-modal-footer")
      .getByText("Chưa phân phòng được", { exact: true })
      .waitFor();
    await dialog.getByRole("button", { name: "Tải lại đề xuất", exact: true }).click();
    await ack.check();
    await confirm.click();
    await page.waitForFunction(() => window.assigned.length === 2);
    const keys = await page.evaluate(() => window.assigned.map((x) => x.idempotencyKey));
    assert(keys[0]);
    assert.equal(keys[0], keys[1]);
  } finally {
    await page.close();
  }
});
test("dirty selection asks before closing and keeps data on continue", async () => {
  const { page, dialog } = await open();
  try {
    await dialog.getByRole("button", { name: "Quay lại", exact: true }).click();
    const discard = page.getByRole("dialog").filter({ hasText: "Bỏ lựa chọn phân phòng?" });
    await discard.getByRole("button", { name: "Tiếp tục chỉnh", exact: true }).click();
    assert.match(await dialog.locator("textarea").inputValue(), /Đã đối chiếu/);
  } finally {
    await page.close();
  }
});

test("mobile failure stays beside actions and takes focus without scrolling the page", async () => {
  const { page, dialog, ack, confirm } = await open(390);
  try {
    await page.evaluate(() => (window.failAssignment = true));
    await ack.check();
    const before = await page.evaluate(() => window.scrollY);
    await confirm.click();
    const footer = dialog.locator(".ant-modal-footer");
    await footer.getByRole("alert").waitFor();
    assert.equal(
      await footer.getByRole("button", { name: "Tải lại đề xuất", exact: true }).isVisible(),
      true
    );
    const box = await footer.getByRole("alert").boundingBox();
    assert(box.y >= 0 && box.y + box.height <= 900);
    assert.equal(await page.evaluate(() => window.scrollY), before);
    assert.equal(await footer.evaluate((el) => el.contains(document.activeElement)), true);
    assert.match(await dialog.locator("textarea").inputValue(), /Đã đối chiếu/);
    if (output)
      await page.screenshot({
        path: join(output, "mobile-error-footer.png"),
        animations: "disabled",
      });
  } finally {
    await page.close();
  }
});
test("matching findings from Patient and Nurse share one compact row and retain both sources", async () => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  try {
    await page.goto(base);
    await page.evaluate(() => {
      const original = window.review;
      window.review = () => {
        const r = original();
        r.keywordReview.evidence.push({
          ...r.keywordReview.evidence[0],
          source: "NURSE",
          revision: 2,
        });
        return r;
      };
    });
    await page.getByRole("button", { name: "Tiếp tục phân phòng", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Xem căn cứ nhận diện (1)", { exact: true }).click();
    const summary = dialog.getByText("P.105 · 2 căn cứ · Xem câu gốc", { exact: true });
    await summary.click();
    await dialog.getByText("Bệnh nhân tự khai · Lý do khám · Bản 1", { exact: true }).waitFor();
    await dialog.getByText("Điều dưỡng bổ sung · Lý do khám · Bản 2", { exact: true }).waitFor();
  } finally {
    await page.close();
  }
});

for (const width of [1366, 390]) {
  test(`Nurse intake ${width}: no NEWS2 panel; measurements and direct red flags remain`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(6000);
    try {
      await page.goto(base + "?intake");
      await page.getByRole("button", { name: "Mở phiếu sàng lọc", exact: true }).first().click();
      await page.getByRole("heading", { name: "Phiếu sàng lọc", exact: true }).waitFor();
      assert.equal(await page.getByText(/NEWS2|Điểm sinh hiệu tham khảo/).count(), 0);
      for (const name of ["HA tâm thu", "HA tâm trương", "Mạch", "SpO₂", "Nhiệt độ", "Nhịp thở"])
        assert.equal(await page.getByLabel(name, { exact: true }).count(), 1);
      const fast = page.getByRole("checkbox", {
        name: "Dấu hiệu F.A.S.T (Đột quỵ não cấp)",
        exact: true,
      });
      await fast.check();
      await page
        .getByText(
          "Dấu hiệu F.A.S.T tích cực: Hệ thống sẽ chuyển ngay sang Cấp cứu STAT P.001 khi Lưu",
          { exact: true }
        )
        .waitFor();
      await fast.uncheck();
      await page.getByLabel("SpO₂", { exact: true }).fill("85");
      await page
        .getByText("Sinh hiệu vượt ngưỡng cảnh báo: hệ thống sẽ chuyển cấp cứu khi lưu sàng lọc.", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        true
      );
      if (output)
        await page.screenshot({
          path: join(output, `nurse-no-news2-${width}.png`),
          fullPage: true,
        });
    } finally {
      await page.close();
    }
  });
}
