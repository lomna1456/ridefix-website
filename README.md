# Ridefix
Doorstep bike and scooty repairs in Amar Colony. Customers confirm the area when booking. No GPS verification. Approved mechanics can claim open requests. A customer must approve the estimate before work starts. Completion records 15% commission. Payments are handled separately.

## Development
Use Node 24. In app/ run npm ci, npm test and npm run build. Serve app/dist locally on port 4173 and run node check.mjs with CHROME pointing to Chromium. For Pages, copy the contents of app/dist to the repository root.

## Supabase
The production migration in app/setup.sql has already run. It depends on the existing profiles and user_roles tables, signup trigger and Supabase Auth. Do not rerun it. Only the publishable key belongs in the frontend. Set the Auth site URL and allowed confirmation redirect to https://lomna1456.github.io/ridefix-website/ and verify email delivery before launch.

Grant admin only to a confirmed, independently verified owner using the trusted project dashboard and public.user_roles. Never trust role metadata. Sign in again to refresh. Approve a mechanic only after checking their identity and workshop. Customer addresses and phone numbers are visible to assigned mechanics during active repairs.

## Password reset and WhatsApp updates
Forgot password sends a Supabase recovery email. Use the live homepage for the redirect. After a successful change the user signs in again. Run flows.mjs with app/dist served at http://127.0.0.1:4174/ to test with intercepted API calls.
The production migration whatsapp.sql follows setup.sql. Existing bookings default to off. Customers can change consent on each booking. Admins can open an opted-in customer's current update in WhatsApp and must check the number and press Send. Phone numbers are self-reported. No automatic sending or delivery tracking. Avoid sharing personal information in messages.

## Four-service pilot and automated help
Apply catalogue.sql and support/receipts.sql once after whatsapp.sql (already applied in production). The FAQ's Ask Ridefix dialog runs locally in the browser. It shares eight help topics with the inbound WhatsApp bot. It cannot access private bookings, edit them, or escalate to a person. The existing admin tap-to-send flow is separate.

### Connect the Meta WhatsApp Cloud API sender
1. Set server-only Supabase Edge Function secrets WA_PHONE_NUMBER_ID, WA_APP_SECRET, WA_ACCESS_TOKEN (with whatsapp_business_messaging), WA_GRAPH_VERSION (a supported version such as v25.0) and WA_VERIFY_TOKEN (choose a long random value). Keep all credentials out of GitHub, frontend code and chat.
2. In Meta's WhatsApp webhook configuration use https://bgnqpftsslybiywuvbun.supabase.co/functions/v1/ridefix-whatsapp and the same verification token. Subscribe to messages and connect the app to the correct WhatsApp Business account.
3. Send MENU and then 3 from an authorized test number. Verify one reply per message. Do not enable a public WhatsApp contact link until inbound delivery works.
4. The deployed function uses support/index.ts, handler.ts and replies.ts. Platform JWT verification is off for Meta webhooks. POSTs require the app signature and matching sender ID. The handler stores a hash of each incoming message ID for deduplication with lazy expiry. It does not log conversation content. A network timeout may require the customer to retry. Missing sender secrets return 503.
5. Run node support/test.mjs on Node 24 for isolated webhook checks. No real messages are sent during these checks.

## Staff booking alerts

On Android Chrome, sign in as an admin or approved mechanic, choose Turn on alerts and allow notifications. Use Test alert on each device. Signing out on that device attempts to unsubscribe it. Notifications contain no personal information. A tap opens the dashboard. New requests are unassigned, so every subscribed admin and approved mechanic is eligible. This is browser push, independent of WhatsApp.

Source in app/push. Apply migration.sql once to the Ridefix database. Deploy index.ts as ridefix-alerts. The public GET returns the VAPID public key. POST authenticates with a short-lived single-use ticket dispatched by pg_net, so gateway JWT verification is off for this function. Database RPCs for key management and delivery require the service role. Keep private keys and device URLs out of logs. pg_cron retries transient failures up to four total attempts. Delivery is best effort and depends on device settings. The web app and SQL target this specific Supabase project.
