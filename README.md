# Karate Club Sandō

Official public website for Karate Club Sandō · sando.lu

## V1.0

A dependency-free, responsive static website in French (default), Luxembourgish, German and English. It uses the approved black-and-gold club emblem, the Kaizen / Kizuna / Takumi values, training groups (4–12, 13–17, adults), founder profiles and the confirmed phone number +352 691 550 333. Training locations, schedules, fees and membership registration are not yet confirmed; enquiries use the real phone link. There is no database, tracking, cookie, or personal-data collection form in this version.

## Develop locally

Node.js 20+ recommended. No third-party dependencies.

- `npm run build` generates `dist/`.
- `npm test` builds and checks every localized page, translation completeness, anchors, contact links and assets.
- `npm run dev` builds and serves the site at http://127.0.0.1:3000.

## Deploy on Vercel

Import the repository into Vercel as a new project. Use the Other framework preset, root directory of this repository, build command `npm run build`, and output directory `dist`. These settings are already specified in `vercel.json`. No environment variables are required. Deploy and review the preview before attaching the official domain. Follow Vercel's domain-specific DNS instructions when ready.

## Content and assets

- `src/content.mjs`: editable club information and four complete translations.
- `src/style.css`: typography, spacing, responsive layout and colors.
- `scripts/build.mjs`: generates static pages; French /, Luxembourgish /lu/, German /de/, English /en/.
- `assets/sando-logo.webp`: optimized copy of the approved black-and-gold emblem from the club's design work.

Founder names, roles and short biographies follow the club presentation mockup. Review them before public launch; the black-and-white founder portraits are cropped from the provided club presentation mockup. Replace them with high-resolution original photographs when available. The website intentionally does not claim a confirmed dojo address or timetable, or submit registration requests.

## Next release

Confirm venues, schedules, membership fees; add club contact/legal/privacy details appropriate to the final club structure. Then implement secure trial and membership requests, consent and administration using a dedicated Supabase project.
