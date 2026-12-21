import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_REPORT_FILENAME, DEMO_REPORT_LINES } from "../lib/constants/dashboard.ts";
import { downloadDemoReport } from "../lib/reports.ts";
import { vietnameseSymptomName } from "../lib/symptom-labels.ts";

test("vietnameseSymptomName translates legacy English seed labels and keeps Vietnamese text", () => {
  assert.equal(
    vietnameseSymptomName("High Fever > 38.5°C with Chills"),
    "Sốt cao trên 38,5°C kèm rét run"
  );
  assert.equal(
    vietnameseSymptomName("Persistent Epigastric Pain"),
    "Đau vùng thượng vị kéo dài"
  );
  assert.equal(
    vietnameseSymptomName("Productive Cough with Chest Tightness"),
    "Ho có đờm kèm tức ngực"
  );
  assert.equal(
    vietnameseSymptomName("Painful Urination and Urinary Frequency"),
    "Tiểu buốt và tiểu nhiều lần"
  );
  assert.equal(
    vietnameseSymptomName("Acute Crushing Chest Pain, Suspected Myocardial Infarction"),
    "Đau ngực dữ dội cấp tính, nghi nhồi máu cơ tim"
  );
  assert.equal(
    vietnameseSymptomName("Acute Respiratory Failure with SpO2 < 90%"),
    "Suy hô hấp cấp với SpO₂ dưới 90%"
  );
  assert.equal(vietnameseSymptomName("Đau đầu vùng trán"), "Đau đầu vùng trán");
});

test("downloadDemoReport creates a UTF-8 text blob, triggers anchor download, and revokes URL", async () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const originalDocument = globalThis.document;

  let createdBlob = null;
  const revokedUrls = [];
  let clicked = false;
  const anchor = {
    href: "",
    download: "",
    click() {
      clicked = true;
    },
  };

  URL.createObjectURL = (blob) => {
    createdBlob = blob;
    return "blob:demo-report";
  };
  URL.revokeObjectURL = (url) => {
    revokedUrls.push(url);
  };
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "a");
      return anchor;
    },
  };

  try {
    downloadDemoReport();
    assert.ok(createdBlob instanceof Blob);
    assert.equal(await createdBlob.text(), DEMO_REPORT_LINES.join("\n"));
    assert.equal(anchor.href, "blob:demo-report");
    assert.equal(anchor.download, DEMO_REPORT_FILENAME);
    assert.equal(clicked, true);
    assert.deepEqual(revokedUrls, ["blob:demo-report"]);
  } finally {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    globalThis.document = originalDocument;
  }
});
