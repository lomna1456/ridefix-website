import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [360, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 820 },
      hasTouch: true,
      isMobile: width < 500,
    });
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
    assert.equal(await page.locator(".service").count(), 4);
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (width < 768) await page.getByRole("button", { name: "Menu" }).tap();
    await page
      .locator(width < 768 ? ".mobile a[href='#faq']" : "nav a[href='#faq']")
      .tap();
    await page.waitForURL("**/#faq");
    assert.equal(await page.locator("details").count(), 8);
    for (const q of await page.locator("summary").all()) {
      await q.tap();
      assert(await q.locator("..").locator("p").isVisible());
      await q.press("Enter");
      assert(!(await q.locator("..").locator("p").isVisible()));
    }
    await page.locator(".helper").tap();
    await page.getByRole("button", { name: "Repair costs" }).tap();
    assert((await page.locator(".thread").innerText()).includes("estimate"));
    await page.getByLabel("Your question").fill("Where do you operate?");
    await page.getByLabel("Ask question").tap();
    assert((await page.locator(".thread").innerText()).includes("Amar Colony"));
    await page.getByLabel("Close help").tap();
    await page.reload();
    await page.waitForSelector("#faq");
    assert(
      await page
        .locator("#faq")
        .evaluate((el) => el.getBoundingClientRect().top < innerHeight),
    );
    await page.locator(".service").nth(2).click();
    assert.equal(
      await page.locator("[name=service]").inputValue(),
      "Oil change",
    );
    assert.deepEqual(
      await page.locator("[name=service] option").allTextContents(),
      ["General service", "Puncture repair", "Oil change", "Other repair"],
    );
    await page.locator("[name=model]").fill("Test model");
    await page.locator("[name=visit]").fill("2028-12-19T18:20");
    await page.locator("[name=address]").fill("Test street");
    for (const name of ["whatsapp", "area"]) {
      const box = page.locator("input[name=" + name + "]");
      await box.scrollIntoViewIfNeeded();
      assert.equal(await box.isChecked(), false);
      const appearance = await box.evaluate(
        (el) => getComputedStyle(el).appearance,
      );
      const before = await box.screenshot();
      await box.tap();
      assert(await box.isChecked());
      const after = await box.screenshot();
      console.log(name, appearance, "visible change", !before.equals(after));
      assert(!before.equals(after));
      assert.notEqual(appearance, "none");
      for (let i = 0; i < 6; i++) {
        await box.locator("..").tap();
        assert.equal(await box.isChecked(), i % 2 === 1);
        assert.equal(
          await box.evaluate((el) => new FormData(el.form).has(el.name)),
          i % 2 === 1,
        );
        assert.equal(
          await page.locator("[name=model]").inputValue(),
          "Test model",
        );
      }
    }
    await page.locator("dialog[open] .primary").click();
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
