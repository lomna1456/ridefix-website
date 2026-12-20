import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const origin = "http://127.0.0.1:4174/";
const user = {
  id: crypto.randomUUID(),
  email: "pilot@example.invalid",
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: {},
};
const token = [
  "e30",
  Buffer.from(
    JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url"),
  "e30",
].join(".");
const hash =
  "#access_token=" +
  token +
  "&refresh_token=localtest&token_type=bearer&expires_in=3600&type=";
try {
  for (const width of [360, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 780 } });
    page.setDefaultTimeout(4000);
    const actions = [];
    await page.addInitScript(() => {
      window.Notification = { requestPermission: async () => "granted" };
      window.PushManager ||= class {};
      let active = null;
      const reg = {
        active: { scriptURL: location.origin + "/ridefix-sw.js" },
        pushManager: {
          subscribe: async () =>
            (active = {
              endpoint: "https://example.invalid/test",
              unsubscribe: async () => (active = null),
            }),
          getSubscription: async () => active,
        },
      };
      Object.defineProperty(navigator, "serviceWorker", {
        value: {
          getRegistration: async () => reg,
          register: async () => reg,
          ready: Promise.resolve(reg),
        },
      });
    });
    let recovered = false,
      updated = false,
      wa = "";
    const id = crypto.randomUUID();
    await page.route("https://wa.me/**", (r) => {
      wa = r.request().url();
      return r.fulfill({ body: "test" });
    });
    await page.route("https://*.supabase.co/**", async (r) => {
      const req = r.request(),
        url = new URL(req.url());
      let json = {};
      if (url.pathname.endsWith("/rf_device")) {
        actions.push(req.postDataJSON().action);
        json = actions.at(-1) !== "off";
      } else if (url.pathname.endsWith("/recover")) {
        assert.equal(url.searchParams.get("redirect_to"), origin);
        recovered = req.postDataJSON().email === user.email;
      } else if (url.pathname.endsWith("/user")) {
        if (req.method() === "PUT")
          updated = req.postDataJSON().password === "local-test-password";
        json = user;
      } else if (url.pathname.endsWith("/ridefix_api")) {
        json =
          req.postDataJSON().op === "prepare_update"
            ? {
                id,
                phone: "9000000000",
                state: "Estimate ready",
                service: "General service",
              }
            : {
                me: { kind: "admin", id: user.id },
                jobs: [
                  {
                    id,
                    whatsapp: true,
                    service: "General service",
                    state: "Requested",
                    address: "hidden address",
                    visit: new Date().toISOString(),
                  },
                ],
              };
      }
      await r.fulfill({ json });
    });
    await page.goto(origin);
    await page.locator(".signin").click();
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await page.locator("[name=email]").fill(user.email);
    await page.locator("dialog[open] .primary").click();
    await page.getByText(/If this email/).waitFor();
    assert(recovered);
    await page.goto(origin + "?reset" + hash + "recovery");
    await page.locator("input[name=repeat]").fill("mismatch");
    await page.locator("input[name=password]").fill("local-test-password");
    await page.locator("dialog[open] .primary").click();
    await page.getByText(/Passwords do not match/).waitFor();
    assert(!updated);
    await page.locator("input[name=repeat]").fill("local-test-password");
    await page.locator("dialog[open] .primary").click();
    await page.getByText(/Password updated/).waitFor();
    assert(updated);
    await page.goto(
      origin + "?expired#error=access_denied&error_code=otp_expired",
    );
    await page.getByText(/invalid or expired/).waitFor();
    await page.goto(origin + "?dashboard" + hash + "signup");
    await page.getByText("Turn on alerts", { exact: true }).click();
    await page.getByText("Test alert", { exact: true }).click();
    await page.getByText(/Test queued/).waitFor();
    await page.getByText("Turn off", { exact: true }).click();
    await page.getByText("Turn on alerts", { exact: true }).waitFor();
    assert.deepEqual(actions, ["on", "test", "off"]);
    await page.locator(".waButton").click();
    await page.waitForURL("https://wa.me/**");
    assert.equal(new URL(wa).pathname, "/919000000000");
    assert(new URL(wa).searchParams.get("text").includes("Estimate ready"));
    assert(!decodeURIComponent(wa).includes("hidden address"));
    console.log(width, "recovery and WhatsApp passed");
    await page.close();
  }
} finally {
  await browser.close();
}
