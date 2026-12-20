import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
const supported = () =>
  "serviceWorker" in navigator &&
  "Notification" in window &&
  "PushManager" in window;
async function current() {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration("./");
  if (
    reg?.active?.scriptURL === new URL("./ridefix-sw.js", document.baseURI).href
  )
    return reg.pushManager.getSubscription();
}
async function device(
  client: SupabaseClient,
  action: string,
  sub: PushSubscription,
) {
  const { data, error } = await client.rpc("rf_device", {
    action,
    device: sub.endpoint,
  });
  if (error) throw error;
  return Boolean(data);
}
export async function disable(client: SupabaseClient) {
  const sub = await current();
  if (sub) {
    try {
      await device(client, "off", sub);
    } finally {
      await sub.unsubscribe();
    }
  }
}
export function BookingAlerts({ client }: { client: SupabaseClient }) {
  const [on, setOn] = useState(false),
    [busy, setBusy] = useState(true),
    [msg, say] = useState("");
  useEffect(() => {
    let active = true;
    current()
      .then(async (sub) => sub && (await device(client, "status", sub)))
      .then((value) => {
        if (active) setOn(!!value);
      })
      .catch(() => {
        if (active) say("Could not check alert settings.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [client]);
  async function change(action: string) {
    setBusy(true);
    say("");
    try {
      if (action === "off") {
        await disable(client);
        setOn(false);
        return;
      }
      if (action === "test") {
        const sub = await current();
        if (!sub || !(await device(client, "test", sub))) {
          setOn(false);
          throw Error();
        }
        say("Test queued. Look for a Ridefix notification on this phone.");
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        say(
          "Allow notifications for this site in Chrome settings, then try again.",
        );
        return;
      }
      await navigator.serviceWorker.register("./ridefix-sw.js", {
        scope: "./",
      });
      const reg = await navigator.serviceWorker.ready;
      const res = await fetch(
        "https://bgnqpftsslybiywuvbun.supabase.co/functions/v1/ridefix-alerts",
      );
      if (!res.ok) throw Error();
      const { publicKey } = await res.json();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      });
      if (!(await device(client, "on", sub))) throw Error();
      setOn(true);
      say("Alerts enabled on this device. Send a test to check delivery.");
    } catch {
      say(
        "Could not update alerts. Check your connection and browser permissions, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rf-alerts">
      <strong>Booking alerts {on ? "· On" : ""}</strong>
      <p>
        {supported()
          ? "Get a browser notification for each new booking on this device."
          : "Open Ridefix in Chrome on Android to enable booking alerts."}
      </p>
      {supported() && (
        <div>
          {on && (
            <button
              type="button"
              disabled={busy}
              onClick={() => change("test")}
            >
              Test alert
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => change(on ? "off" : "on")}
          >
            {on ? "Turn off" : "Turn on alerts"}
          </button>
        </div>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
