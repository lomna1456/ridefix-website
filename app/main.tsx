import {BookingAlerts, disable} from "./Alerts";
import { FAQ, Benefits, How } from "./Home";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  ArrowUpRight,
  Wrench,
  Droplet,
  Settings2,
  CircleDot,
  X,
  Menu,
  RefreshCw,
  MapPin,
  ChevronDown,
  UserRound,
  LogOut,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
const callback = new URLSearchParams(location.hash.slice(1));
const recoveryLink = callback.get("type") === "recovery";
let resetToken = recoveryLink ? callback.get("access_token") : null;
callback.delete("access_token");
callback.delete("refresh_token");
const brokenLink = callback.has("error") || callback.has("error_code");
if (brokenLink) history.replaceState(null, "", location.pathname);
const supa = createClient(
  import.meta.env.VITE_SUPABASE_URL ||
    "https://bgnqpftsslybiywuvbun.supabase.co",
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "sb_publishable_0TspVotLb_YMbeUlsnZPrw_TyDdbfjq",
);
const services = [
  ["General service", Settings2, "Checks and tune-ups"],
  ["Puncture repair", CircleDot, "Flat tyres and leaks"],
  ["Oil change", Droplet, "Engine oil replacement"],
  ["Other repair", Wrench, "Tell us what’s wrong"],
] as const;
type Person = {
  id: string;
  name: string;
  kind: string;
  approval: string;
  phone: string;
  workshop: string;
};
type Job = {
  id: string;
  vehicle: string;
  model?: string;
  visit: string;
  service: string;
  address?: string;
  notes?: string;
  state: string;
  client?: string;
  worker?: string;
  contact?: string;
  quote?: number;
  detail?: string;
  commission?: number;
  rate: number;
  whatsapp?: boolean;
};
type Data = { me?: Person; jobs?: Job[] | null; people?: Person[] | null };
type Fields = Record<string, string>;
const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
function Logo() {
  return (
    <a className="logo" href="#home" aria-label="Ridefix home">
      <svg width="39" height="34" viewBox="0 0 42 34" fill="#b8fa38">
        <path d="M9 2h22q13 0 7 12-3 6-11 7l8 11H23L13 17h10q5 0 6-4t-4-3H5Z M4 14h10L7 32H0Z" />
      </svg>
      Ridefix
    </a>
  );
}
function App() {
  const [page, go] = useState(""),
    [menu, toggle] = useState(false),
    [service, pick] = useState<string>(services[0][0]),
    [member, login] = useState(""),
    [data, set] = useState<Data>({}),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [info, say] = useState(""),
    [role, as] = useState("customer"),
    [draft, save] = useState<Fields>({});
  const resetting = useRef(false);
  const [pendingWA, setPendingWA] = useState<{
    id: string;
    checked: boolean;
  } | null>(null);
  function updateWA(id: string, checked: boolean) {
    run(async () => {
      setPendingWA({ id, checked });
      try {
        await request("whatsapp", { id, enabled: checked ? "yes" : "no" });
      } finally {
        setPendingWA(null);
      }
    });
  }
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const dialog = useRef<HTMLDialogElement>(null),
    identity = useRef(""),
    version = useRef(0);
  const { me } = data,
    jobs = data.jobs || [],
    admin = me?.kind === "admin",
    tech = me?.kind === "mechanic",
    customer = me?.kind === "customer";
  function open(next: string) {
    toggle(false);
    warn("");
    say("");
    go(next);
    if (next) dialog.current?.showModal();
    else dialog.current?.close();
    dialog.current?.scrollTo(0, 0);
  }
  function failure(e: unknown) {
    const msg = (e as Error)?.message || "Please try again";
    warn(
      /fetch|network|ridefix_api|schema cache/i.test(msg)
        ? "Ridefix could not connect. Check your connection or ask the team to verify Supabase setup."
        : msg,
    );
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    warn("");
    say("");
    try {
      await fn();
    } catch (e) {
      failure(e);
    } finally {
      lock(false);
    }
  }
  async function request(op: string, p: Fields = {}) {
    const n = ++version.current;
    const { data: result, error } = await supa.rpc("ridefix_api", { op, p });
    if (n !== version.current) return;
    if (error) throw error;
    set(result);
    return result as Data;
  }
  useEffect(() => {
    if (["#faq", "#services", "#how"].includes(location.hash)) {
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ behavior: "instant" });
    }
    const { data: listener } = supa.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id || "";
      if (
        event === "INITIAL_SESSION" &&
        (brokenLink || (recoveryLink && !session))
      ) {
        open("forgot");
        warn(
          "This email link is invalid or expired. Request a new password reset link.",
        );
        return;
      }
      if (
        recoveryLink &&
        session &&
        (event === "PASSWORD_RECOVERY" ||
          (event === "INITIAL_SESSION" && resetToken === session.access_token))
      ) {
        resetToken = null;
        resetting.current = true;
        identity.current = id;
        version.current++;
        login(id);
        set({});
        open("reset");
        return;
      }
      if (!id && event === "INITIAL_SESSION" && location.search === "?alerts") open("login");
      if (identity.current === id) return;
      resetting.current = false;
      identity.current = id;
      version.current++;
      login(id);
      set({});
      if (id) {
        const readingSection =
          event === "INITIAL_SESSION" &&
          ["#faq", "#services", "#how"].includes(location.hash);
        if (!readingSection) open("dashboard");
        setTimeout(() => {
          if (identity.current === id)
            request("read")
              .then((d) => {
                if (d && !d.me)
                  throw Error("Profile unavailable. Please contact Ridefix.");
                else if (d?.me?.kind === "customer" && draftRef.current.visit)
                  open("book");
              })
              .catch(failure);
        }, 0);
      } else {
        open("");
        save({});
        as("customer");
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (page !== "dashboard" || !me || busy) return;
    const id = setInterval(() => {
      if (!document.hidden)
        request("read")
          .then(() => warn(""))
          .catch(failure);
    }, 20000);
    return () => clearInterval(id);
  }, [page, me, busy]);
  function account() {
    open(member ? "dashboard" : "login");
  }
  function book(name?: string) {
    if (member && !customer) {
      account();
      return;
    }
    if (name) {
      pick(name);
      save({ ...draft, service: name });
    }
    open("book");
  }
  function join(kind: string) {
    if (member) return account();
    as(kind);
    open("signup");
  }
  const act = (op: string, id: string, more: Fields = {}) =>
    run(async () => {
      await request(op, { id, ...more });
      say("Dashboard updated.");
    });
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = Object.fromEntries(new FormData(e.currentTarget)) as Fields;
    run(async () => {
      if (page === "forgot") {
        const { error } = await supa.auth.resetPasswordForEmail(
          p.email.trim(),
          { redirectTo: location.origin + location.pathname },
        );
        if (error) throw error;
        open("login");
        say(
          "If this email is registered, a reset link is on its way. Check your inbox and spam folder.",
        );
        return;
      }
      if (page === "reset") {
        if (!resetting.current || !member)
          throw Error("Request a new reset link.");
        if (p.password !== p.repeat)
          throw Error("Passwords do not match. Please re-enter them.");
        const { data: current } = await supa.auth.getSession();
        if (current.session?.user.id !== member)
          throw Error("Session changed. Request a fresh link.");
        const { error } = await supa.auth.updateUser({ password: p.password });
        if (error) throw error;
        resetting.current = false;
        const result = await supa.auth.signOut();
        if (result.error) {
          open("dashboard");
          await request("read");
          say("Password updated. Please sign out manually.");
          return;
        }
        open("login");
        say("Password updated. Sign in with your new password.");
        return;
      }
      if (page === "login" || page === "signup") {
        if (location.protocol === "file:" || location.protocol === "content:")
          throw Error("Offline presentation. Open the hosted site to sign in.");
        const health = await supa.rpc("ridefix_ready");
        if (health.data !== true)
          throw Error(
            "Account access is unavailable. Check the connection and Ridefix database setup.",
          );
        const credentials = { email: p.email.trim(), password: p.password };
        const result =
          page === "signup"
            ? await supa.auth.signUp({
                ...credentials,
                options: {
                  data: {
                    full_name: p.name.trim(),
                    phone: "+91" + p.phone,
                    workshop: role === "mechanic" ? p.workshop.trim() : null,
                  },
                  emailRedirectTo: location.origin + location.pathname,
                },
              })
            : await supa.auth.signInWithPassword(credentials);
        if (result.error) throw result.error;
        if (!result.data.session) {
          open("login");
          say("Check your email to confirm your account, then sign in here.");
        }
      } else if (page === "book") {
        save(p);
        if (!member) {
          open("login");
          say("Sign in or create an account to finish your request.");
          return;
        }
        await request("book", {
          ...p,
          visit: new Date(p.visit + ":00+05:30").toISOString(),
        });
        save({});
        open("dashboard");
        say("Request sent. An approved mechanic can now accept it.");
      }
    });
  }
  const title: Fields = {
    forgot: "Reset password",
    reset: "New password",
    login: "Sign in",
    signup: role === "mechanic" ? "Join as a mechanic" : "Create an account",
    book: "Book a mechanic",

    dashboard: me ? me.kind + " dashboard" : "Your account",
  };
  const tabs = (
    <>
      <a href="#services">Services</a>
      <a href="#how">How it works</a>
      <a href="#faq">FAQ</a>
      <button onClick={() => join("mechanic")}>Become a mechanic</button>
    </>
  );
  const ready = tech && me.approval === "approved";
  function sendUpdate(id: string) {
    run(async () => {
      const { data, error } = await supa.rpc("ridefix_api", {
        op: "prepare_update",
        p: { id },
      });
      if (error) throw error;
      if (!/^[6-9][0-9]{9}$/.test(data.phone) || data.id !== id)
        throw Error("Check the customer number.");
      const text =
        "Ridefix · Booking #" +
        id.slice(0, 8).toUpperCase() +
        "\n" +
        data.service +
        " · " +
        data.state +
        "\n" +
        (data.state === "Estimate ready"
          ? "Review your estimate in your dashboard."
          : "Open your dashboard for details.") +
        "\nhttps://lomna1456.github.io/ridefix-website/";
      const url =
        "https://wa.me/91" + data.phone + "?text=" + encodeURIComponent(text);
      location.assign(url);
    });
  }
  function card(j: Job) {
    const early = ["Requested", "Accepted", "Estimate ready"].includes(j.state);
    return (
      <article key={j.id}>
        <div className="row">
          <b>{j.service}</b>
          <small>{j.state}</small>
        </div>
        <p>
          {j.vehicle} {j.model} ·{" "}
          {new Date(j.visit).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
        {customer && (
          <label className="waChoice">
            <input
              type="checkbox"
              checked={
                pendingWA?.id === j.id ? pendingWA.checked : !!j.whatsapp
              }
              onChange={(e) => updateWA(j.id, e.currentTarget.checked)}
            />
            <span>WhatsApp updates for this booking</span>
            <span className="choiceState" aria-hidden="true" />
          </label>
        )}
        {admin &&
          (j.whatsapp ? (
            <>
              <button className="waButton" onClick={() => sendUpdate(j.id)}>
                Message customer on WhatsApp <ArrowUpRight size={16} />
              </button>
              <p>Review the status update and tap Send in WhatsApp.</p>
            </>
          ) : (
            <p>WhatsApp updates off</p>
          ))}
        {j.address && <p>{j.address}</p>}
        {j.notes && <p>{j.notes}</p>}
        {j.client && !customer && <p>Customer · {j.client}</p>}
        {j.worker && !tech && <p>Mechanic · {j.worker}</p>}
        {j.contact && (
          <a className="underline" href={"tel:+91" + j.contact}>
            {j.contact}
          </a>
        )}
        {j.quote && (
          <p>
            <b>Estimate {money(j.quote)}</b> · {j.detail}
          </p>
        )}
        {!customer && j.commission != null && (
          <p>
            Commission ({j.rate * 100}%) · {money(j.commission)}
          </p>
        )}
        {ready && j.state === "Accepted" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "estimate",
                j.id,
                Object.fromEntries(new FormData(e.currentTarget)) as Fields,
              );
            }}
          >
            <label>
              Parts and labour
              <input name="detail" required minLength={3} maxLength={400} />
            </label>
            <label>
              Total estimate (₹)
              <input required type="number" min="1" max="100000" name="quote" />
            </label>
            <button className="primary">Send estimate</button>
          </form>
        )}
        <div className="flex gap-2 flex-wrap">
          {ready && j.state === "Requested" && (
            <button className="primary" onClick={() => act("accept", j.id)}>
              Accept job
            </button>
          )}
          {customer && j.state === "Estimate ready" && (
            <button className="primary" onClick={() => act("approve", j.id)}>
              Approve {money(j.quote!)}
            </button>
          )}
          {ready && j.state === "Approved" && (
            <button className="primary" onClick={() => act("start", j.id)}>
              Start repair
            </button>
          )}
          {ready && j.state === "In repair" && (
            <button
              className="primary"
              onClick={() => {
                if (confirm("Mark repair complete and record commission?"))
                  act("finish", j.id);
              }}
            >
              Complete repair
            </button>
          )}
          {(customer || admin) && early && (
            <button
              className="outlineBtn"
              onClick={() => {
                if (confirm("Cancel this booking?")) act("cancel", j.id);
              }}
            >
              Cancel booking
            </button>
          )}
        </div>
      </article>
    );
  }
  return (
    <div id="home">
      <div className="night mast">
        <header className="wrap row">
          <Logo />
          <nav aria-label="Main">{tabs}</nav>
          <div className="flex items-center gap-4">
            <button className="signin" onClick={account}>
              <UserRound size={17} />
              {member ? "Dashboard" : "Sign in"}
            </button>
            <button
              aria-label="Menu"
              aria-expanded={menu}
              className="md:hidden"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        {menu && (
          <div className="mobile" onClick={() => toggle(false)}>
            {tabs}
          </div>
        )}
        <main className="wrap hero">
          <div className="copy">
            <div className="tag">
              <MapPin size={16} /> Serving Amar Colony
            </div>
            <h1>
              Bike & scooty
              <br />
              repair at your
              <br />
              <em>doorstep.</em>
            </h1>
            <p>
              From a flat tyre to a full service, book a local mechanic to fix
              your ride at home.
            </p>
            <div className="flex gap-6 items-center">
              <button className="primary" onClick={() => book()}>
                Book a mechanic <ArrowRight size={19} />
              </button>
              <a className="more" href="#services">
                View services <ChevronDown size={16} />
              </a>
            </div>
          </div>
          <img
            className="ride"
            fetchPriority="high"
            src="./splendor-ntorq.webp"
            alt="Black Hero Splendor Plus and red TVS NTORQ 125"
          />
        </main>
      </div>
      <Benefits />
      <section className="wrap" id="services">
        <div className="tag">
          <i />
          Our services
        </div>
        <div className="catalogHead">
          <h2>What needs fixing?</h2>
          <p>Select a service to start your booking.</p>
        </div>
        <div className="catalog">
          {services.map(([name, Icon, desc]) => (
            <button className="service" key={name} onClick={() => book(name)}>
              <span className="part">
                <Icon size={28} strokeWidth={1.7} />
              </span>
              <div>
                <strong>{name}</strong>
                <p>{desc}</p>
              </div>
              <ArrowUpRight className="serviceArrow" size={19} />
            </button>
          ))}
        </div>
      </section>
      <How book={() => book()} />
      <FAQ />
      <footer className="night">
        <div className="wrap">
          <div className="footMain">
            <Logo />
            <div className="footLinks">
              <a href="#services">Services</a>
              <a href="#how">How it works</a>
              <a href="#faq">FAQ</a>
            </div>
            <button className="more" onClick={() => join("mechanic")}>
              Become a mechanic <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="footEnd">
            <span>© {new Date().getFullYear()} Ridefix</span>
            <span>
              <MapPin size={14} />
              Amar Colony
            </span>
          </div>
        </div>
      </footer>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (page === "reset") e.preventDefault();
          else open("");
        }}
        aria-label={title[page]}
      >
        <div className="row mb-4">
          <h3>{title[page]}</h3>
          {page !== "reset" && (
            <button aria-label="Close" onClick={() => open("")}>
              <X />
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {info && <p role="status">{info}</p>}
        <fieldset disabled={busy}>
          {page === "dashboard" ? (
            <>
              <div className="row">
                <b>{me?.name}</b>
                <button
                  aria-label="Refresh"
                  onClick={() =>
                    run(async () => {
                      const d = await request("read");
                      if (d && !d.me)
                        throw Error(
                          "Profile unavailable. Please contact Ridefix.",
                        );
                      else if (d?.me?.kind === "customer" && draft.visit)
                        open("book");
                    })
                  }
                >
                  <RefreshCw size={19} />
                </button>
                <button
                  className="more"
                  onClick={() =>
                    run(async () => {
                      if(admin || ready) await disable(supa).catch(()=>{});
                      const { error } = await supa.auth.signOut({
                        scope: "local",
                      });
                      if (error) throw error;
                    })
                  }
                >
                  Sign out <LogOut size={16} />
                </button>
              </div>
              {(admin || ready) && <BookingAlerts key={me.id} client={supa} />}
              {customer && (
                <button className="primary" onClick={() => book()}>
                  {draft.visit ? "Continue booking" : "Book a mechanic"}{" "}
                  <ArrowRight size={18} />
                </button>
              )}
              {tech && !ready && (
                <p>
                  Application {me.approval}. Only approved mechanics can accept
                  jobs.
                </p>
              )}
              {admin && (
                <>
                  <strong>Mechanic applications</strong>
                  {!data.people?.length && <p>No applications yet.</p>}
                  {data.people?.map((t) => (
                    <article key={t.id}>
                      <b>
                        {t.name} · {t.approval}
                      </b>
                      <p>
                        {t.workshop} · {t.phone}
                      </p>
                      {t.approval === "pending" && (
                        <div className="flex gap-3">
                          <button
                            className="primary"
                            onClick={() => act("allow", t.id)}
                          >
                            Approve
                          </button>
                          <button onClick={() => act("decline", t.id)}>
                            Decline
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </>
              )}
              {(admin || ready) && (
                <article>
                  Commission recorded ·{" "}
                  <b>
                    {money(jobs.reduce((v, j) => v + (j.commission || 0), 0))}
                  </b>
                  <p>See completed repairs for individual amounts.</p>
                </article>
              )}
              {ready && (
                <>
                  <strong>Available requests</strong>
                  {jobs.filter((j) => j.state === "Requested").map(card)}
                  {!jobs.some((j) => j.state === "Requested") && (
                    <p>No open requests.</p>
                  )}
                </>
              )}
              {(admin || ready || customer) && (
                <>
                  <strong>
                    {admin ? "All bookings" : ready ? "My jobs" : "My bookings"}
                  </strong>
                  {jobs
                    .filter((j) => !tech || j.state !== "Requested")
                    .map(card)}
                  {!jobs.some((j) => !tech || j.state !== "Requested") && (
                    <p>No bookings yet.</p>
                  )}
                </>
              )}
            </>
          ) : (
            <form key={page} onSubmit={submit}>
              {page === "forgot" && (
                <>
                  <p>
                    Enter the email you used for Ridefix. We’ll send a link to
                    choose a new password.
                  </p>
                  <label>
                    Email
                    <input
                      type="email"
                      autoComplete="email"
                      name="email"
                      required
                    />
                  </label>
                  <button className="primary">
                    Send reset link <ArrowRight size={18} />
                  </button>
                  <button type="button" onClick={() => open("login")}>
                    Back to sign in
                  </button>
                </>
              )}
              {page === "reset" && (
                <>
                  <label>
                    New password
                    <input
                      autoComplete="new-password"
                      type="password"
                      name="password"
                      required
                      minLength={8}
                      placeholder="At least 8 characters"
                    />
                  </label>
                  <label>
                    Confirm new password
                    <input
                      autoComplete="new-password"
                      type="password"
                      name="repeat"
                      required
                      minLength={8}
                    />
                  </label>
                  <button className="primary">Update password</button>
                  <button
                    type="button"
                    onClick={() =>
                      run(async () => {
                      if(admin || ready) await disable(supa).catch(()=>{});
                        const { error } = await supa.auth.signOut({
                          scope: "local",
                        });
                        if (error) throw error;
                        open("login");
                      })
                    }
                  >
                    Cancel and sign out
                  </button>
                </>
              )}
              {(page === "login" || page === "signup") && (
                <>
                  {page === "signup" && (
                    <>
                      {" "}
                      <label>
                        Account type
                        <select
                          value={role}
                          onChange={(e) => as(e.target.value)}
                        >
                          <option value="customer">Customer</option>
                          <option value="mechanic">Mechanic</option>
                        </select>
                      </label>
                      <label>
                        Full name
                        <input
                          name="name"
                          minLength={2}
                          maxLength={70}
                          required
                        />
                      </label>
                      <label>
                        Mobile number
                        <input
                          name="phone"
                          inputMode="tel"
                          pattern="[6-9][0-9]{9}"
                          placeholder="10 digits"
                          required
                        />
                      </label>
                      {role === "mechanic" && (
                        <label>
                          Workshop name · Amar Colony service
                          <input
                            name="workshop"
                            required
                            minLength={2}
                            maxLength={120}
                          />
                        </label>
                      )}
                      <p>
                        {role === "mechanic" && (
                          <b>
                            Ridefix records a 15% commission on completed
                            repairs in Amar Colony.{" "}
                          </b>
                        )}
                        Your contact details are shared with the team and your
                        assigned service partner or customer.
                      </p>
                    </>
                  )}
                  <label>
                    Email
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      autoComplete={
                        page === "login" ? "current-password" : "new-password"
                      }
                      name="password"
                      placeholder={
                        page === "signup"
                          ? "At least 8 characters"
                          : "Your password"
                      }
                      required
                      minLength={page === "login" ? 1 : 8}
                    />
                  </label>
                  <button className="primary">
                    {page === "signup" ? "Create account" : "Sign in"}{" "}
                    <ArrowRight size={18} />
                  </button>
                  {page === "login" && (
                    <button
                      type="button"
                      className="font-bold underline"
                      onClick={() => open("forgot")}
                    >
                      Forgot password?
                    </button>
                  )}
                  {page === "login" ? (
                    <button type="button" onClick={() => join("customer")}>
                      New here? <b>Create account</b>
                    </button>
                  ) : (
                    <button type="button" onClick={() => open("login")}>
                      Already registered? <b>Sign in</b>
                    </button>
                  )}
                </>
              )}
              {page === "book" && (
                <>
                  <label>
                    Service
                    <select
                      name="service"
                      defaultValue={draft.service || service}
                    >
                      {services.map(([s]) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      Vehicle
                      <select name="vehicle" defaultValue={draft.vehicle}>
                        <option>Bike</option>
                        <option>Scooty</option>
                      </select>
                    </label>
                    <label>
                      Make & model
                      <input
                        name="model"
                        required
                        minLength={2}
                        maxLength={70}
                        defaultValue={draft.model}
                      />
                    </label>
                  </div>
                  <label>
                    Preferred visit · India time
                    <input
                      type="datetime-local"
                      name="visit"
                      required
                      defaultValue={draft.visit}
                      min={new Date(Date.now() - -330 * 60000 + 60000)
                        .toISOString()
                        .slice(0, 16)}
                    />
                  </label>
                  <label>
                    House number, street and landmark
                    <input
                      name="address"
                      required
                      minLength={8}
                      maxLength={235}
                      defaultValue={draft.address}
                    />
                  </label>
                  <label>
                    Repair notes (optional)
                    <textarea
                      name="notes"
                      maxLength={350}
                      defaultValue={draft.notes}
                    />
                  </label>
                  <label className="waChoice">
                    <input
                      type="checkbox"
                      required
                      name="area"
                      value="Amar Colony"
                      defaultChecked={draft.area === "Amar Colony"}
                    />{" "}
                    My address is in Amar Colony
                  </label>
                  <label className="waChoice">
                    <input
                      type="checkbox"
                      name="whatsapp"
                      value="yes"
                      defaultChecked={draft.whatsapp === "yes"}
                    />
                    <span>
                      WhatsApp updates{" "}
                      <span className="choiceHint">
                        Optional · Send booking updates to my registered number
                      </span>
                    </span>
                    <span className="choiceState" aria-hidden="true" />
                  </label>
                  <p>
                    Amar Colony only. Your visit depends on mechanic
                    availability. Review the estimate before repairs begin.
                  </p>
                  <button className="primary">
                    {member ? "Send booking request" : "Continue to sign in"}{" "}
                    <ArrowRight size={18} />
                  </button>
                </>
              )}
            </form>
          )}
        </fieldset>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
