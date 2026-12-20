import { useRef, useState, useEffect } from "react";
import { MessagesSquare, Send, X } from "lucide-react";
import { reply, topics } from "./support/replies";
export default function Help() {
  const box = useRef<HTMLDialogElement>(null),
    log = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<string[]>([]);
  function ask(q: string) {
    if (q.trim()) setTurns((prev) => [...prev.slice(-8), q.trim(), reply(q)]);
  }
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
  return (
    <>
      <button
        className="helper"
        aria-haspopup="dialog"
        onClick={() => box.current?.showModal()}
      >
        <MessagesSquare size={19} /> Ask Ridefix
      </button>
      <dialog
        className="helpBox"
        ref={box}
        aria-label="Ridefix help"
        onClose={() => setTurns([])}
      >
        <div className="row">
          <h3>Ask Ridefix</h3>
          <button aria-label="Close help" onClick={() => box.current?.close()}>
            <X />
          </button>
        </div>
        <p>Automated help · Don’t share personal details or codes.</p>
        <div ref={log} role="log" aria-live="polite" className="thread">
          <p>How can I help with your ride?</p>
          {turns.map((t, i) => (
            <p key={i} className={i % 2 === 0 ? "mine" : ""}>
              {t}
            </p>
          ))}
        </div>
        <div className="suggest">
          {topics.map((q) => (
            <button key={q} onClick={() => ask(q)}>
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            let f = e.currentTarget;
            ask(String(new FormData(f).get("question") || ""));
            f.reset();
          }}
        >
          <input
            name="question"
            required
            autoComplete="off"
            aria-label="Your question"
            maxLength={250}
            placeholder="Ask about your booking…"
          />
          <button className="primary" aria-label="Ask question">
            <Send size={18} />
          </button>
        </form>
        <a className="back" href="#faq" onClick={() => box.current?.close()}>
          Read all FAQs
        </a>
      </dialog>
    </>
  );
}
