import {
  SignJWT,
  exportJWK,
  generateKeyPair,
  importJWK,
  base64url,
} from "npm:jose@6.1.3";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function rpc(name: string, args: object) {
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: service,
      Authorization: "Bearer " + service,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw Error("RPC failed");
  if (r.status !== 204) return r.json();
}
async function keys() {
  const current = await rpc("rf_keys", { seed: null });
  if (current) return current;
  const { privateKey, publicKey } = await generateKeyPair("ES256", {
    extractable: true,
  });
  return rpc("rf_keys", {
    seed: {
      private: await exportJWK(privateKey),
      public: base64url.encode(
        new Uint8Array(await crypto.subtle.exportKey("raw", publicKey)),
      ),
    },
  });
}
Deno.serve(async (request) => {
  try {
    if (request.method === "GET")
      return Response.json(
        { publicKey: (await keys()).public },
        { headers: { "Access-Control-Allow-Origin": "*" } },
      );
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const { ticket } = await request.json();
    if (
      typeof ticket !== "string" ||
      !/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(
        ticket,
      )
    )
      return new Response(null, { status: 400 });
    const item = await rpc("rf_claim", { t: ticket });
    if (!item) return new Response(null, { status: 403 });
    const url = new URL(item.endpoint);
    if (
      url.protocol !== "https:" ||
      ![
        "fcm.googleapis.com",
        "web.push.apple.com",
        "updates.push.services.mozilla.com",
      ].includes(url.host)
    )
      throw Error("Invalid endpoint");
    const key = await keys();
    const token = await new SignJWT({
      sub: "https://lomna1456.github.io/ridefix-website/",
    })
      .setProtectedHeader({ alg: "ES256", typ: "JWT" })
      .setAudience(url.origin)
      .setExpirationTime("1h")
      .sign(await importJWK(key.private, "ES256"));
    // A payload-free push never carries customer or booking data.
    const result = await fetch(url, {
      method: "POST",
      redirect: "error",
      body: new Uint8Array(0),
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "vapid t=" + token + ", k=" + key.public,
        TTL: "900",
        Urgency: "high",
      },
    });
    await result.body?.cancel();
    await rpc("rf_finish", { q: item.id, code: result.status });
    return new Response(null, { status: result.ok ? 204 : 502 });
  } catch {
    return new Response(null, { status: 500 });
  }
});
