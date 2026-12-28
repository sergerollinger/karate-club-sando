# Karate Club Sandō

Official public website for Karate Club Sandō · sando.lu

## V1.6.4 — Email design and portal language switching

Member portal language navigation now changes translated labels, access messages, profiles and fee information in the current document. The in-memory session, existing expiry timer and password setup flow are preserved; no credentials, tokens or personal data are saved in browser storage. Sign-out, expiry and leaving/reloading the portal still clear the session.

Trial-to-membership invitations now include the Sandō branded HTML alongside the localized plain-text version (FR/LU/DE/EN). The same design is available in `supabase/templates/` for all six standard Supabase Auth email types: invite, recovery, confirmation, magic_link, email_change and reauthentication. Use each file's corresponding `-subject.txt` in Authentication → Email Templates. Keep the Supabase link/code placeholder unchanged. These hosted Auth templates require manual application in the Supabase dashboard; deployment of this repository does not change those settings. The existing Invite template is unchanged. No new registration or fee email triggers are introduced; those notifications are not yet automated.

## Branded membership acceptance email

The Supabase Auth `Invite user` template (sent for newly invited portal accounts after membership approval) is stored in `supabase/templates/invite.html` with its subject in `supabase/templates/invite-subject.txt`. Apply both in the hosted Supabase dashboard under Authentication → Email Templates → Invite user, and save. This changes presentation only; keep the `{{ .ConfirmationURL }}` activation link intact. The template is in English and does not change the separate trial-to-membership email or send a new invitation to existing members.

## V1.6.3 — One-click trial invitations

The Essais list has a direct **Inviter à adhérer** button. The Vercel Node.js endpoint checks the administrator's Supabase session and RLS permissions, retrieves the trial recipient from the database, and sends the localized membership link via authenticated SMTP. A database claim prevents concurrent or repeated sending; successful submission to SMTP records the date. Ambiguous SMTP outcomes remain locked for administrator investigation rather than risking a duplicate. The invitation does not create an account or member.

Before enabling sending, apply `database/sando_v163.sql` once. In Vercel Project Settings → Environment Variables, set **SANDO_SMTP_PASSWORD** (the existing club mailbox password, as a sensitive Production variable). Defaults: `SANDO_SMTP_HOST=smtp.root.lu`, `SANDO_SMTP_PORT=587`, `SANDO_SMTP_USER=info@sando.lu`. Override the username, host or port only if the existing mailbox configuration differs. Port 587 requires STARTTLS and validated certificates; port 465 uses implicit TLS. Redeploy after setting variables. No credentials in Git, the browser, or Supabase Auth changes. Verify delivery to an authorized real recipient after configuration.

## V1.6.2 — Trial follow-up

Dedicated Essais menu shows all trial statuses by default, with search, group and invitation filters. Adhésions lists only actual membership applications. Admins can prepare a localized membership invitation in their email client, copy the message for phone-only contacts, and explicitly record the date they sent it. The public link selects the full membership form without exposing the trial contact details; new membership applications still require manual approval. No Auth user or member is created by a trial invitation. Email sending is manual (the existing Auth SMTP is not a general-purpose mail service). Apply database/sando_v162.sql once before deployment.

## V1.6.1 — Unified administration

One staff portal at /admin/ (legacy /trainer/ opens the same interface directly on training). Administrators see a dashboard and all six work areas; trainer-only accounts see only training. Existing RLS rules and Auth identities are unchanged. Collapsible compact records, search, filters, sorting and pagination limit visible rows, while data are fetched in stable 200-row batches to avoid the previous 200/500-record limits. Sections load on demand, and CSV export retains all matching rows rather than just the current page. No schema migration.

## V1.6 — Trainer portal and attendance

Private French-language trainer area at /trainer/, accessible to existing club administrators and explicitly approved trainer Auth accounts. Create separate verified Auth accounts in Supabase before granting trainer access using the administrator-only access panel. Plan dated sessions (children, teenagers, adults or mixed), view only minimal active athlete roster information, mark present/absent/excused, correct attendance, and complete/cancel/reopen sessions. Unmarked athletes are not automatically absent. Sessions are internal and do not publish public times or locations. No trainers or sessions are seeded; no access to applications, contacts, finances or family records is granted by the trainer role. Apply database/sando_v16.sql once before deployment. Session list is limited to 500 latest sessions.

## V1.5 — Configurable fees and manual transfers

Administration → Cotisations: create/edit membership, licence and other tariffs by age group and billing cycle; define fixed EUR discounts per eligible member based on a verified account with a configurable minimum number of active linked members. Select the applicable discount when issuing each individual payment request. Issued amounts are immutable snapshots; changing tariffs does not recalculate existing charges. Record actual bank transfers, partial payments and exact reversals, cancel unpaid requests, and export the filtered ledger as CSV. Each request has a unique transfer reference. The linked family portal shows individual requests, recorded payments, aggregate outstanding balances and printable informational statements (not tax invoices) in FR/LU/DE/EN. Configure only verified club bank details. No prices, bank details, charges or payments are preconfigured. No recurring automatic billing or online payments. Admin views load up to 500 records per list; portal displays only authorized linked profiles. Existing onboarding and public registration gates are unchanged. Apply `database/sando_v15.sql` then `database/sando_v151.sql` once before deployment. Fixed discounts are capped at the fee amount and do not change previously issued charges.

## V1.4.1 — Invitation onboarding

Membership approval creates a pending invitation queue entry. The administrator verifies the recipient/relationship and authorizes sending in Invitations or uses Accepter et inviter in the application card when email is enabled; existing verified accounts are reused, new accounts receive a Supabase Auth invite. Existing families are not queued or emailed retroactively. Portal supports password creation from Auth invitation links and password recovery. The server-side Edge Function `sando-onboarding` validates caller JWTs with Supabase Auth and checks the administrator allowlist; service credentials never leave its environment. A confirmed invitee is linked by exact Auth user ID upon activation; revoked links are not restored automatically. Relationship editing is available under Accès familles.

Before sending: configure custom SMTP in the project Auth settings and add `https://karate-club-sando.vercel.app/portal/` as an allowed redirect URL. Test invitation and recovery with a verified test recipient, then enable `sando_settings.email_onboarding_open`. The mail gate starts closed. No general approval notification email or custom branded sender is configured yet. SQL: `database/sando_v141.sql`.

## V1.4 — Personal member and family portal

Private portal at /portal/ (FR), /portal/lu/, /portal/de/, /portal/en/. An existing Supabase Auth user requests access after sign-in; the administrator verifies their identity and relationship, then grants explicit links to each account/member pair. One parent may have multiple links and a member may have multiple authorized guardians. No automatic link by email. Administrators can revoke/restore access. The portal displays only linked member summaries, membership numbers, statuses, registered age groups, grade history and licence numbers. Original applications remain admin-only. No self-service signup, invitations or email delivery yet; provision logins manually in Supabase Auth. SQL: `database/sando_v14.sql`.

## V1.3 — Permanent member registry

Approved membership applications automatically become active member profiles with unique SANDO numbers. Athlete and adult contact information is linked to the approved source application rather than duplicated. Member management includes status, licence, recorded grade history, search, age/status filters, shared contact email indicator and a limited CSV export for Excel. Only authorized administrators can access the registry. Family login accounts, trainer roles, contact detail editing and payments remain future work. Public registration remains closed. SQL: `database/sando_v13.sql`.

## V1.2.2 — Manual entry

Authorized administrators can manually enter a full membership application from /admin/ while public registration stays closed. The application starts pending and requires a separate manual decision. Only enter details supplied with the adult contact’s knowledge and authorization. The workflow does not create definitive member accounts. SQL: `database/sando_v122.sql`.

## V1.2.1 — Full membership application

Trial requests retain the minimal contact form. Membership applicants provide athlete first/last name, birth date, home address, adult contact email and phone, and karate experience; grade and previous club are optional. Age group is calculated from date of birth. Details are visible only to authorized admins. Collection remains closed until administrator access, privacy/retention and spam controls are ready. See `database/sando_v121.sql` for the additive schema. No medical, bank, ID or photo data is collected.

## V1.2 — Registration workflow (activation pending)

A dependency-free, responsive static website in French (default), Luxembourgish, German and English. It uses the approved black-and-gold club emblem, the Kaizen / Kizuna / Takumi values, training groups (4–12, 13–17, adults), founder profiles and the confirmed phone number +352 691 550 333. Training locations, schedules, fees and membership registration are not yet confirmed; enquiries use the real phone link. There is no analytics or marketing tracking. V1.2 adds a separate Supabase project and a minimal request form; public submissions are disabled until registration is activated.

V1.1 adds three distinct training programme cards, illustrative images from the club presentation, a launch schedule, karate fundamentals, FAQs and telephone-based trial enquiries. At launch teenagers (13–17) and adults (18+) share the same training slot; two coaches are planned on site. Separate sessions can follow when participation is sufficient. The children’s programme (4–12) remains distinct. Days, times, venues and fees are intentionally marked as unconfirmed.

## Develop locally

Node.js 20+ recommended. No third-party dependencies.

- `npm run build` generates `dist/`.
- `npm test` builds and checks every localized page, translation completeness, anchors, contact links and assets.
- `npm run dev` builds and serves the site at http://127.0.0.1:3000.

## Deploy on Vercel

Import the repository into Vercel as a new project. Use the Other framework preset, root directory of this repository, build command `npm run build`, and output directory `dist`. These settings are already specified in `vercel.json`. No environment variables are required. Deploy and review the preview before attaching the official domain. Follow Vercel's domain-specific DNS instructions when ready.

## Content and assets

- `src/content.mjs`: editable club information and four complete translations.
- `src/marketing.mjs`: V1.1 training programme, launch schedule, coaching approach, FAQs and trial CTA in all four languages.
- `src/style.css`: typography, spacing, responsive layout and colors.
- `scripts/build.mjs`: generates static pages; French /, Luxembourgish /lu/, German /de/, English /en/.
- `assets/sando-logo.webp`: optimized copy of the approved black-and-gold emblem from the club's design work.

Founder names, roles and short biographies follow the club presentation mockup. Review them before public launch; the black-and-white founder portraits are cropped from the provided club presentation mockup. Training images are illustrative crops from the same mockup. Replace them with high-resolution original photographs when available. The website intentionally does not claim a confirmed dojo address or timetable, or accept registration requests until activated.

## V1.2 activation checklist

- Dedicated Supabase project `karate-club-sando` in Rollinger Academy (Frankfurt). Public browser key only; no server secrets in Git.
- SQL schema and RLS documented in `database/sando_v12.sql` (already applied in the dedicated project).
- `/admin/`: French-language review interface, password login via Supabase Auth; authorized admin UUIDs are managed in `public.sando_admins`. No account self-registration is offered by the site.
- Create administrator account(s) in Supabase Auth, then explicitly authorize the verified user UUID in `sando_admins`. Test administrator access and denied non-admin access.
- Confirm collection fields, privacy notice/retention, and spam protection before enabling public requests via `sando_settings.registration_open`.
- Statuses: pending, contacted, approved and declined. Approval is manual and is not final membership, payment or an automatic email. Confirmation email delivery is not configured.

## Next release (V1.3)

Confirm venues, schedules, membership fees; add club contact/legal/privacy details appropriate to the final club structure. Then implement approved membership records, email notifications and payments when details are confirmed.

