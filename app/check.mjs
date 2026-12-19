import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [360, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    page.setDefaultTimeout(5000);
    page.on("pageerror", console.error);
    await page.goto(process.argv[2] || "http://localhost:4173");
    await page.waitForSelector("h1");
    assert(
      await page.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector(".ride").naturalWidth > 0,
      ),
    );
    assert.equal(await page.locator(".service").count(), 6);
    await page.locator(".service").nth(2).click();
    assert.equal(
      await page.locator("[name=service]").inputValue(),
      "Battery help",
    );
    await page.locator("[name=model]").fill("Test model");
    await page.locator("[name=visit]").fill("2028-12-19T18:20");
    await page.locator("[name=address]").fill("Test street");
    await page.locator("[name=area]").check();
    await page.locator("dialog .primary").click();
    await page.getByText("New here?", { exact: false }).click();
    assert(await page.locator("[name=phone]").isVisible());
    await page.locator("dialog select").selectOption("mechanic");
    assert(await page.locator("[name=workshop]").isVisible());
    console.log(width, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
