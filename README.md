# MAKANZA — website (Next.js)

MAKANZA is a bilingual (English / Egyptian Arabic, RTL) **student-housing platform for Beni Suef**.
Students search and book rooms near Beni Suef University and Nahda University; property owners list and
manage their places; the MAKANZA team runs everything from a founder console.

Built with **Next.js 16 (App Router) + React 19 + TypeScript**, styled to the official
**MAKANZA Brand Guidelines v1.0**. It is a port and refinement of the approved HTML prototype
(`makanza-prototype-merged.zip`) and the B2 dashboard designs.

> **Prototype status.** There is **no backend yet**. All listings, prices, owners, reviews and statuses are
> sample data, and accounts, favourites, requests and dashboard changes are saved in the browser's
> `localStorage`. Each browser has its own copy of the data, and clearing site data resets it.

---

## Contents

1. [Quick start](#quick-start)
2. [What's in the app](#whats-in-the-app)
3. [Accounts, roles & test logins](#accounts-roles--test-logins)
4. [Public website](#public-website)
5. [Student portal (`/dashboard`)](#student-portal-dashboard)
6. [Owner dashboard (`/owner`)](#owner-dashboard-owner)
7. [Founder / Super Admin console (`/admin`)](#founder--super-admin-console-admin)
8. [How data works (no backend)](#how-data-works-no-backend)
9. [Project structure](#project-structure)
10. [Languages, URLs & SEO](#languages-urls--seo)
11. [Brand implementation notes](#brand-implementation-notes)
12. [Before launch](#before-launch)

---

## Quick start

Requires Node.js 20+.

```powershell
npm install
npm run dev        # http://localhost:3000 → redirects to /en
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload on port 3000 (shows the test-account shortcuts) |
| `npm run build` | Production build (also type-checks) |
| `npm run start` | Serves the production build on port 3000 |
| `npm run typecheck` | TypeScript check only |

Open **http://localhost:3000/ar** for the Arabic site or **/en** for English. Other devices on the same
network can open `http://<your-PC-IP>:3000` while the dev server runs.

| Env variable | Effect |
|---|---|
| `NEXT_PUBLIC_SHOW_TEST_ACCOUNTS=1` | Shows the one-click test-account buttons on the sign-in page in a production build (they always show in `npm run dev`) |

---

## What's in the app

| Area | Who it's for | Entry point |
|---|---|---|
| Public website | Everyone (no sign-in needed to browse) | `/en`, `/ar` |
| Student portal | Signed-in **students** | `/dashboard` |
| Owner dashboard | Signed-in **property owners** | `/owner` |
| Founder console | Signed-in **admins** | `/admin` |

Each dashboard is protected by a role gate (`src/components/dashboard/RoleGate.tsx`): guests see a
sign-in prompt, and a user with a different role sees a "this area is for … accounts" card with a link to
their own dashboard.

---

## Accounts, roles & test logins

Three roles: **student**, **owner** (property owner) and **admin**. Students and owners can sign up;
admin accounts cannot be self-registered.

### Test accounts

| Role | Name | Email | Mobile (+20) | Password | Lands on |
|---|---|---|---|---|---|
| Student | Salma Ahmed | `student@makanza.test` | `1012344821` | `Student@123` | `/dashboard` |
| Property owner | Hany Soliman | `owner@makanza.test` | `1112345678` | `Owner@123` | `/owner` |
| Admin (Founder) | Mostafa J. | `admin@makanza.test` | `1212345678` | `Admin@123` | `/admin` |

- Sign in with **email or mobile** (tabs on the sign-in page).
- These accounts come with full demo data. Newly registered students and owners start with an empty dashboard.
- In `npm run dev` the sign-in page shows "Test accounts" buttons that fill these in.
- A shareable copy for testers is in [`TEST-ACCOUNTS.md`](TEST-ACCOUNTS.md).
- Defined in `src/lib/auth.ts` (`DEMO_ACCOUNTS`).

Other emails in the seed files (`hany.owner@example.com`, `nadia.owner@example.com`,
`salma.demo@example.com`, `mariam.demo@example.com`) are **display data only**, not logins.

### Account flows

| Route | Screen |
|---|---|
| `/signin` | Sign in by mobile or email, "keep me signed in", show/hide password |
| `/signup` | First name, last name, mobile, email, password, account type (Student / Property owner). `/signup?role=owner` pre-selects owner — every "List your property" button links here |
| `/verify` | 6-digit SMS code screen with resend timer (demo: any 6 digits are accepted) |
| `/profile-setup` | Students only: university, academic year, monthly budget, housing preference, alerts (can be skipped) |
| `/forgot-password` | Password reset request |

After verifying, students go to profile setup; owners and admins go straight to their dashboard.

---

## Public website

| Route | Page |
|---|---|
| `/` | Home: hero search widget, areas, property types, top-requested places, how it works, testimonials, FAQ |
| `/search` | Results with filters (university, area, type, price, furnishing, bills, gender, amenities, availability), sorting and a map view. Filters live in the URL so results are shareable |
| `/student-housing` | Housing guide by area and type |
| `/property/[id]` | Listing: photo gallery + lightbox, price, amenities, rules, map, owner card, "contact owner" modal, similar places |
| `/booking?id=…` | 4-step request flow: Select → Your details → Review → Sent. Sent requests appear in the student portal |
| `/how-it-works`, `/about`, `/contact` | Info pages + contact form |
| `/list-property` | Owner landing page with a lead form |
| `/privacy`, `/terms` | Legal pages |
| `/design-system` | Living brand / UI reference (colours, type, icons, components, logo lockups) |
| anything else | Branded 404 inside the site layout |

Sample content (`src/lib/data.ts`): 9 listings across 4 areas (near BSU, New Beni Suef / Nahda,
Downtown, Nile Corniche), 2 universities, 4 property types (private room, shared room, shared bed,
entire apartment), 12 amenities, owners and testimonials. Favourites (heart icon) are saved per browser.

---

## Student portal (`/dashboard`)

Design B2 (`makanza-student-dashboard-B2.zip`). Signed-in students get the portal's own sidebar and top bar
(the website header/footer are hidden there).

| Route | Screen |
|---|---|
| `/dashboard` | Overview: current home, next payment, open requests, maintenance, notifications |
| `/dashboard/accommodation` | Current home, room/bed, contract dates, landlord contact, photos |
| `/dashboard/roommates` | Roommates (contact only if they chose to share it; no financial data) |
| `/dashboard/payments[/id]` | Rent schedule, payment records and receipts |
| `/dashboard/rental-history[/id]` | Past rentals |
| `/dashboard/requests[/id]` | Viewing/booking requests and their status (requests from the website's booking flow land here) |
| `/dashboard/maintenance[/new\|/id]` | Maintenance list, new request, details & follow-ups |
| `/dashboard/notifications`, `/profile`, `/settings` | Notifications, profile, preferences |
| `/dashboard/saved` | Places saved on the website |

- Data: `src/lib/student/` — `types.ts`, `seed.ts` (demo data), `api.ts` (selectors scoped to the signed-in
  student), `store.ts` (per-student state in localStorage).
- In `npm run dev` a **Demo state** switch (bottom corner) toggles three cases: active rental, previous
  rentals only, no rentals yet.
- Styles: `src/styles/portal.css`, scoped under `.portal`.

---

## Owner dashboard (`/owner`)

Design B2 (`makanza-owner-dashboard-B2.zip`).

| Route | Screen |
|---|---|
| `/owner` | Overview: rent collected, occupancy gauge, needs-attention list, request pipeline, activity |
| `/owner/properties` | All properties |
| `/owner/properties/new` | 6-step add-property wizard: basic information, property details, rooms & beds, pricing & availability, photos, review & submit |
| `/owner/properties/[id]?tab=…` | Property detail tabs: overview, rooms & beds, photos, availability, requests, occupancy, settings |
| `/owner/requests` | Incoming requests — accept / reject (accepting never creates a rental by itself) |
| `/owner/tenants` | Tenants & occupancy |
| `/owner/rentals` | Rental records (created only after signing) |
| `/owner/payments` | Payment records |
| `/owner/maintenance` | Maintenance tickets from tenants |
| `/owner/reviews` | Reviews and owner responses |
| `/owner/notifications`, `/profile`, `/settings` | Notifications, profile, preferences |

- Data: `src/lib/owner/` — `types.ts`, `seed.ts`, `api.ts`, `store.ts` (every change goes through `mutate`).
- Styles: `src/styles/owner-portal.css` (scoped under `.portal-o`) on top of `portal.css`.

---

## Founder / Super Admin console (`/admin`)

Design `makanza-founder-dashboard.zip`. 20 sections in 5 groups, plus detail pages for owners, students,
properties and admins.

| Group | Sections (route under `/admin/…`) |
|---|---|
| Command | Overview (`/admin`), Analytics & Reports (`analytics`) |
| Operations | Users (`users`), Owners (`owners[/id]`), Students (`students[/id]`), Properties (`properties[/id]`), Requests & Bookings (`requests`), Rentals (`rentals`), Maintenance (`maintenance`), Reviews & Ratings (`reviews`), Complaints & Support (`complaints`) |
| Finance | Payments & Transactions (`payments`), Revenue & Commissions (`revenue`) |
| Engagement | Notifications Center (`notifications`), Content (`content`), Marketing & Promotions (`marketing`) |
| System | Locations & Universities (`locations`), Admins & Permissions (`admins[/id]`), Activity Logs (`logs`), System Settings (`settings`) |

Console features:

- **Global search** (Ctrl/⌘ K) across students, owners, properties, rentals, tickets and pages.
- **Quick actions**: review pending properties, verify owner applications, escalated complaints, overdue
  commissions, compose a notification, invite an admin.
- **Inbox** of admin notifications, collapsible sidebar, full Arabic/RTL.
- **Preview console as role** (avatar menu): Founder, Operations, Property Review, Customer Support, Finance.
  Sections the role can't open are greyed out; permissions are edited in Admins & Permissions.
- Tables (`DataTable.tsx`) support search, tabs, filters, sorting, paging and **CSV export**.
- Every change is written to the **Activity Log**.
- **Money rules**: rent paid student → owner is never MAKANZA revenue; revenue counts only collected
  commissions; refunds/adjustments/expenses are proposals only; there is no payment gateway.

Code: `src/lib/admin/` (`data.ts` deterministic mock data, `api.ts` selectors/periods/permissions `can()`,
`store.ts` console state + activity log) and `src/components/admin/` (shell, charts, tables, screens).
Styles: `src/styles/admin-portal.css` (scoped under `.portal-a`).

---

## How data works (no backend)

- One provider, `src/components/providers/AppProvider.tsx`, holds the language, signed-in user,
  favourites, requests, notifications and toasts, and persists them to `localStorage`. It's the single
  place to swap for API calls later.
- Each dashboard has its own store (`src/lib/{student,owner,admin}/store.ts`) keyed per user.
- **The three dashboards are not connected to each other yet.** Owner listings don't appear on the public
  site, and student requests don't reach the owner's inbox — each keeps its own demo data.
- Passwords are compared in plain text on the client. **Demo only.**

---

## Project structure

```
src/
  app/
    [lang]/                  en | ar — layout sets <html lang dir>, fonts, header/footer
      page.tsx               Home
      search/ student-housing/ property/[id]/ booking/
      signin/ signup/ verify/ profile-setup/ forgot-password/
      dashboard/             Student portal (layout + pages)
      owner/                 Owner dashboard (layout + pages)
      admin/                 Founder console (layout + pages)
      how-it-works/ about/ contact/ list-property/ privacy/ terms/ design-system/
      not-found.tsx, [...rest]/   branded 404
    fonts.ts                 next/font/local: Sora, Inter, Readex Pro
    sitemap.ts, robots.ts, icon.svg, favicon.ico, apple-icon.png
  components/
    layout/Chrome.tsx        Site header/footer, demo banner
    providers/AppProvider.tsx  App state + localStorage
    account/                 Sign-in, sign-up, verify, profile setup, forgot password
    dashboard/RoleGate.tsx   Role-based access
    home/ search/ property/ booking/ pages/   Public site
    portal/ student/         Student portal
    owner/                   Owner dashboard
    admin/                   Founder console
    Icon.tsx, Logo.tsx, ui.tsx, Faq.tsx
  lib/
    auth.ts                  Roles, demo accounts, authenticate()
    data.ts                  Public-site sample data
    i18n.ts                  en/ar helpers
    filters.ts, listing.ts   URL ⇄ filters, listing helpers
    student/ owner/ admin/   Each dashboard's types, seed, api, store
    portal/labels.ts         Shared labels
  fonts/                     Supplied font files (+ OFL licences)
  styles/                    globals.css (brand tokens), pages.css, portal.css, owner-portal.css, admin-portal.css
public/
  brand/logo/                Official Logo Pack v1.0 SVGs, unmodified
  img/                       Listing / lifestyle photos
```

---

## Languages, URLs & SEO

- Every page exists under `/en/...` (LTR) and `/ar/...` (RTL, Egyptian Arabic); `/` redirects to `/en`.
  The language button in the header switches between them on the same page.
- Arabic pages use Readex Pro for body and headings.
- Search filters live in the query string (`/en/search?uni=bsu&type=private&max=5000`), so results are
  shareable and survive refresh.
- `sitemap.ts` and `robots.ts` generate `/sitemap.xml` and `/robots.txt`.

---

## Brand implementation notes

| Item | Source of truth | Implementation |
|---|---|---|
| Colours | Guidelines §03 — Cedar `#183A37`, Terracotta `#C4532D`, Saffron `#E8A33D`, Ink `#13211F`, Olive Grey `#5C6660`, Rust `#A8441F`, Clay `#B8A48C`, Sand `#EFE3D0`, Linen `#FBF7F1` | CSS variables in `globals.css` (`--cedar`, `--terracotta`, …) |
| Logo | Logo Pack v1.0 | Header: horizontal full-colour (on Linen). Footer: horizontal reversed (on Cedar). Favicon/app icons: official favicon set. Files are used as-is, never redrawn. |
| Arabic logo | Guidelines slide 16: *proposal*, "use the Latin logo for … product UI" | Latin logo in both languages; Arabic lockups only shown (labelled as proposal) on the design-system page. |
| Typography | §04 — Sora (display), Inter (text/UI), Readex Pro (Arabic) | `next/font/local`, variable fonts, all weights kept. RTL pages switch body and headings to Readex Pro. |
| Icons | §05 — outline, 24 px grid, 2 px stroke, round ends; Terracotta = active only | `components/Icon.tsx` |
| Radii / targets | §06 — 16 px cards, 12 px buttons, ≥ 44 px touch targets | `--r-card`, `--r-btn`, button heights |

### Reference conflicts found (and how they were resolved)

1. **Inter is required by the guidelines but is not in the supplied font pack** (`Typeography.zip` has only
   Sora and Readex Pro). Inter is self-hosted from its official OFL release (`@fontsource-variable/inter`,
   files copied to `src/fonts/inter/`) — no Google Fonts CDN.
2. **The prototype embedded different font files** (fontsource builds of Sora and Readex Pro). The site now
   uses the supplied TTFs instead.
3. **One off-palette colour** in the prototype (`#e98a68` on "Supported.") was replaced with a palette tint.
4. **Scope**: the guidelines position MAKANZA as rent/buy/sell for students *and* families (slide 30 shows
   Buy/Sell in the nav). This is the Beni Suef student-housing MVP, so Buy/Sell are not added; the brand
   system supports adding them later.
5. **Arabic lockups are marked "proposal — confirm spelling"** in the logo pack — not used in product UI.

---

## Before launch

- Replace `src/lib/auth.ts` with a real auth API (hashed passwords, server sessions, real SMS verification).
- Replace the `localStorage` stores with API calls and connect the dashboards (owner listings → public
  site, student requests → owner inbox → admin console).
- Remove or disable the demo accounts, the test-account buttons and the "sample data" banner.
- Replace sample listings, photos, owners and reviews with real content.
