import Help from "./Help";
import {
  Plus,
  MapPin,
  ArrowUp,
  ArrowRight,
  ClipboardCheck,
  Wrench,
  ShieldCheck,
  Wallet,
  CalendarClock,
} from "lucide-react";
const answers = [
  [
    "Where does Ridefix offer doorstep repairs?",
    "We currently serve Amar Colony only. Choose a bike or scooty service, then enter your house number, street and a nearby landmark so the mechanic can find you.",
  ],
  [
    "What if I don’t know what’s wrong?",
    "Choose “Other repair” and describe what you notice in the repair notes. For example, tell us if your bike makes a rattling sound and when you hear it. We’ll need to check whether the job can be done at your doorstep.",
  ],
  [
    "When is my visit confirmed?",
    "“Requested” means we’ve received your preferred time. When a mechanic accepts the job, your dashboard shows “Accepted”. Use the phone number there to confirm the arrival time.",
  ],
  [
    "How much will the repair cost?",
    "Your mechanic sends an estimate with parts and labour details. Open your dashboard to review the amount. Repairs start only after you approve it.",
  ],
  [
    "Can I cancel a booking?",
    "Yes. Open your dashboard and select “Cancel booking” while the status is Requested, Accepted or Estimate ready. After approval, contact your mechanic directly to discuss changes.",
  ],
  [
    "How do I get WhatsApp updates?",
    "Tick “WhatsApp updates” when booking, or turn it on later for that booking in your dashboard. The Ridefix team can then send updates to your registered number. You can switch them off at any time.",
  ],
  [
    "How do I pay?",
    "Pay the mechanic directly after the repair. Confirm the payment method with them before work starts. Ridefix doesn’t collect payment online.",
  ],
  [
    "How do I reset my password?",
    "Select “Sign in”, then “Forgot password?”. Enter your registered email and open the latest reset link. Check your spam folder if the email hasn’t arrived.",
  ],
];
export function FAQ() {
  return (
    <section id="faq" className="wrap faq" aria-labelledby="faq-title">
      <div>
        <div className="tag">
          <i />
          FAQ
        </div>
        <h2 id="faq-title">
          Frequently asked
          <br /> questions
        </h2>
        <Help />
        <a className="back" href="#home">
          Back to top <ArrowUp size={16} />
        </a>
      </div>
      <div className="questions">
        {answers.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={20} aria-hidden="true" />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
export function Benefits() {
  return (
    <div className="benefits">
      <div className="wrap">
        <span>
          <CalendarClock />
          Choose a visit time
        </span>
        <span>
          <ShieldCheck />
          Approve the estimate
        </span>
        <span>
          <Wallet />
          Pay after repair
        </span>
      </div>
    </div>
  );
}
const steps = [
  [
    MapPin,
    "Request a visit",
    "Pick a service, tell us about your two-wheeler and choose a preferred time in Amar Colony.",
  ],
  [
    ClipboardCheck,
    "Review the estimate",
    "Once a mechanic accepts, check the parts and labour costs in your dashboard. You decide whether to proceed.",
  ],
  [
    Wrench,
    "Get your ride fixed",
    "The mechanic repairs your bike or scooty at your doorstep. Pay them directly when the work is complete.",
  ],
] as const;
export function How({ book }: { book: () => void }) {
  return (
    <section id="how" className="wrap process">
      <div className="processIntro">
        <div className="tag">
          <i />
          How it works
        </div>
        <h2>
          From request <br />
          to <em>repair.</em>
        </h2>
        <button className="primary" onClick={book}>
          Book a mechanic <ArrowRight size={18} />
        </button>
      </div>
      <ol>
        {steps.map(([Icon, title, copy], i) => (
          <li key={title}>
            <span>
              <Icon size={23} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
            <b aria-hidden="true">0{i + 1}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
