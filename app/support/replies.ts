export const site = "https://lomna1456.github.io/ridefix-website/";
export const topics = [
  "Book a visit",
  "Track booking",
  "Repair costs",
  "Cancel or change",
  "WhatsApp updates",
  "Login help",
  "Service area",
  "Talk to someone",
];
export const menu =
  "Hi! I’m Ridefix’s automated helper for Amar Colony. Send a question or choose a number. Never share passwords, OTPs or payment details.\n\n" +
  topics.map((s, i) => i + 1 + ". " + s).join("\n");
export function reply(input: string) {
  const text = input
    .toLowerCase()
    .trim()
    .replace(/[?!.,]/g, " ");
  const q =
    topics.indexOf(input.trim()) >= 0
      ? String(topics.indexOf(input.trim()) + 1)
      : text.trim();
  if (/^(hi|hey|hello|help|menu|start|namaste|hii+|0)$/.test(q)) return menu;
  if (/brake|break repair|battery|batt[e]?ry|ब्रेक|बैटरी/.test(q))
    return "We don’t offer brake or battery repairs at the moment. For a safety issue, stop riding and contact a qualified local workshop.";
  if (/emergency|accident|smoke|unsafe|fire|injur/.test(q))
    return "Ridefix is not an emergency service. If you’re in immediate danger, contact local emergency services. Don’t ride an unsafe vehicle.";
  if (
    q === "4" ||
    /cancel|reschedul|change (my |the )?(time|address|booking|visit)|रद्द/.test(
      q,
    )
  )
    return "Open Dashboard → My bookings. You can cancel before approving the estimate. To change the address or time, cancel and book again. After approval, call your assigned mechanic to discuss changes. This chat hasn’t changed your booking.";
  if (q === "5" || /whats ?app|notif|unsubscribe|^stop$|opt out/.test(q))
    return "Open your booking in Dashboard and switch WhatsApp updates on or off. You can also tick the optional box when booking. Updates are sent by the team to the registered number. This chat doesn’t change your settings.";
  if (
    q === "6" ||
    /login|log in|password|sign in|sign up|email|otp|account|register/.test(q)
  )
    return "For a new account, select Sign in → Create account and confirm your email. For a reset, use Sign in → Forgot password? and open the newest link. Check spam too. Never send your code or password here.";
  if (
    q === "8" ||
    /support|person|human|contact|complaint|agent|speak|talk|call|phone|problem with/.test(
      q,
    )
  )
    return "For an accepted visit, open Dashboard → My bookings and tap the mechanic’s number to call them. If no one has accepted yet, you can check the status or cancel there. This automated chat can’t connect you to a live agent.";
  if (
    q === "7" ||
    /area|location|where.*(serve|available|operate)|colony|pincode|kahan|कहाँ|cover|outside/.test(
      q,
    )
  )
    return "We currently serve only Amar Colony. Book a bike or scooty visit using a local address and landmark. Please enter your address on the booking form only.";
  if (
    q === "3" ||
    /cost|charge|price|payment|pay\b|rate|amount|estimate|quote|kitna|paise|paisa|कीमत|पैसे/.test(
      q,
    )
  )
    return "The mechanic sends an estimate with parts and labour in your dashboard. Approve it before work starts, or cancel if it doesn’t suit you. Pay the mechanic directly after the repair. We don’t collect online payments.";
  if (
    q === "2" ||
    /track|status|late|delay|wait|accept|pending|confirm|where|kab|कब|my booking|arriv|not come/.test(
      q,
    )
  )
    return "Sign in and open Dashboard → My bookings. Requested means you’re waiting for a mechanic. Accepted means you can call them to confirm arrival. For Estimate ready, review the quote before approving. I can’t access private booking details here.";
  if (
    q === "1" ||
    /service|book|appointment|visit|mechanic|repair|puncture|tyre|oil|bike|scoot|kharab|बुक/.test(
      q,
    )
  )
    return "Choose General service, Puncture repair, Oil change or Other repair. Pick Bike or Scooty, give the model and preferred visit time, then enter your Amar Colony address. Sign in and tap Send booking request. A visit depends on mechanic availability.";
  return (
    "I couldn’t match that question. For a repair you can’t identify, choose Other repair and describe the symptoms. For booking help, reply with a number:\n" +
    topics.map((s, i) => i + 1 + ". " + s).join("\n")
  );
}
