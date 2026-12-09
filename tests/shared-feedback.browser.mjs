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
const entry = `import React from 'react';
import {createRoot} from 'react-dom/client';import {ConfigProvider,message,notification} from 'antd';
import {APP_THEME} from './lib/constants/theme';
function Probe(){const [api,context]=message.useMessage();const [notifications,notificationContext]=notification.useNotification();window.messages=api;window.notifications=notifications;return <>{context}{notificationContext}<p>Shared feedback QA</p></>}
createRoot(document.getElementById('root')).render(<ConfigProvider theme={APP_THEME}><Probe/></ConfigProvider>);`;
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
    visitSymptoms:async()=>({visitId:'qa-visit',patientDeclaration:window.saved,patientEditable:window.editable,nurseEditable:false,triageStartedAt:window.editable?null:'2026-12-03T04:00:00Z'}),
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

for (const width of [1366, 375])
  test(
    "shared feedback " + width + ": all message tones and notifications share size/offset",
    async () => {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(5000);
      try {
        await page.goto(base);
        await page.waitForFunction(() => window.messages && window.notifications);
        for (const kind of ["success", "error", "warning"]) {
          const content = "Kiểm tra thông báo " + kind;
          await page.evaluate(
            ({ kind, content }) => window.messages[kind]({ content, duration: 0 }),
            { kind, content }
          );
          const notice = page.locator(".ant-message-notice").filter({ hasText: content });
          await notice.waitFor();
          await page.waitForFunction((content) => {
            const item = [...document.querySelectorAll(".ant-message-notice")].find((el) =>
              el.textContent.includes(content)
            );
            return item && getComputedStyle(item).opacity === "1";
          }, content);
          const box = await notice.boundingBox();
          assert.ok(box.y >= 90 && box.y <= 135, JSON.stringify(box));
          assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
          assert.equal(
            await notice.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
            width === 375 ? 16.5 : 17.5
          );
          await page.evaluate(() => window.messages.destroy());
        }
        await page.evaluate(() =>
          window.notifications.success({
            title: "Đã cập nhật dữ liệu",
            description: "Thông báo hệ thống dùng chung cho các vai trò.",
            duration: 0,
          })
        );
        const notice = page.locator(".ant-notification-notice");
        await notice.waitFor();
        await page.waitForFunction(
          () => getComputedStyle(document.querySelector(".ant-notification-notice")).opacity === "1"
        );
        const box = await notice.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
        assert.ok(Math.abs(box.width - (width === 375 ? 327 : 480)) < 2, JSON.stringify(box));
        assert.ok(box.y >= 90 && box.y <= 135, JSON.stringify(box));
        assert.equal(
          await page
            .locator(".ant-notification-notice-description")
            .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
          width === 375 ? 15.5 : 16.25
        );
      } finally {
        await page.close();
      }
    }
  );
