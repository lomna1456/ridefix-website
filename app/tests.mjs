import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,raw_user_meta_data jsonb); create table public.profiles(id uuid primary key,full_name text,phone text); create table public.user_roles(user_id uuid,role text,unique(user_id,role)); create function auth.uid() returns uuid language sql as $$ select null::uuid $$;",
);
await db.exec(readFileSync("setup.sql", "utf8"));
await db.exec(readFileSync("whatsapp.sql", "utf8"));
await db.exec(readFileSync("catalogue.sql", "utf8"));
await db.exec("set role anon");
await assert.rejects(
  db.query("select public.ridefix_api('read')"),
  /permission denied/,
);
await db.exec("set role authenticated");
await assert.rejects(
  db.query("select * from ridefix.jobs"),
  /permission denied/,
);
await assert.rejects(
  db.query("select public.ridefix_api('read')"),
  /Sign in first/,
);
await db.exec("reset role");
let count = 0;
const transitions = {
  "Requested mechanic accept": "Accepted",
  "Accepted mechanic estimate": "Estimate ready",
  "Estimate ready customer approve": "Approved",
  "Approved mechanic start": "In repair",
  "In repair mechanic finish": "Completed",
};
for (const s of ["Requested", ...Object.values(transitions), "Cancelled"])
  for (const a of ["mechanic", "customer", "admin"])
    for (const op of [
      "accept",
      "estimate",
      "approve",
      "start",
      "finish",
      "cancel",
      "allow",
    ]) {
      const expected =
        op === "cancel" &&
        a !== "mechanic" &&
        ["Requested", "Accepted", "Estimate ready"].includes(s)
          ? "Cancelled"
          : (transitions[[s, a, op].join(" ")] ?? null);
      assert.equal(
        (
          await db.query("select ridefix.advance($1,$2,$3) as result", [
            s,
            a,
            op,
          ])
        ).rows[0].result,
        expected,
      );
      count++;
    }
console.log(count, "transition checks and 3 access checks passed");
await db.exec(
  "create or replace function auth.uid() returns uuid language sql as $$ select gen_random_uuid() $$; set role authenticated",
);
await db.exec(
  `reset role; create or replace function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`,
);
const ids = Array.from({ length: 5 }, () => crypto.randomUUID());
for (const [i, id] of ids.entries()) {
  await db.query("insert into auth.users values($1,$2)", [
    id,
    i === 1 || i === 4 ? { workshop: "Local shop", role: "admin" } : {},
  ]);
  await db.query(
    "insert into public.profiles values($1,'Test user','+919000000000')",
    [id],
  );
}
await db.query("insert into public.user_roles values($1,'admin')", [ids[2]]);
await db.exec("set role authenticated");
async function api(i, op = "read", p = {}) {
  await db.query("select set_config('test.uid',$1,false)", [ids[i]]);
  return (await db.query("select public.ridefix_api($1,$2) r", [op, p])).rows[0]
    .r;
}
for (let i = 0; i < 5; i++)
  assert.equal(
    (await api(i)).me.kind,
    ["customer", "mechanic", "admin", "customer", "mechanic"][i],
  );
await assert.rejects(api(0, "profile", { kind: "admin" }));
const b = {
  area: "Amar Colony",
  vehicle: "Scooty",
  model: "Test model",
  service: "General service",
  visit: new Date(Date.now() + 86400000).toISOString(),
  address: "Street 10, local",
};
await assert.rejects(api(0, "book", { ...b, area: "Elsewhere" }));
await assert.rejects(api(0, "book", { ...b, vehicle: "Car" }));
for (const service of ["Brake repair", "Battery help"])
  await assert.rejects(api(0, "book", { ...b, service }), /unavailable/);
const { id } = (await api(0, "book", b)).jobs[0];
await assert.rejects(api(2, "prepare_update", { id }));
await assert.rejects(api(3, "whatsapp", { id, enabled: "yes" }));
await api(0, "whatsapp", { id, enabled: "yes" });
await assert.rejects(api(1, "prepare_update", { id }));
await assert.rejects(api(0, "prepare_update", { id }));
const notice = await api(2, "prepare_update", { id });
assert.deepEqual(Object.keys(notice).sort(), [
  "id",
  "phone",
  "service",
  "state",
]);
assert.equal(notice.state, "Requested");
await api(0, "whatsapp", { id, enabled: "no" });
await assert.rejects(api(2, "prepare_update", { id }));
assert.equal((await api(1)).jobs, null);
await assert.rejects(api(1, "accept", { id }));
await assert.rejects(api(1, "allow", { id: ids[1] }));
for (let i of [1, 4]) await api(2, "allow", { id: ids[i] });
assert.equal((await api(1)).jobs[0].address, undefined);
assert.equal(
  (await api(1, "accept", { id })).jobs[0].address,
  b.address + ", Amar Colony",
);
await assert.rejects(api(4, "accept", { id }));
await api(1, "estimate", { id, quote: 501, detail: "General service" });
await assert.rejects(api(3, "approve", { id }));
await assert.rejects(api(1, "start", { id }));
await api(0, "approve", { id });
await api(1, "start", { id });
const j = (await api(1, "finish", { id })).jobs[0];
assert.equal(j.commission, 75.15);
assert.equal(j.address, undefined);
assert.equal((await api(2)).jobs[0].state, "Completed");
await assert.rejects(api(1, "finish", { id }));
console.log("Booking, access, privacy and commission tests passed");
const second = (await api(0, "book", { ...b, whatsapp: "yes" })).jobs.find(
  (x) => x.id !== id,
);
assert.equal(second.whatsapp, true);
await api(0, "cancel", { id: second.id });
assert.equal(
  (await api(2, "prepare_update", { id: second.id })).state,
  "Cancelled",
);
console.log("WhatsApp opt-in, revocation, status and access checks passed");
await db.exec(`reset role;create role service_role;create schema net;
create table net.http_request_queue(id int); create table net._http_response(id int); create table net.sent(body jsonb);
create function net.http_post(url text,body jsonb, timeout_milliseconds int) returns void language sql as $$ insert into net.sent values ($2) $$;`);
await db.exec(
  readFileSync("push/migration.sql", "utf8").replace(
    /^(create extension|select cron.schedule).*$/gm,
    "",
  ),
);
await db.exec("set role authenticated");
async function register(i) {
  await api(i);
  await db.query("select public.rf_device('on',$1)", [
    "https://fcm.googleapis.com/fcm/send/" + ids[i],
  ]);
}
await assert.rejects(register(0), /Staff only/);
await assert.rejects(
  db.query("select public.rf_keys(null)"),
  /permission denied/,
);
await register(1);
await register(2);
await assert.rejects(
  db.query("select public.rf_device('on','https://example.org')"),
);
await api(0, "book", b);
await db.exec("reset role");
const sent = (await db.query("select body from net.sent")).rows;
assert.equal(sent.length, 2);
for (const { body } of sent) {
  assert.deepEqual(Object.keys(body), ["ticket"]);
  const claim = async () =>
    (await db.query("select public.rf_claim($1) as item", [body.ticket]))
      .rows[0].item;
  const item = await claim();
  assert.ok(item.endpoint.endsWith(ids[1]) || item.endpoint.endsWith(ids[2]));
  assert.equal(await claim(), null);
  await db.query("select public.rf_finish($1,201)", [item.id]);
}
assert.equal(
  (await db.query("select * from ridefix.push_queue")).rows.length,
  0,
);
console.log("Push routing, privacy, authorization and replay checks passed");
await db.close();
