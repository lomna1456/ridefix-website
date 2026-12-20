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
