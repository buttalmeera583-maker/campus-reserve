# Campus Reserve — Arid University Room & Resource Booking System

Campus Reserve is a real-time room and resource scheduling system built for **Arid University** using React, TypeScript, Tailwind CSS, and Supabase (Authentication, PostgreSQL with Row Level Security, triggers, exclusion constraints, and Realtime).

All scheduling times operate in **Asia/Karachi (PKT, UTC+5)**, and double bookings are rejected directly inside PostgreSQL using a GiST exclusion constraint (`bookings_no_overlap`).

---

## Step-by-Step Setup Guide

### 1. Create a Supabase Project & Run `supabase/schema.sql`
1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New project**, select your organization, enter a project name (e.g., `campus-reserve`), choose a strong database password, and select a nearby region.
3. Wait ~1–2 minutes for the database to finish provisioning.
4. In the left sidebar, open **SQL Editor** → **New query**.
5. Copy the entire contents of `supabase/schema.sql` from this repository, paste it into the SQL Editor, and click **Run**.
   - This creates the extensions (`btree_gist`, `pgcrypto`), enums, tables (`profiles`, `resources`, `bookings`, `notifications`, `availability_feed`), indexes, RLS policies, triggers, report views/RPC, Realtime publications, and 10 sample Arid University resources.

### 2. Copy Project URL and Anon Key into `.env`
1. In your Supabase dashboard, go to **Project Settings** → **API** (or **Data API** / **API Keys**).
2. Copy the **Project URL** and the **anon public** key.
3. In the project root, copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Edit `.env` and fill in your values:
   ```env
   VITE_SUPABASE_URL="https://your-project-id.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"

   # Optional: set to "arid.edu.pk" to restrict sign-ups to @arid.edu.pk emails
   VITE_ALLOWED_EMAIL_DOMAIN=""
   ```
   > **Security note:** Never place your `service_role` key in `.env` or any frontend file. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in the browser client.

### 3. Authentication → URL Configuration
1. In Supabase Dashboard, open **Authentication** → **URL Configuration**.
2. Set **Site URL** to your primary app URL:
   - Local development: `http://localhost:3000`
   - Deployed app: `https://your-deployed-domain.com`
3. Under **Redirect URLs**, add all URLs the app uses (including `/reset-password` and `/login`):
   - `http://localhost:3000/**`
   - `http://localhost:3000/reset-password`
   - `https://your-deployed-domain.com/**`
   - `https://your-deployed-domain.com/reset-password`
4. Click **Save**.

### 4. Email Verification, Password Reset & SMTP Settings
1. Open **Authentication** → **Emails** (or **Email Templates**) in Supabase:
   - Confirm **Confirm signup** is enabled so new users receive verification links.
   - Confirm **Reset password** is enabled and uses `{{ .ConfirmationURL }}` (the app passes `redirectTo: window.location.origin + '/reset-password'`).
2. **Default Email Rate Limit**: Supabase's built-in email service is intended for development only and has a strict hourly rate limit (around 2–4 emails per hour).
3. **Production Custom SMTP**: Before rolling out to Arid University students and staff, go to **Project Settings** → **Authentication** → **SMTP Settings**, toggle **Enable Custom SMTP**, and connect your university SMTP server or a transactional provider (Resend, Postmark, SendGrid, AWS SES).
4. **Temporarily Disabling Email Confirmation for Local Testing** (optional):
   - If you hit the built-in email rate limit while testing locally, go to **Authentication** → **Providers** → **Email** and temporarily toggle off **Confirm email**, then click **Save**. Remember to turn it back on before production!

### 5. Create Your First Admin User
For security, nobody can choose `admin` on the Sign Up page. To promote your first admin:
1. Open the app, click **Create Account**, and sign up normally as Student or Staff (and verify your email if confirmation is enabled).
2. Open **Supabase Dashboard** → **SQL Editor**, and run:
   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'your-email@arid.edu.pk';
   ```
3. Refresh Campus Reserve. The **Administration** section (`Manage Bookings`, `Manage Resources`, `Reports`, `Manage Users`) will now appear in your sidebar.

### 6. Run Locally & Deploy
```bash
# Install dependencies
npm install

# Start development server on http://localhost:3000
npm run dev

# Typecheck & build for production
npm run lint
npm run build
```
To deploy, host the generated `dist/` static bundle on Vercel, Netlify, Cloudflare Pages, or Cloud Run, and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment settings (and add your production URL to Supabase **Authentication → URL Configuration**).

---

## End-to-End Verification Checklist

1. **Sign Up & Email Verification**:
   - Create an account with Full Name, Reg No (e.g. `25-ARID-5921`), Role (`Student`), and strong password (8+ chars with letter & number).
   - Confirm you see *"Check your email to verify your account"* and verify via the email link.
2. **Sign In & Route Guards**:
   - Test wrong password → shows *"Invalid email or password"*.
   - Sign in with verified account → lands on `/dashboard` showing your name and role in the navbar. Refresh page → stays logged in. Visiting `/login` redirects back to `/dashboard`.
3. **Forgot & Reset Password**:
   - Click *Forgot password?*, submit email → shows neutral confirmation message.
   - Open email link → lands on `/reset-password`, set new password, get redirected to `/login`, and sign in with the new password.
4. **Book a Room**:
   - Browse `/resources`, filter by date/time/type/capacity, pick a room, and submit a booking in PKT. Confirm it appears in `/my-bookings` as `Pending` and creates a notification.
5. **Overlapping Booking Prevention**:
   - Attempt to book the exact same room for an overlapping time slot → rejected by PostgreSQL (`23P01`) with *"This room is already booked for that time. Please choose another slot."*
   - Test a back-to-back booking (e.g., `10:00–11:00` then `11:00–12:00`) → succeeds.
6. **Cancel Booking & Real-Time Release**:
   - Cancel or delete an upcoming booking from `/my-bookings` → confirm the slot becomes available immediately in `/resources` and the day timeline with no manual refresh.
7. **Admin Approve / Reject & Special Characters**:
   - Promote an account to `admin` via SQL, go to `/admin/resources`, and create a room named `Lab #3 (Block-B) & Store` → saves cleanly.
   - Go to `/admin/bookings`, approve/reject a pending booking with an optional note → requester receives a real-time notification.
8. **Admin Reports**:
   - Open `/admin/reports`, filter by date range, inspect status/resource/daily/role charts, and click **Export CSV**.
