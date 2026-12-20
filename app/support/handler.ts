import { reply, site } from "./replies.ts";
type Config = Record<string, string | undefined>;
const enc = new TextEncoder();
const result = (status: number) => new Response(null, { status });
export async function handle(
  req: Request,
  env: Config,
  send: typeof fetch = fetch,
) {
  const {
    WA_VERIFY_TOKEN,
    WA_APP_SECRET,
    WA_PHONE_NUMBER_ID,
    WA_ACCESS_TOKEN,
    WA_GRAPH_VERSION,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  } = env;
  if (req.method === "GET") {
    if (!WA_VERIFY_TOKEN) return result(503);
    const q = new URL(req.url).searchParams;
    const challenge = q.get("hub.challenge");
    return q.get("hub.mode") === "subscribe" &&
      q.get("hub.verify_token") === WA_VERIFY_TOKEN &&
      challenge &&
      /^\d+$/.test(challenge)
      ? new Response(challenge)
      : result(403);
  }
  if (req.method !== "POST") return result(405);
  if (
    !WA_APP_SECRET ||
    !WA_PHONE_NUMBER_ID ||
    !WA_ACCESS_TOKEN ||
    !WA_GRAPH_VERSION ||
    !/^v\d+\.\d+$/.test(WA_GRAPH_VERSION) ||
    !/^\d+$/.test(WA_PHONE_NUMBER_ID) ||
    !SUPABASE_URL ||
    !SUPABASE_SERVICE_ROLE_KEY
  )
    return result(503);
  const sig = req.headers.get("x-hub-signature-256") || "";
  if (!/^sha256=[0-9a-f]{64}$/.test(sig)) return result(403);
  const body = await req.arrayBuffer();
  if (body.byteLength > 1048576) return result(413);
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(WA_APP_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signature = Uint8Array.from(sig.slice(7).match(/../g)!, (h) =>
    parseInt(h, 16),
  );
  if (!(await crypto.subtle.verify("HMAC", key, signature, body)))
    return result(403);
  let event;
  try {
    event = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return result(400);
  }
  if (
    event?.object !== "whatsapp_business_account" ||
    !Array.isArray(event.entry)
  )
    return result(400);
  const claim = async (d: string, release_claim = false) => {
    const r = await send(SUPABASE_URL + "/rest/v1/rpc/ridefix_wa_claim", {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ d, release_claim }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw Error("Receipt store unavailable");
    return (await r.json()) === true;
  };
  try {
    for (const entry of event.entry)
      for (const change of entry.changes ?? []) {
        const value = change.value;
        if (
          change.field !== "messages" ||
          value?.metadata?.phone_number_id !== WA_PHONE_NUMBER_ID
        )
          continue;
        for (const m of value.messages ?? []) {
          const age = Date.now() / 1000 - Number(m.timestamp);
          if (
            !m.id ||
            !/^\d{7,15}$/.test(m.from) ||
            !Number.isFinite(age) ||
            age < -300 ||
            age >= 86300 ||
            m.type === "system"
          )
            continue;
          const d = Array.from(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", enc.encode(m.id)),
            ),
            (n) => n.toString(16).padStart(2, "0"),
          ).join("");
          if (!(await claim(d))) continue;
          const answer =
            m.type === "text"
              ? reply(m.text?.body ?? "menu")
              : "Please send a text question or type MENU to see your options.";
          const r = await send(
            "https://graph.facebook.com/" +
              WA_GRAPH_VERSION +
              "/" +
              WA_PHONE_NUMBER_ID +
              "/messages",
            {
              method: "POST",
              headers: {
                Authorization: "Bearer " + WA_ACCESS_TOKEN,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                to: m.from,
                type: "text",
                text: {
                  preview_url: false,
                  body: answer + "\n\nRidefix: " + site,
                },
              }),
              signal: AbortSignal.timeout(9000),
            },
          );
          if (!r.ok) {
            await claim(d, true);
            return result(502);
          }
          await r.body?.cancel();
        }
      }
    return result(200);
  } catch {
    return result(503);
  }
}
