# SpeakQuick: project audit

Audit date: 2026-10-01. Scope: repository at `/Users/admin/SpeakQuick`, local frontend, backend tests, and public Tadestim pages. Labels: **FACT** verified in code, browser, or test; **INFERENCE** reasoned conclusion; **UNKNOWN** needs access, a product decision, or further testing.

## Current Architecture

- **FACT** npm workspaces: `frontend/` and `backend/`; root scripts run both, build Vite, or start Express. `package-lock.json` is committed.
- **FACT** React 19 + JSX, Vite 5, React Router 7. Context providers own auth and locale; `useWorkspace` owns workspace fetch and Socket.IO subscription. No Redux/Zustand.
- **FACT** Global CSS plus workspace, privacy, and language CSS; direct hex colors, no design-token module. Framer Motion animates the drawer; CSS handles most other motion. GSAP is not installed.
- **FACT** UI dependencies include lucide-react, TanStack Table, React Hook Form, Framer Motion, and Three/R3F packages. The previous 3D landing component was removed; the Three packages remain in dependencies.
- **FACT** Public assets are a favicon and three workspace cover images. Google Fonts loads Cormorant Garamond; bundled Manrope, Space Grotesk, and IBM Plex Mono are also present.
- **FACT** BrowserRouter wraps i18n, auth, shared header, loader, language control, privacy control, and routes. The same `WorkspaceDashboard` serves teacher and student.
- **FACT** `frontend/src/data/mockDashboard.js` exists but is not used by routed dashboards. No active mock data was found in the main workspace flow.
- **FACT** `README.md` describes the teacher/student flow. `frontend/.env.example` and `backend/.env.example` document environment keys; real `.env` is ignored by Git. Do not publish its contents.

## Current Pages

```text
/
├── /                         landing                     PARTIAL
├── /login                    student/teacher login       READY
├── /register                 student registration        PARTIAL
├── /forgot-password          reset request               READY
├── /reset-password/:token    set new password            READY
├── /privacy                  privacy information         PARTIAL
├── /student                  protected workspace         PARTIAL
├── /teacher                  protected workspace         PARTIAL
└── *                         not found                   READY
```

| URL | Purpose, sections, components and data | CTA / dependencies | Status and assessment |
| --- | --- | --- | --- |
| `/` | Four signal cards, platform accordion, localized quotation marquee, student preview, teacher CTA. `LandingPage`, `LandingSignalCard`, `LandingQuoteMarquee`; static translated copy. | Header routes to student/teacher/login; preview CTA. CSS/card reveal animations. | **PARTIAL**. Brand and hierarchy are distinctive; no clear offer, teacher identity, contact path, or footer. Mobile first viewport is occupied by stacked metrics. |
| `/login` | Role switch, email/password; `LoginPage`, React Hook Form, auth context. | Login, password reset, register; `POST /auth/login`. | **READY** for basic flow, **PARTIAL** for end-to-end browser validation. Desktop screenshot shows clear form; mobile still needs interaction test. |
| `/register` | Student-only name/email/password form. | Create account, login; `POST /auth/register`. | **PARTIAL**. Real API; teacher onboarding has no public path by design. |
| `/forgot-password` | Email reset request. | Send, return; `POST /auth/forgot-password`. | **READY** structurally; email delivery depends on SMTP configuration. |
| `/reset-password/:token` | New password form. | Save, login; `POST /auth/reset-password/:token`. | **READY** structurally; test covers one-time token behavior. |
| `/privacy` | Storage, account and email explanations. | Back home; translated text. | **PARTIAL**. Present, but legal sufficiency is **UNKNOWN** and requires review. |
| `/student` | Schedule, three portal tiles, assignment/notification/contact overlays, homework detail. Real `GET /workspace`; Socket.IO. | Submit answer, open materials, view schedule. | **PARTIAL**. Real text submissions and schedule; no student file submission or standalone materials/recording library. Authenticated browser visuals **UNKNOWN**. |
| `/teacher` | Same shell with teacher controls, lesson planner, link student, assignment studio, review. Real API. | Add student, schedule, assign, review. | **PARTIAL**. Real workflows; authenticated browser UX **UNKNOWN**. |
| `*` | Localized not-found card. | Return home. | **READY**. |

**FACT** Student/teacher materials, recordings, profile and review page files are mostly three-line placeholders and are **not routed**. They are **MISSING as live pages**, not broken public routes. Avoid presenting them as finished or deleting them without a product decision. Responsive CSS exists for the landing, forms, workspace, menu and overlays; public desktop and mobile home screenshots were inspected, but protected responsive behavior is **UNKNOWN** without test accounts.

## Current Components

- **FACT** Shared: `MainHeader` with focus-trapped animated drawer; `SpeakQuickLoader`; `LanguageSwitcher`; `PrivacyControls`; auth provider and protected route.
- **FACT** Landing: animated signal cards, accordion, translated marquee, preview and teacher band.
- **FACT** Workspace: `WorkspaceDashboard`, `ScheduleOverview`, `HomeworkForms`, `HomeworkDetail`, `DataTable`; real API calls.
- **FACT** Generic `Button`, `Input`, `Badge`, `Sidebar`, `Topbar`, `AuthLayout` and role layouts exist; current route usage should be checked before extending them.
- **FACT** Browser inspection: home and login at desktop, home at mobile, plus public forms/privacy, anonymous `/student` and `/teacher` redirects, and not-found. Anonymous protected pages correctly show role-specific login. Screenshot inspection does not prove form submission or keyboard behavior.

## Current Dependencies

- **FACT** Frontend: React 19, React DOM 19, Vite 5, React Router 7, React Hook Form 7, TanStack Table 8, Framer Motion 12, Lucide, Socket.IO client, font packages, Three/R3F/Drei.
- **FACT** Backend: Express 5, Mongoose 8, bcryptjs, JWT, Helmet, CORS, express-rate-limit, Multer, Nodemailer, Socket.IO.
- **FACT** Backend tests use `node:test`, Supertest and `mongodb-memory-server`. No frontend test runner, lint script, or typecheck script.
- **INFERENCE** Three/R3F are candidates for dependency cleanup only after an import/deployment audit; no removal in this iteration.

## Current Backend

- **FACT** Express API under `/api`; controller/service/model separation. JWT Bearer auth, student/teacher/admin roles, password hashing, reset token hash and expiry, role middleware, global rate limit, Helmet, CORS.
- **FACT** Homework creation supports classwork/homework, text, due date, one private attachment (25 MB), resource URL and Zoom URL. Student reply is text-only. Notification writes are transactional and email delivery retries.
- **FACT** Lessons connect one teacher and one student; conflict checking and completion/cancellation are implemented. Realtime updates are scoped by auth.
- **FACT** Without MongoDB the server can start in development but workspace/auth routes return 503. SMTP is optional; reset links can be logged locally when SMTP is absent.
- **INFERENCE** Current global rate limit is a baseline, not a dedicated login/reset abuse policy. Upload MIME filtering trusts the client-declared type; content inspection and retention policy deserve review before production.
- **UNKNOWN** Production deployment, monitoring, backup and operational alerting.

## Current Database

**FACT** MongoDB via Mongoose. Atlas is documented in README; local tests use an isolated replica set. Actual production cluster health is **UNKNOWN**.

| Entity | Fields, relations and indexes currently present |
| --- | --- |
| User | ObjectId PK; name, unique lowercase/indexed email, hidden passwordHash, indexed role, emailVerified, reset token hash/expiry, lastLoginAt, timestamps. Roles: student/teacher/admin. |
| StudentProfile | ObjectId PK; unique student FK to User, array of teacher FKs with index, timestamps. |
| Lesson | ObjectId PK; teacher/student FKs, startsAt, durationMinutes, Zoom URL, notes, status, timestamps; teacher/date and student/date indexes. |
| Homework | ObjectId PK; teacher/student FKs, workType, title, instructions, dueAt, resource/Zoom URLs, status, embedded attachment metadata and submission, timestamps; teacher/date and student/date indexes. |
| Notification | ObjectId PK; recipient FK, homework FK, type, title, message, read/email delivery fields, timestamps; recipient/date, unique homework/type, delivery indexes. |

**FACT** `Material.js` and `Recording.js` currently export enums only; there are no persisted material or recording collections. File bytes are stored privately on server disk and metadata in Homework. **INFERENCE** Disk storage needs a deployment/backup decision before multi-instance hosting.

## Current API

All paths below are prefixed with `/api`. **FACT** from route definitions and tests.

| Method | URL | Auth | Request / response / notable errors |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service/database status; health response. |
| POST | `/auth/register` | Public | Student name/email/password; 201 user + token; 400/409. |
| POST | `/auth/login` | Public | Email/password; user + token; 400/401. |
| GET | `/auth/me` | Bearer | Current user; 401/404. |
| POST | `/auth/logout` | Bearer | 204; frontend clears session token. |
| POST | `/auth/forgot-password` | Public | Email; generic response; SMTP dependency. |
| POST | `/auth/reset-password/:token` | Public | New password; user; 400 for invalid/expired token. |
| GET | `/workspace` | Any role | Role-scoped homework, lessons, contacts, notifications; 401/503. |
| POST | `/workspace/students` | Teacher/admin | Student email; linked contact; 403/404. |
| POST | `/workspace/lessons` | Teacher/admin | Student, start, duration, optional Zoom/notes; id; 400/403/409. |
| PATCH | `/workspace/lessons/:id/status` | Teacher/admin | Completed/cancelled; 204; 400/409. |
| POST | `/workspace/homework` | Teacher/admin | Multipart assignment, optional file/link/Zoom; id; 400/403. |
| GET | `/workspace/homework/:id/attachments/:attachmentId` | Owner | Private download; 401/403/404. |
| POST | `/workspace/homework/:id/submit` | Student | Text answer; 204; 400/403/409. |
| POST | `/workspace/homework/:id/review` | Teacher/admin | Feedback/grade; 204; 400/403/409. |
| PATCH | `/workspace/notifications/:id/read` | Owner | 204; 404. |

**FACT** Client API base comes from `VITE_API_URL` or localhost:5050. Login/register/reset pages call `fetch` directly; workspace uses `apiRequest`, so response/error handling is duplicated.

## Tadestim Reference Analysis

Observed on [Tadestim home](https://tadestim.com/), [B2 course](https://tadestim.com/b2-deutschkurs), [marathon page](https://tadestim.com/marathon), and [imprint](https://tadestim.com/impressum) on 2026-10-01. These observations are about UX patterns, not assets or copy to reuse.

- **FACT** Home takes a visitor from a clear category/benefit hero to a course choice, testimonials, author credentials and legal/footer links. Persistent navigation links to meaningful page anchors and account actions.
- **FACT** Course page makes level, duration and format scannable, then explains outcomes, curriculum, platform, tariffs, FAQ and reviews; CTAs recur at decision points.
- **INFERENCE** This structure lowers uncertainty before commitment because offer, proof, price and next action appear in one journey.
- **UNKNOWN** Internal conversion metrics, real mobile performance, and exact animation timing; these cannot be inferred from the public markup alone.
- **Product boundary:** Tadestim sells self-paced courses. SpeakQuick currently offers a teacher/student classroom. A course catalog, cart, checkout, pricing tiers, reviews or admin CMS should **not** be copied or built without confirming SpeakQuick's business model and consent for testimonials.

## Gap Analysis

| Area | Our site | Tadestim reference | Missing / improvement | Priority |
| --- | --- | --- | --- | --- |
| Design / colors / typography | Distinctive graphite-orange cards and mixed fonts, but some older green/blue rules remain | Cohesive hierarchy across sections | Audit contrast and consolidate visual roles without rebrand | P1 |
| Navigation | Shared header and drawer | Offer-oriented section navigation | Give first-time visitor a clear next step; verify mobile drawer visibility/focus | P1 |
| Homepage / hero | Metrics before any plain-language offer | Benefit-led first viewport | Explain service, audience and next action above metrics | P0 |
| Cards / product pages | Strong interactive cards; no public service detail page | Scannable course comparisons/detail | First define actual lesson/service offer; no course catalog by default | P1 |
| CTA / conversion | Login/register and teacher page links | Repeated relevant CTAs | Teacher contact/onboarding journey and visitor CTA | P0 |
| Reviews / proof | No verified testimonials or teacher bio | Testimonials and author credibility | Add only with real consent and verified facts | P2 |
| Pricing | None | Course tariffs | Business decision and actual rates required; not a code defect | P2 |
| FAQ | None | Answers near purchase decision | Add concise genuine questions after offer is defined | P2 |
| Forms | Working auth/workspace forms | Contextual conversion forms | Unify API handling and improve errors; teacher inquiry if approved | P1 |
| Footer | No public footer | Legal and section links | Compact branded footer with privacy/contact | P1 |
| Responsive / mobile | Breakpoints exist; home cards become a long stack; cookie panel dominates screenshot | Mobile-first journey | Reduce first-screen density and validate 320-390px controls | P0 |
| Animations | CSS + Framer Motion; 3.4s full-screen loader | Motion supports content | Remove unnecessary navigation blocking; reduced-motion audit | P0 |
| SEO | Generic title, no description/canonical/OG/sitemap/robots | Product pages have descriptive content | Public-page metadata and heading audit; avoid exposing private routes | P1 |
| Accessibility | Labels and focus states present; dialogs partly hand-rolled | Clear navigation and controls | Test focus return/trap in workspace overlays and contrast | P1 |
| Performance | 535 KB JS build warning; legacy 3D dependencies | Media-heavy but purposeful | Measure bundle and remove unused code after import audit | P1 |
| Authentication | Real JWT, hashing, roles, reset | Separate account platform | Browser E2E, auth-specific rate limits and token storage review | P1 |
| Backend / API | Functional classroom API | Different course-commerce backend | Preserve current model; improve hardening and coverage | P1 |
| Database | Real Mongoose models | Not publicly observable | Backup/storage deployment decision; no speculative new tables | P1 |
| Admin | Role exists, no admin interface | **UNKNOWN** | Decide whether actual operations require one | P3 |

## Missing Features

- **FACT** No public teacher identity/contact route, offer explanation, FAQ, footer, standalone material/recording library, student upload answer, or frontend automated tests.
- **INFERENCE** A simple teacher inquiry path is more valuable than a shopping cart for this product today.
- **UNKNOWN** Whether SpeakQuick sells private lessons, cohorts, courses, or a mixture; price, teacher consented bio, schedule availability, and testimonial rights.

## Existing Problems

1. **P0 FACT** `SpeakQuickLoader` displays a blocking full-screen animation for 3.4 seconds on initial load and header navigation, even for same-page platform links. This delays visible content and creates a high friction first impression.
2. **P0 FACT** Public landing opens with example student metrics and only later explains the platform. Those metrics are static examples, not the visitor's account; the implied personalization can mislead.
3. **P0 FACT** Mobile screenshot shows cookie controls occupying much of the first viewport and covering landing content. Need interaction/layout verification at 320-390px before changing privacy behavior.
4. **P1 FACT** Route files for materials/recordings/profiles are placeholders and not in `AppRouter`; `Material` and `Recording` are enum-only. Do not surface these as functional.
5. **P1 FACT** `workspace.css` contains successive teacher theme blocks that override one another; difficult to predict final colors. Global styles also contain legacy selectors and undefined `var(--ink)`/`var(--line)` references.
6. **P1 FACT** Auth forms bypass the shared API helper; errors are not consistently localized. Upload validation checks declared MIME only.
7. **P1 FACT** Index HTML has only a generic title and no description/OG/canonical. No visible sitemap or robots file.
8. **P1 FACT** No frontend unit/E2E, lint, or typecheck command. Backend tests cover core role/workspace flows but not frontend journeys.
9. **UNKNOWN** Authenticated teacher/student visual behavior in a real browser: no test accounts were used during this audit.

## P0 Tasks

1. **One iteration:** Reduce/remove the blocking loader on routine navigation while preserving the brand moment where valuable. Files: `SpeakQuickLoader.jsx`, `MainHeader.jsx`, loader CSS. Check every route, reduced motion, no flash and keyboard access. Risk: lost transition state.
2. **One iteration:** Clarify the landing's service offer and primary action before static metrics. Files: `LandingPage.jsx`, translations, scoped CSS. Requires business wording/teacher contact decision. Risk: inventing claims.
3. **One iteration:** Make cookie consent and mobile header usable without occluding the first viewport. Files: `PrivacyControls.jsx`, privacy CSS, header CSS. Preserve consent semantics. Risk: legal/consent regression.

## P1 Tasks

- Consolidate CSS colors and teacher overrides only after screenshot baseline.
- Add compact footer and verified privacy/contact links.
- Audit workspace modal focus and responsive layout with test accounts.
- Add descriptive public metadata and clean heading hierarchy.
- Unify auth API error handling; add frontend smoke/E2E tests and security-focused backend tests.
- Review upload content validation and private-file storage plan.
- Bundle audit before removing any seemingly unused library.

## P2 Tasks

- Teacher bio, genuine testimonials, FAQ and transparent lesson format once copy/consent are available.
- Dedicated materials/recordings only after real data model and user journey are agreed.
- GSAP enhancements after P0 content and navigation are stable.
- Pricing only after a confirmed offer and business rules.

## GSAP Strategy

- **FACT** GSAP is not installed. Do not install it during this audit; the first GSAP integration is a separate tested task after the P0 navigation/content work. Confirm current compatible version from official GSAP documentation at that time.
- Keep CSS for hover/focus, card color reveals and simple menu transitions. Keep Framer Motion already used by the drawer unless there is a measured reason to migrate it.
- First candidate: one coordinated landing section reveal with `gsap.context()` and cleanup inside React effect, potentially `ScrollTrigger`; no global per-card triggers. Use `gsap.matchMedia()` for desktop/tablet/mobile only if different behavior is necessary.
- Proposed motion language (**INFERENCE**, to validate in prototype): short 0.18-0.28s control feedback, 0.45-0.7s section entrance, 0.05-0.08s stagger, restrained power2/power3 easing. No perpetual parallax on mobile.
- `prefers-reduced-motion`: content visible immediately, no ScrollTrigger or hidden initial state. Animate transform/opacity; kill triggers/context on unmount and route changes. Measure layout shifts and long tasks.

## Frontend Roadmap

| Iteration | Files / components | Dependencies, change and risk | Acceptance criteria |
| --- | --- | --- | --- |
| 1 | Loader, header, loader CSS | No new dependency; remove unnecessary blocking, preserve navigation | All public routes accessible immediately; no console errors; reduced motion and mobile pass |
| 2 | Landing, translations, scoped CSS | Real offer/CTA copy from owner; move example metrics behind explanation | Visitor can identify who/what/how to start in first viewport; EN/DE/ES verified |
| 3 | Privacy controls and responsive CSS | Preserve current consent storage | Consent controls usable at 320px without blocking navigation |
| 4 | Footer, metadata | Approved contact/legal copy | Footer links resolve; public page metadata valid |
| 5 | Workspace modal and auth smoke tests | Test teacher/student accounts in isolated DB | Assign/submit/review/calendar, focus, mobile and errors pass |
| 6 | One GSAP prototype | Install compatible package only then; coexist with Framer Motion | One coordinated reveal, cleanup/reduced-motion tests, no bundle regression |

Do not bundle these iterations into one redesign. Each is implemented, verified and reported before starting the next.

## Backend Roadmap

1. Preserve Express/Mongoose and current working auth/workspace flows. Add contract and security tests for existing endpoints before modifying behavior.
2. Determine production storage/backup for private attachments, SMTP configuration and operational monitoring. Test one decision at a time.
3. If teacher inquiry is approved, define a minimal contact-request lifecycle and abuse controls; avoid a generic CMS/admin system without need.
4. If standalone materials/recordings become a real workflow, design entities and permissions before adding API or pages.
5. Consider admin operations only after identifying a real task that teacher role cannot perform.

## Database Roadmap

- **FACT** Existing entities and indexes above are the baseline; keep normalized user/lesson/homework relations and embedded one-to-one submission/attachment where appropriate.
- **INFERENCE** Potential future `ContactRequest`: ObjectId PK, name/email/message, locale, consent timestamp, status, createdAt; index on status/createdAt. Add only after inquiry workflow approval.
- **INFERENCE** Potential future `Material`/`Recording`: owner teacher FK, optional student/lesson FK, kind, title, private asset reference or safe URL, timestamps; index owner/date and recipient/date. Do not persist until permissions, retention and usage are specified.
- **UNKNOWN** Current backup policy, production index health, data-retention requirements and capacity targets.

## API Roadmap

- Preserve existing endpoint contracts above. Add request/response/error examples to tests or API documentation before change.
- **INFERENCE** If inquiry flow is approved: `POST /api/contact-requests` (public, validated name/email/message/consent; 202, 400, 429), plus restricted management only if needed. No endpoint without actual workflow.
- **INFERENCE** For future materials/recordings, endpoints must be role- and ownership-scoped; exact methods/URLs remain **UNKNOWN** until product requirements are set.
- Introduce consistent client error mapping and localization without changing server error codes or leaking secrets.

## Testing Strategy

- **FACT** On 2026-10-01, backend tests passed: 11/11 (auth, roles, reset, linked students, schedule conflicts, transactional homework/notifications, submissions/reviews, email retry, socket auth). Frontend production build passed with one >500 KB chunk warning.
- **FACT** Public routes were opened in headless Chrome at desktop; home was also screenshotted at mobile width. Anonymous `/student` and `/teacher` redirected to login. Authenticated workspace screenshots and real email delivery were not tested.
- For each frontend iteration: build, route smoke, console errors, 320/390/768/1440 screenshots, keyboard/focus/reduced motion, localized EN/DE/ES copy, no API regression.
- For backend iterations: isolated replica-set tests, authorization/validation/negative paths, then frontend integration against a test account. Never use production credentials for automated tests.

## Next concrete step

Implement **P0 iteration 1 only**: remove the 3.4-second forced loader from routine navigation, keeping the header and route transitions functional. First capture baseline timing and usages; then edit the loader/header minimally and verify desktop/mobile routes, console and reduced-motion behavior. Do not install GSAP or change backend in that iteration.
