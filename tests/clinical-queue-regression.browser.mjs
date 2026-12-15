import assert from "node:assert/strict";
import { test, after } from "node:test";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
// Browser tooling is external, following the other browser tests in this repo.
const { build } = require(process.env.ESBUILD_MODULE || "esbuild");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const source = `
import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useClinicalData} from './hooks/use-clinical';
import {DoctorWorkbench} from './components/doctor/doctor-workbench';
window.requests=[]; window.orderWrites=[];
window.rooms=[
 {id:'lab-new',code:'P.999',name:'Phòng xét nghiệm mới',roomType:'LABORATORY',floor:4,isActive:true},
 {id:'lab-off',code:'P.104',name:'Phòng đã tạm dừng',roomType:'LABORATORY',isActive:false},
 {id:'lab-arch',code:'P.201',name:'Phòng đã lưu trữ',roomType:'LABORATORY',isActive:false,archivedAt:'2026-12-01'},
 {id:'clinic',code:'P.102',name:'Phòng khám',roomType:'CONSULTATION',isActive:true}
];
const root=createRoot(document.getElementById('root'));
function Probe(){
 const [query,setQuery]=useState('A');
 const result=useClinicalData(()=>new Promise((resolve,reject)=>window.requests.push({query,resolve,reject})),location.search.includes('poll')?20:60000);
 window.refresh=result.refresh; window.changeQuery=setQuery;
 useEffect(()=>{void result.refresh()},[query,result.refresh]);
 return React.createElement('pre',{id:'state'},JSON.stringify(result));
}
function DoctorProbe(){
 const [view,onView]=useState('orders');
 return React.createElement(DoctorWorkbench,{
  patient:{visitId:'visit-1',patientName:'Bệnh nhân giả',status:'IN_EXAMINATION',hallTicketNumber:'A-001',clinicTicketNumber:'CL-102-01'},
  room:{code:'P.102',name:'Nội tổng quát'},view,onView,busy:false,canReceive:false,
  act:async (action)=>{await action();return true},onComplete:()=>{},onEdit:()=>{}
 });
}
window.unmount=()=>root.unmount();
root.render(React.createElement(location.search.includes('doctor')?DoctorProbe:Probe));
`;
const bundle = await build({
  stdin: { contents: source, resolveDir: repo, sourcefile: "regression-entry.jsx", loader: "jsx" },
  bundle: true,
  write: false,
  outdir: "regression-bundle",
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"' },
  loader: { ".css": "empty" },
  plugins: [
    {
      name: "clinical-fixture",
      setup(b) {
        b.onResolve({ filter: /^@\/services\/clinical.service$/ }, () => ({
          path: "clinical",
          namespace: "fixture",
        }));
        b.onResolve({ filter: /^@\/hooks\/use-auth-session$/ }, () => ({
          path: "identity",
          namespace: "fixture",
        }));
        b.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path: p }) => ({
          contents:
            p === "identity"
              ? "export const useIdentity=()=>({id:'doctor-1'});"
              : `export const clinicalService={
       departments:async()=>{if(window.catalogFailure)throw Error('Danh mục lỗi');return [...window.rooms]},
       visitDossier:async()=>({status:'IN_EXAMINATION',patient:{name:'Bệnh nhân giả'},currentDoctor:{id:'doctor-1'},steps:[]}),
       createOrders:async(id,payload)=>{window.orderWrites.push(payload);return {sortedOrder:[],isStatEmergency:false}}
      };`,
          loader: "js",
        }));
      },
    },
  ],
});
const js = bundle.outputFiles.find((f) => f.path.endsWith(".js")) || bundle.outputFiles[0];
const server = createServer((req, res) => {
  res.setHeader("Content-Type", req.url.startsWith("/bundle") ? "text/javascript" : "text/html");
  res.end(
    req.url.startsWith("/bundle")
      ? js.text
      : '<!doctype html><meta charset="utf-8"><div id="root"></div><script src="/bundle.js"></script>'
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
async function probe() {
  const page = await browser.newPage();
  await page.goto(base);
  await page.waitForFunction(() => window.requests?.length >= 2);
  return page;
}
test("older query success cannot replace the newest filter results", async () => {
  const page = await probe();
  try {
    await page.evaluate(() => window.changeQuery("B"));
    await page.waitForFunction(() => window.requests.some((r) => r.query === "B"));
    await page.evaluate(() => window.requests.findLast((r) => r.query === "B").resolve("B newest"));
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("#state").textContent).data === "B newest"
    );
    await page.evaluate(() =>
      window.requests.filter((r) => r.query === "A").forEach((r) => r.resolve("A stale"))
    );
    await page.waitForTimeout(80);
    assert.equal(
      await page.locator("#state").evaluate((e) => JSON.parse(e.textContent).data),
      "B newest"
    );
  } finally {
    await page.close();
  }
});
test("older query error cannot replace a newer success", async () => {
  const page = await probe();
  try {
    await page.evaluate(() => window.changeQuery("B"));
    await page.waitForFunction(() => window.requests.some((r) => r.query === "B"));
    await page.evaluate(() => window.requests.findLast((r) => r.query === "B").resolve("B newest"));
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("#state").textContent).data === "B newest"
    );
    await page.evaluate(() =>
      window.requests.filter((r) => r.query === "A").forEach((r) => r.reject(Error("old error")))
    );
    await page.waitForTimeout(80);
    assert.equal(await page.locator("#state").evaluate((e) => JSON.parse(e.textContent).error), "");
  } finally {
    await page.close();
  }
});
test("Doctor uses active API laboratories and keeps an unavailable draft without submitting", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(base + "/?doctor");
    await page.waitForFunction(() => document.body.textContent.includes("Danh mục dịch vụ"));
    assert.equal(await page.getByText("Phòng xét nghiệm mới", { exact: true }).count(), 1);
    assert.equal(await page.getByText("Phòng đã tạm dừng", { exact: true }).count(), 0);
    assert.equal(await page.getByText("Phòng đã lưu trữ", { exact: true }).count(), 0);
    await page.getByText("Phòng xét nghiệm mới", { exact: true }).click();
    await page.getByPlaceholder("Nhập chẩn đoán sơ bộ").fill("Dữ liệu giả");
    await page.getByRole("button", { name: "Xác nhận gửi chỉ định", exact: true }).click();
    await page.getByRole("dialog").waitFor();
    // A catalogue update invalidates the selected room without erasing the draft.
    await page.evaluate(() => {
      window.rooms = [];
      window.dispatchEvent(new Event("focus"));
    });
    await page.waitForFunction(() => document.body.textContent.includes("không còn khả dụng"));
    assert.equal(
      await page.getByRole("button", { name: "Gửi chỉ định", exact: true }).isDisabled(),
      true
    );
    assert.equal(await page.getByPlaceholder("Nhập chẩn đoán sơ bộ").inputValue(), "Dữ liệu giả");
    assert.equal(await page.evaluate(() => window.orderWrites.length), 0);
  } finally {
    await page.close();
  }
});

test("polling does not overlap a pending request or lock a loaded form", async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + "/?poll");
    await page.waitForFunction(() => window.requests?.length >= 2);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.requests.length), 2);
    await page.evaluate(() => window.requests.at(-1).resolve("loaded"));
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("#state").textContent).data === "loaded"
    );
    await page.waitForFunction(() => window.requests.length === 3);
    assert.equal(
      await page.locator("#state").evaluate((e) => JSON.parse(e.textContent).loading),
      false
    );
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.requests.length), 3);
  } finally {
    await page.close();
  }
});
test("manual refresh failure preserves data and the last successful timestamp", async () => {
  const page = await probe();
  try {
    await page.evaluate(() => window.requests.at(-1).resolve("saved"));
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("#state").textContent).data === "saved"
    );
    const before = await page.locator("#state").evaluate((e) => JSON.parse(e.textContent));
    await page.evaluate(() => {
      void window.refresh();
    });
    await page.waitForFunction(() => window.requests.length === 3);
    assert.equal(
      await page.locator("#state").evaluate((e) => JSON.parse(e.textContent).loading),
      true
    );
    await page.evaluate(() => window.requests.at(-1).reject(Error("new failure")));
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("#state").textContent).error === "new failure"
    );
    const after = await page.locator("#state").evaluate((e) => JSON.parse(e.textContent));
    assert.equal(after.data, "saved");
    assert.equal(after.lastUpdatedAt, before.lastUpdatedAt);
    assert.equal(after.loading, false);
  } finally {
    await page.close();
  }
});
test("Doctor submits a newly configured laboratory once with the API code", async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + "/?doctor");
    await page.getByText("Phòng xét nghiệm mới", { exact: true }).waitFor();
    await page.getByText("Phòng xét nghiệm mới", { exact: true }).click();
    await page.getByPlaceholder("Nhập chẩn đoán sơ bộ").fill("Dữ liệu giả");
    await page.getByRole("button", { name: "Xác nhận gửi chỉ định", exact: true }).click();
    await page.getByRole("button", { name: "Gửi chỉ định", exact: true }).click();
    await page.waitForFunction(() => window.orderWrites.length === 1);
    assert.deepEqual(await page.evaluate(() => window.orderWrites[0].orders), ["P.999"]);
  } finally {
    await page.close();
  }
});
