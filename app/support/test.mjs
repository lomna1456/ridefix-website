import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { reply, topics } from "./replies.ts";
import { handle } from "./handler.ts";
for (const [i, label] of topics.entries())
  assert.equal(reply(label), reply(String(i + 1)));
assert.match(reply("battery repair"), /don’t offer/);
assert.match(reply("Cancel my booking"), /cancel/);
assert.match(reply("kitna paisa"), /estimate/);
const env = {
  WA_APP_SECRET: "test",
  WA_PHONE_NUMBER_ID: "123",
  WA_VERIFY_TOKEN: "verify",
  WA_GRAPH_VERSION: "v25.0",
  WA_ACCESS_TOKEN: "local",
  SUPABASE_URL: "https://local.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "test",
};
const url = "https://local.invalid/";
assert.equal((await handle(new Request(url), {})).status, 503);
assert.equal(
  await (
    await handle(
      new Request(
        url + "?hub.mode=subscribe&hub.verify_token=verify&hub.challenge=123",
      ),
      env,
    )
  ).text(),
  "123",
);
const db = new Set(),
  out = [];
async function fake(url, init) {
  const p = JSON.parse(init.body);
  if (url.includes("/rpc/")) {
    if (p.release_claim) return Response.json(db.delete(p.d));
    if (db.has(p.d)) return Response.json(false);
    db.add(p.d);
    return Response.json(true);
  }
  out.push(p);
  return Response.json({});
}
const message = {
  timestamp: Math.floor(Date.now() / 1000),
  from: "919000000000",
  type: "text",
  text: { body: "How do I book?" },
  id: "one",
};
async function post(messages, key = "test", id = "123") {
  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: { metadata: { phone_number_id: id }, messages },
          },
        ],
      },
    ],
  });
  return (
    await handle(
      new Request(url, {
        method: "POST",
        body,
        headers: {
          "x-hub-signature-256":
            "sha256=" + createHmac("sha256", key).update(body).digest("hex"),
        },
      }),
      env,
      fake,
    )
  ).status;
}
assert.equal(await post([message], "wrong"), 403);
assert.equal(await post([message], "test", "124"), 200);
assert.equal(await post(undefined), 200);
assert.equal(await post([{ ...message, timestamp: 1 }]), 200);
assert.equal(out.length, 0);
assert.equal(await post([message]), 200);
assert.equal(await post([message]), 200);
assert.equal(out.length, 1);
assert.match(out[0].text.body, /General service/);
assert.equal(out[0].to, message.from);
console.log(
  "Support topics, signature, verification, routing, expiry and duplicate checks passed without external messages.",
);
