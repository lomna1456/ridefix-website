import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  ArrowUpRight,
  Wrench,
  Disc3,
  BatteryCharging,
  Droplet,
  Settings2,
  CircleDot,
  X,
  Menu,
  RefreshCw,
  ShieldCheck,
  ClipboardCheck,
  MapPin,
  ChevronDown,
  UserRound,
  LogOut,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
const supa = createClient(
  import.meta.env.VITE_SUPABASE_URL ||
    "https://bgnqpftsslybiywuvbun.supabase.co",
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "sb_publishable_0TspVotLb_YMbeUlsnZPrw_TyDdbfjq",
);
const services = [
  ["General service", Settings2, "Routine checks and tune-ups"],
  ["Puncture repair", CircleDot, "Flat tyres and air leaks"],
  ["Battery help", BatteryCharging, "Starting and charging issues"],
  ["Brake repair", Disc3, "Brake pads and adjustment"],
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
    const { data: listener } = supa.auth.onAuthStateChange((_, session) => {
      const id = session?.user.id || "";
      if (identity.current === id) return;
      identity.current = id;
      version.current++;
      login(id);
      set({});
      if (id) {
        open("dashboard");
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
    login: "Sign in",
    signup: role === "mechanic" ? "Join as a mechanic" : "Create an account",
    book: "Book a mechanic",

    dashboard: me ? me.kind + " dashboard" : "Your account",
  };
  const tabs = (
    <>
      <a href="#services">Services</a>
      <a href="#how">How it works</a>
      <button onClick={() => join("mechanic")}>Become a mechanic</button>
    </>
  );
  const ready = tech && me.approval === "approved";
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
      <div className="night">
        <header className="wrap row">
          <Logo />
          <nav>{tabs}</nav>
          <div className="flex items-center gap-4">
            <button className="signin" onClick={account}>
              <UserRound size={17} />
              {member ? "Dashboard" : "Sign in"}
            </button>
            <button
              aria-label="Menu"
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
              <i /> Amar Colony · Two-wheeler care
            </div>
            <h1>
              Bike & scooty
              <br />
              repair at your
              <br />
              <em>doorstep.</em>
            </h1>
            <p>
              Book a local mechanic, approve the estimate and get your ride
              fixed right at home.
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
            src="./ride.webp"
            alt="Black street bike and white scooty"
          />
        </main>
      </div>
      <section className="wrap" id="services">
        <div className="tag">
          <i />
          Service catalogue
        </div>
        <h2>What needs fixing?</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
          {services.map(([name, Icon, desc]) => (
            <button className="service" key={name} onClick={() => book(name)}>
              <div className="row">
                <span>
                  <Icon />
                </span>
                <ArrowUpRight size={19} />
              </div>
              <strong>{name}</strong>
              <p>{desc}</p>
            </button>
          ))}
        </div>
      </section>
      <div className="bg-slate-50">
        <section className="wrap" id="how">
          <h2>How it works</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {(
              [
                [
                  MapPin,
                  "Request a visit",
                  "Choose a service and share your preferred time and address.",
                ],
                [
                  ClipboardCheck,
                  "Review the estimate",
                  "Once a mechanic accepts, review their quote in your dashboard.",
                ],
                [
                  ShieldCheck,
                  "Get your ride fixed",
                  "Approve the work before repairs start. Pay the mechanic directly after the job.",
                ],
              ] as const
            ).map(([Icon, name, desc]) => (
              <div key={name}>
                <Icon />
                <strong>{name}</strong>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <footer className="night">
        <div className="wrap row">
          <Logo />
          <button className="more" onClick={() => join("mechanic")}>
            Become a mechanic <ArrowUpRight size={18} />
          </button>
        </div>
      </footer>
      <dialog ref={dialog} onCancel={() => open("")} aria-label={title[page]}>
        <div className="row mb-4">
          <h3>{title[page]}</h3>
          <button aria-label="Close" onClick={() => open("")}>
            <X />
          </button>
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
                  <label>
                    <input
                      type="checkbox"
                      style={{
                        width: "auto",
                        height: "auto",
                        display: "inline",
                      }}
                      required
                      name="area"
                      value="Amar Colony"
                      defaultChecked={draft.area === "Amar Colony"}
                    />{" "}
                    My address is in Amar Colony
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
