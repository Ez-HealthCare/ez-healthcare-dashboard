import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.LANDING_URL || "http://localhost:3001";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
let checks = 0;
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/auth/me", (r) =>
  r.fulfill({ status: 401, json: { message: "Unauthenticated" } })
);
try {
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/");
    await page.locator("h1").waitFor();
    await page.waitForTimeout(900);
    assert.equal(await page.locator("main > section").count(), 5);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    checks++;
  }
  for (const [width, height] of [
    [1440, 900],
    [1440, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/");
    await page.waitForTimeout(1400);
    const geometry = await page.locator("main > section").evaluateAll((sections) =>
      sections.map((section) => {
        const box = section.getBoundingClientRect();
        const content = section.querySelector(":scope > .wrap").getBoundingClientRect();
        return {
          height: box.height,
          fits: content.top >= box.top + 70 && content.bottom <= box.bottom + 2,
        };
      })
    );
    assert.ok(
      geometry.every((section) => Math.abs(section.height - height) <= 2 && section.fits),
      JSON.stringify({ width, height, geometry })
    );
    const footerBox = await page.locator("footer").evaluate((el) => {
      const box = el.getBoundingClientRect();
      const section = el.closest("section").getBoundingClientRect();
      return {
        height: box.height,
        bottomGap: section.bottom - box.bottom,
        width: box.width,
        shadow: getComputedStyle(el).boxShadow,
      };
    });
    assert.ok(
      footerBox.height <= 72 &&
        Math.abs(footerBox.bottomGap) <= 1 &&
        Math.abs(footerBox.width - width) <= 1 &&
        footerBox.shadow === "none",
      JSON.stringify(footerBox)
    );
    assert.equal(await page.locator(".mo-lc__stage").count(), 0);
    assert.equal(await page.locator("#hanh-trinh [class*='stepLine']").count(), 0);
    assert.equal(await page.locator("#hanh-trinh [class*='infoBand'] svg").count(), 0);
    assert.ok(
      await page
        .locator("#hanh-trinh [class*='infoBand'] p")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1
        )
    );
    checks++;
  }
  for (const [width, height] of [
    [1440, 900],
    [1440, 768],
    [1400, 672],
    [1280, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/");
    await page.waitForTimeout(1500);
    const art = await page.locator(".hero__art").evaluate((el) => {
      const box = el.getBoundingClientRect();
      const frame = el.querySelector(".app-frame").getBoundingClientRect();
      return {
        top: box.top,
        bottom: box.bottom,
        width: box.width,
        contains: frame.top >= box.top && frame.bottom <= box.bottom,
      };
    });
    assert.ok(
      art.top >= 84 && art.bottom <= height - 16 && art.width <= width / 2 && art.contains,
      JSON.stringify({ width, height, art })
    );
    checks++;
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mở menu" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Đóng menu" }).getAttribute("aria-expanded"),
    "true"
  );
  await page.keyboard.press("Escape");
  assert.equal(
    await page.getByRole("button", { name: "Mở menu" }).getAttribute("aria-expanded"),
    "false"
  );
  checks++;
  await page.locator("#hang-doi button").nth(1).click();
  assert.equal(await page.locator("#hang-doi button").nth(1).getAttribute("aria-pressed"), "true");
  assert.ok((await page.locator("#hang-doi").innerText()).includes("Khoảng 8 phút"));
  checks++;
  for (const route of ["login", "register"]) {
    await page.goto(origin + "/" + route);
    await page.locator("form").waitFor();
    assert.ok(await page.locator('input[type="email"]').count());
    checks++;
  }
  await page.goto(origin + "/dashboard");
  await page.waitForURL("**/login");
  checks++;
  await page.goto(origin + "/");
  assert.ok(
    await page
      .locator("main > section:not(:first-child)")
      .evaluateAll(
        (items) =>
          items.length === 4 && items.every((el) => getComputedStyle(el).borderTopWidth === "0px")
      )
  );
  await page.goto(origin + "/");
  await page.waitForFunction(() => window.ezLandingTaste?.version === 2);
  assert.equal(
    await page.locator("footer").evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(255, 255, 255)"
  );
  assert.equal(
    await page.locator("#hang-doi").evaluate((el) => getComputedStyle(el, "::before").content),
    "none"
  );
  for (const width of [1440, 1101, 1024, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/");
    await page.waitForTimeout(1400);
    const map = await page.locator("[class*='heroMap']").evaluate((el) => {
      const get = (name) => el.querySelector(`[class*='${name}']`).getBoundingClientRect();
      const summary = get("mapSummary");
      const disclaimer = el.querySelector("[class*=mapDisclaimer]")?.getBoundingClientRect() ?? {
        width: 0,
      };
      const pins = [...el.querySelectorAll("[class*='mapPin']")].map((pin) =>
        pin.getBoundingClientRect()
      );
      const status = el.querySelector("[class*='mapStatus']").getBoundingClientRect();
      const overlaps = (a, b) =>
        a.width > 0 &&
        b.width > 0 &&
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top;
      return pins.every(
        (pin) => !overlaps(pin, summary) && !overlaps(pin, disclaimer) && !overlaps(pin, status)
      );
    });
    assert.ok(map, `Map overlap at ${width}`);
    checks++;
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + "/");
  await page.keyboard.press("Tab");
  assert.ok(
    await page
      .getByRole("link", { name: "Bỏ qua điều hướng" })
      .evaluate((el) => el === document.activeElement)
  );
  const cta = page.locator(".hero").getByRole("link", { name: "Tạo tài khoản bệnh nhân" });
  await cta.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/register");
  await page.locator("form").waitFor();
  checks++;
  await page.goto(origin + "/");
  await page.waitForFunction(() => window.ezLandingTaste?.version === 2);
  await page.waitForTimeout(1200);
  const demoAction = page.locator("#hang-doi button").nth(1);
  await demoAction.hover();
  await page.waitForTimeout(180);
  const hoverTransform = await demoAction.evaluate((el) => getComputedStyle(el).transform);
  await page.mouse.down();
  await page.waitForTimeout(120);
  const pressTransform = await demoAction.evaluate((el) => getComputedStyle(el).transform);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  assert.notEqual(hoverTransform, "none");
  assert.notEqual(hoverTransform, pressTransform);
  checks++;
  await page.locator(".hero").getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL("**/login");
  await page.locator("form").waitFor();
  checks++;
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/");
    await page.waitForTimeout(1400);
    for (const id of ["hanh-trinh", "hang-doi", "ho-so"]) {
      if (width < 640) await page.getByRole("button", { name: "Mở menu" }).click();
      const nav = width < 640 ? page.locator("#landing-menu") : page.locator("header nav");
      await nav.locator(`a[href="#${id}"]`).click();
      await page.waitForTimeout(200);
      const position = await page.locator(`#${id}`).evaluate((el) => {
        const header = document.querySelector("header.nav").getBoundingClientRect();
        return {
          header: header.bottom,
          section: el.getBoundingClientRect().top,
          heading: el.querySelector("h2").getBoundingClientRect().top,
        };
      });
      assert.ok(
        Math.abs(position.section - position.header) <= 2 &&
          position.heading >= position.header + 12,
        JSON.stringify({ width, id, position })
      );
      checks++;
    }
  }
  const reducedContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const reducedPage = await reducedContext.newPage();
  reducedPage.on("pageerror", (e) => errors.push(e.message));
  await reducedPage.goto(origin + "/");
  await reducedPage.locator(".hero.is-entered").waitFor();
  await reducedPage.locator("#hang-doi").waitFor();
  assert.equal(await reducedPage.locator(".hero.is-entering").count(), 0);
  assert.equal(await reducedPage.locator(".mo-lc__stage").count(), 0);
  await reducedPage.locator("#hang-doi button").nth(2).click();
  assert.equal(
    await reducedPage
      .locator("[class*='demoUpdate']")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none"
  );
  assert.ok((await reducedPage.locator("#hang-doi").innerText()).includes("Khoảng 12 phút"));
  checks++;
  await reducedContext.close();
  const noJsContext = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJsContext.newPage();
  await noJsPage.goto(origin + "/");
  assert.ok(await noJsPage.locator("h1").isVisible());
  assert.equal(await noJsPage.locator("main > section").count(), 5);
  checks++;
  await noJsContext.close();
  assert.deepEqual(errors, []);
  process.stdout.write(JSON.stringify({ checks, errors, status: "PASS" }) + "\n");
} finally {
  await browser.close();
}
