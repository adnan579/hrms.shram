# Deploy Shramkart (browser only, about 30 minutes)

You need: a GitHub account (you have it), a Neon account (database), a Vercel account (hosting). All have free plans good enough for a pilot.

## 1. Database (Neon)
1. Go to neon.tech and sign up. Create a project named `hellojobs`, region closest to India (Singapore).
2. On the project dashboard press **Connect**. Copy the connection string that starts with `postgresql://`. This is `DATABASE_URL`.

## 2. Secrets
Make a long random text for `SESSION_SECRET`: open any password generator in your browser and make a 48-character password. Save it somewhere safe. Changing it later logs everyone out.

## 3. Hosting (Vercel)
1. Go to vercel.com, sign up with GitHub, press **Add New → Project**, pick `adnan579/Hello-Jobs`.
2. Branch: `main`. Framework: Next.js (`vercel.json` already says so). Leave the Install, Build and Output Directory settings as they are; if an earlier version of this project set an Output Directory such as `dist`, clear it.
3. Open **Environment Variables** and add:
   - `DATABASE_URL` — from step 1
   - `SESSION_SECRET` — from step 2
   - `APP_URL` — your site address, for example `https://hello-jobs.vercel.app` (edit after the first deploy if it differs)
   - `ADMIN_BOOTSTRAP_EMAIL` — your email (this becomes the first Super Admin)
   - `ADMIN_BOOTSTRAP_PASSWORD` — a temporary password, 12+ characters (you change it at first sign-in)
   - `CRON_SECRET` — another long random text
4. Press **Deploy**. The database tables are created automatically on the first visit.

## 4. First login (staff console)
1. Open `https://your-site/admin` (the address is not linked from the public site).
2. Sign in with the bootstrap email and temporary password.
3. Scan the QR code with Google Authenticator or Microsoft Authenticator, then type the 6-digit code.
4. Choose your own password when asked.
5. **Go to Vercel → Settings → Environment Variables and delete `ADMIN_BOOTSTRAP_PASSWORD`, then redeploy.** It is only needed once.
6. In the console open **Staff** to add colleagues with the right role (Super Admin, Trust & Safety, Verifier, Support, Finance).

Lost your phone or locked out as the only Super Admin? Set `ADMIN_BOOTSTRAP_RESET` = `true` (with the bootstrap email and password still set) for one deploy, sign in again, then remove all three. See `docs/ADMIN_CONSOLE_PLAN.md` for what each role can do.

## 5. WhatsApp login codes (Meta)
1. business.facebook.com → create a business account, then WhatsApp → add a phone number you control.
2. Create a message template of category **Authentication** (one-time code). Wait for approval.
3. From the Meta developer dashboard copy: permanent access token, phone number ID, template name.
4. Add in Vercel: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_OTP_TEMPLATE` (and `WHATSAPP_OTP_LANGUAGE` if the template is not English). Redeploy.
5. The code that sends the message has not been tried against the live Meta service. Test with your own number first.

## 6. Payments (Razorpay) — only when you are ready to charge
1. Create a Razorpay account and finish KYC. Copy the key id and secret.
2. Add a webhook to `https://your-site/api/webhooks/razorpay` for the `payment.captured` and `order.paid` events, with a secret you choose.
3. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in Vercel. Do a ₹1 test purchase first.
4. Until then factories cannot buy credits in production, which is intentional.

See `docs/ENVIRONMENT.md` for every setting and how to keep things running smoothly. Run `npm run doctor` to check yours.

## 7. HRSHRAM (`hrms.shramkart.com`) subdomain setup
1. In Vercel → **Project → Settings → Domains**, add `hrms.shramkart.com` alongside `shramkart.com`.
2. Add a `CNAME` record in your DNS provider for `hrms` pointing to `cname.vercel-dns.com`.
3. In Vercel → **Environment Variables**, set:
   - `HRMS_HOST` = `hrms.shramkart.com`
   - `NEXT_PUBLIC_HRMS_ORIGIN` = `https://hrms.shramkart.com`
   - `HRMS_KMS_KEY_ARN` = your production KMS key identifier (do **not** set `HRMS_LOCAL_KEK_HEX` in production; the server refuses to start if `HRMS_LOCAL_KEK_HEX` is present when `NODE_ENV=production`).
   - `HRMS_SESSION_PEPPER` = a separate 48-character random secret for hashing `hrshram_sid` session tokens and biometric device API keys.
4. Migrations `003_hrms_init.sql` through `006_hrms_enterprise_scale.sql` run automatically on startup and configure the `hrms` schema, `hrshram_app_user` (`NOSUPERUSER NOBYPASSRLS`), and `ENABLE + FORCE ROW LEVEL SECURITY` on all 16 HRSHRAM tables.
5. Verified factories can now click **Open HRSHRAM (Payroll & Attendance)** inside the Shramkart Employer Portal (`/employers/dashboard`) for 1-click 30-second SSO into their isolated HRMS tenant.

## 8. Day-to-day
- New factories appear in the staff console under **Verification queue**. Check the GSTIN on services.gst.gov.in, then press Approve.
- Fee complaints appear under **Trust & safety**.
- Inside HRSHRAM (`/hrms/payroll`), HR Admins run the **Maker** step (calculating integer-paise salary slips under the 2026 Indian Labour Codes), and the Company Owner completes the **Checker** step (verifying a fresh <15-minute 6-digit TOTP code to permanently lock the payroll run and SHA-256 hash chain).
- A daily cleanup job removes expired login codes and sessions (set up by `vercel.json`).

## Before you invite real users
- Have a lawyer review the privacy notice, terms, DPDP flows, and 2026 Indian Labour Code statutory wage structures for each operating state.
- Get the Hindi, Gujarati, Marathi, and Tamil text reviewed by native speakers.
- Register the company, confirm GST invoicing with an accountant.
- Set `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME`, `NEXT_PUBLIC_GRIEVANCE_EMAIL`, `NEXT_PUBLIC_HELPLINE` and `NEXT_PUBLIC_COMPANY_ADDRESS` in Vercel and redeploy (the older `VITE_` names still work). Until you do, the site says the details are not published yet. They appear in the page footer, so check there after the deploy.
- Revoke any GitHub token that was ever pasted in a chat.
