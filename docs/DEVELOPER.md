# JEE EDGE 100 — Developer guide

> Looking for how to *use* the site? See the [main README](../README.md).

A structured JEE Main 2027 preparation platform for the months before the exam. Students work through concepts, formulas, practice, mock tests and revision. Marks, mastery, plans and rankings come from **fixed, predictable logic**. AI (Google Gemini or Anthropic Claude, chosen by `AI_PROVIDER`) is optional, off until a key is set, and never decides marks. See the [feature checklist](FEATURES.md) and [how the content was checked](CONTENT-REVIEW.md).

> Every concept must be understood. Every formula must be justified. Every mistake must be corrected. Every important question must teach something.

---

## 1. Content status (read this first)

The app holds a starter content library. It is real content, not placeholder text. *Checked* below means read with AI help and tested by script; **no outside teacher has signed it off** ([details](CONTENT-REVIEW.md)):

| Content | Included | Status |
|---|---|---|
| Syllabus: 3 subjects, 54 chapters, 114 topics with subtopics | Mapped line by line to the official JEE Main 2027 syllabus (verified 18 Nov 2026); material beyond it is labelled | Published |
| Master notes (17 sections + formula sheet) | **All 114 topics** | Published · Checked |
| Formula sheets | Every topic, each formula with its validity condition; combined page `/formulas/sheet`; `npm run check:content` audits 184 standard JEE formulas | Published · Checked |
| Formula Lab entries (all 21 fields + derivation steps) | 15 formulas | Published · Checked |
| Formula comparisons | 7 (velocity vs speed, order vs molecularity, …) | Published · Checked |
| Question Gym questions (levels 1–5; full solutions, every option explained) | 634 original practice questions: **every one of the 114 topics** has a five-level set. Levels 1–4 use the JEE Main formats (single-correct MCQ, numerical). Level 5 adds the JEE Advanced formats: 50 multiple-correct questions (with one, two, three or four correct options) and 9 matching-list questions. All 273 numerical answers are recomputed independently by `npm run test:answers` | Published · Checked |
| Mock tests | Full Mock Test 1 (75 questions, JEE pattern) and Starter Mock 1 (30) | Published |
| Exam Playbook | Separate JEE Main 2027 and JEE Advanced 2027 strategies (`/strategy`); official rules and recommendations labelled separately | Published |
| Paragraph questions (JEE Advanced format) | 4 paragraphs, 12 questions, written for this app and recomputed by `npm run test:unit` | Published · Not signed off |
| Interactive simulations (Concept Studio) | 31 | Published · Checked |
| Named reactions · inorganic exceptions · concept flashcards | 18 · 16 · 24 | Published · Checked |
| Periodic table data (118 elements) + configuration exceptions | Reference data | — |
| **Previous-year question papers** | **52** | JEE Main 2022 (June, July), 2023 (April) and 2026 (January, April), as PDFs and as tests. 3 papers are marked with answers worked out here, not an official key |
| **Previous-year questions with solutions (2022–2026)** | **None** | **Empty on purpose** |

**About the starter content.** It was written while the app was being built. A review by a subject teacher is still worth doing. New, imported or edited items show *Not checked yet* until an admin marks them.

**About the PYQ papers.** `content/pyq-papers/{year}/` holds the PDFs and `papers.json` lists them (date, session, shift, pages, size). `/pyq` shows the list by year, and `/api/pyq-papers/{id}` serves a paper to signed-in users only. To add a paper, put the PDF in its year folder and add its entry to `papers.json`; the end-to-end test checks that every listed file opens. The questions are NTA's; only the sheet layout is ours. In the 15 April 2023 Shift 1 paper, 37 questions were translated from Hindi and are marked. The 28 June 2022 Shift 2 paper is missing because the supplied file was a copy of 27 June Shift 2. These PDFs are not part of the GitHub Pages site.

**Papers as tests.** `prisma/pyq-exams.ts` makes one test per paper (`pyq-{paper}`, series `PYQ`) from `content/pyq-papers/exams/{paper}.json` and the question pictures in `content/pyq-papers/questions/{paper}/NN.webp`. In the JSON, `n` is the number, `s` the section, `c` the chapter, `l` the name of a chapter that has left the syllabus, `t` M or N, `a` the accepted answers, `bonus` a question with full marks for all, `key` where the answers come from. The seed skips a paper whose file has not changed. The questions are `reserved`, so they stay out of practice lists. Chapters were assigned by a program and corrected by hand, so expect a few wrong ones. `npm run test:pyq` sits all of them.

**Percentile and rank card.** `src/lib/percentile.ts` holds the 2026 curve, NTA's cutoffs and the candidate count, with sources. Update that one file when a new year's figures are out. It shows only for papers of 300 marks with 100 in each of the three subjects.

**About single PYQs.** The app does not invent, reconstruct or "recall" exam questions. The PYQ library, filters, year- and shift-wise papers and timed PYQ tests are all built and working. They fill up when you import papers from a **licensed or official source** through *Admin → Questions → Bulk import*. The importer refuses any PYQ that is missing its year, session, shift or source attribution.

To load the last five years: download the official question papers and final answer keys NTA publishes for each session and shift (jeemain.nta.nic.in); have a subject expert enter each question, its options, the official answer and a worked solution in the JSON format shown on the import page (`source: "PYQ"` with year, session, shift, date and `sourceAttribution`); import, review and publish.

**What students see where content is missing.** Topics, chapters and Gym sets without content show a *content pending* notice. Students never get filler text.

## 2. Syllabus and exam pattern

- **JEE Main 2027.** Every chapter, topic and subtopic was compared with the official *Syllabus for JEE (Main) - 2027* PDF (linked as "Syllabus" on jeemain.nta.nic.in, uploaded 24 Oct 2026; verified 18 Nov 2026). Subtopics follow the 2027 wording. Material the platform still teaches but the 2027 text does not list (for example planes in 3D, scalar triple product, tangents and normals, mean value theorems, trigonometric equations, radioactivity, potentiometer, Carnot engine, Doppler effect, Faraday's laws of electrolysis, oxoacid structures) is stored in `beyondMain` and labelled *Beyond JEE Main 2027* on topic pages and in formula sheets. Source and date: `SYLLABUS_SOURCE` in `content/syllabus.ts`.
- **JEE Advanced 2027.** Organised by IIT Delhi. The exam is on Sunday 23 May 2027 (announced 13 Nov 2026). Its syllabus page still said "Coming soon" on 19 Nov 2026, so no Advanced mapping is claimed yet (`ADVANCED_SYLLABUS.status = "pending"`). The Main and Advanced syllabi are not assumed to be the same.
- **Default exam pattern.** Confirmed against the **JEE Main 2027 Information Bulletin** (NTA): 75 questions (20 MCQ + 5 numerical per subject, all compulsory), 300 marks, 3 hours (4 hours for PwD/PwBD candidates eligible for a scribe), +4 / −1 / 0 in both sections. Section B answers are integers; a decimal answer is rounded to the nearest integer. Sessions: 20–24 and 28 Jan 2027, and 2–7 Apr 2027; ranking uses the better of the two NTA scores. Pattern, marking scheme, exam dates and syllabus version are editable in *Admin → Exam configuration* without code changes.
- **Question formats.** Mocks and timed tests use only the JEE Main formats, and mock numericals all have integer answers. Gym Level 5 also uses the JEE Advanced formats. Multiple-correct follows the recent-paper rule: +4 for exactly the correct set; otherwise +1 for each correct option chosen if no wrong option is chosen; −1 if any wrong option is chosen. Matching uses +4 / −1. These are the JEE Advanced 2026 Paper 1 marks; each JEE Advanced paper prints its own scheme, so treat this one as practice.

## 3. Tech stack

- **Frontend:** Next.js 14 (App Router) and TypeScript, Tailwind CSS, Framer Motion, Lucide icons, Recharts, KaTeX, and SVG/Canvas simulations.
- **Backend:** Next.js route handlers, Zod validation, Prisma ORM and **PostgreSQL**.
- **Auth:** server-side sessions. A random token sits in an httpOnly cookie, and only its SHA-256 hash is stored in the database. Passwords are hashed with bcrypt (cost 12). Roles are `STUDENT` and `ADMIN`.
- **Local database:** `embedded-postgres` runs a real PostgreSQL 18 server from `node_modules`. You do not need Docker or a system install.
- **Fonts:** system font stacks, so the build never downloads fonts.

## 4. Local setup

Requirements: Node.js 20 or later.

```bash
npm install
```

```bash
cp .env.example .env
```

Start PostgreSQL in its own terminal and leave it running. The first run initialises `./.pgdata` with UTF-8 encoding.

```bash
npm run db:local
```

In a second terminal, create the tables and load the content library:

```bash
npx prisma migrate deploy
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open http://localhost:3100.

**Seeded local accounts.** These demo passwords are used only when `NODE_ENV` is not `production`. With `NODE_ENV=production` the seed refuses the defaults: set `SEED_ADMIN_PASSWORD` / `SEED_STUDENT_PASSWORD` (12+ characters) or the accounts are skipped.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@jee-edge.local` | `Admin@JeeEdge2027` |
| Student | `student@jee-edge.local` | `Student@JeeEdge2027` |

You can also register a new student account from the sign-in page.

**Using your own PostgreSQL.** Point `DATABASE_URL` in `.env` at it and skip `npm run db:local`.

### Scripts

| Script | What it does |
|---|---|
| `npm run db:local` | Starts the embedded PostgreSQL on port 5433 |
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server (port 3100) |
| `npm run db:migrate` | Creates a new migration after a schema change |
| `npm run db:deploy` | Applies migrations (production) |
| `npm run db:seed` | Loads or refreshes the content library. Idempotent: it never rebuilds a mock that students have attempted |
| `npm run student:reset -- <email>` | Clears one student's activity (attempts, plan, mistakes, …) and keeps the account |
| `npm run typecheck` | Runs the TypeScript check |
| `npm run check:content` | KaTeX compiles in every note and question; MCQs have exactly one key and an explanation for every option; topic slugs exist; no duplicate questions; every numerical answer recomputed independently; 184-item formula checklist; periodic-table data consistency |
| `npm run test:answers` | Recomputes all numerical Gym answers by an independent method (simulation, enumeration, numerical integration) |
| `npx tsx scripts/list-coverage.ts` | Which chapters and topics have Gym questions, by level (`--all` lists every chapter) |
| `npm run test:mocks` | Checks the five 2027 mocks: 20 + 5 per subject, LaTeX, topics, duplicates, spread of the key, and 305 of the 375 answers recomputed from the text students see. The other 70 are conceptual and are listed in the file |
| `npm run test:unit` | Marking scheme, SRS intervals, mistake ladder, plan budgets/phases, Gym unlocks, mastery, rate limiter |
| `npm run test:platform` | Against a running server: exam start races, late saves, server timing, camera consent and warnings, rankings, JEE Advanced marking, learning path, AI without a key, arena, offline answers, community and moderation, versions, no secrets in browser code |
| `npm run test:pyq` | Against a running server: sits all 52 past papers, checks full marks, the "any 5" rule, blank papers and picture access |
| `npm run test:features` | Against a running server: practice sets, daily plan, reports and notifications, formula recall, Advanced arena, pictures, premium limits, AI failures. The AI part needs the stand-in described at the top of the file |
| `npm run test:upgrade` | Copies the test database into the previous version, upgrades it and compares every old value |
| `npm run build:host` | Migrations, seed and build in one step, for hosts such as Hostinger ([guide](DEPLOY-HOSTINGER.md)) |
| `npm run test:e2e` | Against a running server: auth, rate limit, CSRF/Origin, IDOR between two students, admin-only APIs, multiple-correct partial marking and matching scoring, full 75-question mock scoring, mid-mock solution lock, re-seed safety, mistakes, flashcards, plan + recovery, analytics, page renders. Creates and deletes throwaway users |
| `npm run test:crawl` | Against a running server: follows every internal link as student and admin and reports any 4xx/5xx |

## 5. What's inside

| Module | Route | Highlights |
|---|---|---|
| Dashboard | `/dashboard` | Exam countdown (configurable), syllabus completion per subject, daily target, streak, accuracy, mock score trend, weak and strong chapters from recorded performance, today's plan, items due, recently studied |
| Syllabus & Master Notes | `/syllabus`, `/chapter/[slug]`, `/topic/[slug]` | 17-section notes with live embedded simulations, search inside notes, text highlighting, bookmarks, autosaved personal notes, completion and revision tracking, printable revision sheet (`/topic/[slug]/sheet`) |
| Concept Studio and labs | `/studio`, `/labs/[subject]` | 31 simulations with play/pause, restart, 0.25×–2× speed, timeline scrubbing, step mode and parameter sliders, plus the 8-part lesson around each |
| Formula Lab | `/formulas` | Search and filter, all 21 fields per formula, derivation steps, comparisons, flashcard revision |
| PYQ Library | `/pyq` | Filters for year, subject, chapter, difficulty, unsolved, incorrect, bookmarked and attempted; year- and shift-wise papers; timed PYQ tests |
| Question Gym | `/gym` | 5 levels per topic, unlocked by configurable accuracy and completion rules (enforced on the server), full solutions after submission, time tracking |
| Mistake Notebook | `/mistakes` | Auto-captured wrong answers, 6 error categories, personal observations, re-attempts on a 1/3/7/15-day schedule, repeated-mistake and weak-topic views |
| Exam Simulator | `/exams` | CBT interface (palette, save & next, mark for review, clear, subject tabs, server-synced timer, auto-submit), negative marking, chapter or custom tests, detailed analysis with mistake classification |
| Adaptive Practice | `/practice` | Sets by chapter, topic, type, difficulty, exam and source; follows topic scores; timed or not; saved |
| Advanced Arena | `/advanced` | Timed JEE Advanced challenges with paragraphs and part marks |
| Learning Path | `/path` | Lesson, adaptive practice, check, next topic |
| Doubts, quiz, search, Smart Notes | `/doubts`, `/quiz`, `/bank`, `/smart-notes` | All work without AI; written explanations need a key |
| Question reports | `/admin/reports` | What students reported; closing a report tells them |
| Rankings | `/rankings` | First attempts, marked on the server; flagged attempts wait for an admin |
| Arena, challenges, community | `/arena`, `/challenges`, `/community` | Answers stay on the server; posts are moderated |
| Offline | `/downloads`, `/offline` | `public/sw.js` keeps the reader page; chapters and waiting answers are in IndexedDB |
| Study Planner | `/plan` | 4 phases (days 1–15, 16–30, 31–45, 46–60), daily budget capped to your hours, weekly buffer days, missed-task recovery, mock days, completion tracking |
| Chemistry Lab | `/chemistry` | Interactive periodic table (trend colouring), configuration explorer with verified exceptions, VSEPR visualiser, organic reaction map with shortest-route finder, conversion practice, named reactions, inorganic exceptions |
| Revision Centre | `/revision` | Spaced-repetition flashcards (formula, concept, reaction), incorrect and difficult questions, bookmarks, summary sheets, graphs and diagrams, 1-, 3- and 7-day tracks |
| Analytics | `/analytics` | Studied, practised, revised and mastered tracked separately; subject accuracy, solving time, daily volume, weekly improvement, mock trend, formula and PYQ completion, chapter mastery table |
| Students | `/admin/students` | Every account from the app and the public site, with or without exams: name, email, phone, class, school, averages, all exams, weakest chapters; correct details, delete, CSV export |
| Exam marks | `/admin/results` | Every submitted exam: marks, search and filters, full report, PDF marksheet, CSV export |
| Admin CMS | `/admin` | Chapters and topics, notes editor with preview, formula editor (21 fields), question editor, bulk JSON import, animated-lesson editor, mock assembler, publish/review workflow, exam configuration |

**Layout and motion.** The student menu (`AppShell.tsx`) is Home plus five sections: Learn, Practise, Test, Improve and Focus. Phones get the same six as a bar along the bottom. Long pages are split with `Panels.tsx` (tabs whose choice is kept in the address). `Interactions.tsx` adds the button ripple, the light on cards and the loading bar; the styles are under "Motion" in `globals.css`. All motion is switched off for people who ask their device for reduced motion.

## 6. How the rules work

- **Mastery.** Six levels from Not Started to Mastered, worked out in `src/lib/mastery.ts` from the last 20 different questions. Mastered needs a score of 85 over 10 questions, 3 of them at level 4 or 5, and a revision on a later day. Reading notes or spending time never raises it.
- **Camera-checked tests.** Every new attempt needs the camera; the API refuses a start without the student's agreement. Built tests and quizzes also start on the check page. Rules are in *Exam configuration*. Defaults: 3 warnings, then an admin looks; no pictures saved. If pictures are switched on, they need the student's separate consent and are deleted after 7 days. Nothing is decided automatically.
- **AI.** `src/lib/ai.ts` is the only place that calls Claude. Default model `claude-opus-5-6` (`AI_MODEL` changes it), 20 requests a student a day, repeated questions answered from a saved copy. Only the question text is sent, never the name, email or marks.
- **Gym unlock.** Level L+1 opens when level L is ≥ `minCompletion`% attempted at ≥ `minAccuracy`% accuracy. All attempts count, including retries. An unlocked level stays unlocked. A level with no published questions does not block progress. Locks are checked on the server.
- **Spaced repetition.** SM-2 style. The four grades (Again, Hard, Good, Easy) adjust the ease factor. First and second intervals and the maximum interval are configurable.
- **Mock scoring.** Uses the configured marking scheme. "Answered & marked for review" is evaluated; "marked" without an answer is not. Submission is atomic, so an auto-submit racing a manual submit cannot score twice.
- **Answer secrecy.** Correct options, explanations and solutions are never sent to the browser before the student submits.

## 7. Content architecture: adding content without code changes

- **Through the CMS:** add or edit chapters, topics, notes, formulas, questions, animated lessons and mocks. New or edited items are saved as **Draft / Pending review**. Publish them when ready, and mark them **Verified** once an expert has checked them.
- **No student uploads:** students cannot add files anywhere. File pickers belong only under `src/app/(app)/admin`; a unit test checks this.
- **Bulk import:** paste or upload JSON at *Admin → Questions → Bulk import*. The page shows the exact format. Every row is validated before anything is written.
- **Seed files:** the starter library lives in `content/*.ts` (version-controlled and reviewable in pull requests). `npm run db:seed` upserts it.
- **Text format** for notes, solutions and formula fields: a blank line separates paragraphs; lines starting with `- ` make bullets, `1. ` a numbered list and `> ` a callout. Inline maths uses `$…$`, display maths `$$…$$`, bold `**…**` and code `` `…` ``.

### Adding a simulation (needs code)

1. Write a `SimDef` in `src/components/studio/sims-*.tsx` with its params, `duration`, an optional `stepState`, and `render`.
2. Register it in `src/components/studio/registry.ts` and add its key to `src/lib/sim-keys.ts`.
3. Create the lesson text in *Admin → Animated lessons*, or in `content/animations.ts`.

## 8. Project structure

```
content/               starter content library (syllabus, notes, formulas, questions, reactions…)
prisma/schema.prisma   relational schema (users, sessions, syllabus, content, attempts, mocks, plans, SRS…)
prisma/migrations/     SQL migrations
prisma/seed.ts         idempotent content loader + local accounts
scripts/               local PostgreSQL launcher, student reset
src/app/(auth)         sign in / register
src/app/(app)          student modules + /admin CMS (sidebar layout)
src/app/(exam)         distraction-free CBT exam room
src/app/api            route handlers (auth, attempts, exams, plan, revision, admin…)
src/components         UI kit, rich-text/KaTeX renderer, question card, charts, Concept Studio
src/lib                auth, config, progress/mastery, SRS, plan generator, scoring, element data
```

## 9. Deployment

**On GitHub: the static edition.** GitHub Pages serves static files only, so it cannot run the full app's server and database. Instead, `.github/workflows/pages.yml` builds a **static edition** (`pages-site/`) on every push to `main` and publishes it to **https://ruchirachowdary-1836.github.io/JEE-EDGE-100/**. It reuses the same components and `content/` files and includes the syllabus, master notes, Concept Studio, Formula Lab, Question Gym (answers checked in the browser, progress saved in `localStorage`), Chemistry Lab and flashcards. It opens on a **landing page**; without `RESULTS_API` there is **no sign-in**: students type their name once and everything stays in the browser. With `RESULTS_API` set, students enter with an account and their marks go to the full app (see below).

The static edition also has:

- **Year-wise mock papers 2022–2026** (`/pyq`): one full paper per year in that year's JEE Main pattern (90 questions with "attempt any 5 of 10" numericals for 2022–2024; 75 compulsory questions for 2025–2026), 3-hour timer, subject tabs, NTA-style palette, +4/−1 marking. The questions are the platform's own original questions, not NTA's; the bank is small enough that later papers reuse some questions from earlier ones.
- **Five JEE Main 2027 mocks** (`content/mocks-2027/`): 375 original questions kept out of the Gym, drills and custom tests. The full app has them as ranked mocks, and keeps their questions closed everywhere else until the paper is taken.
- **PDF marksheets** (`src/lib/report.ts` for the analysis, `src/lib/marksheet-pdf.ts` for the layout), shared by both editions. Signature and stamp are in `src/lib/brand-assets.ts`; `scripts/brand/` has the sources.
- **JEE 2027 news** (`/news`): edit `content/news-2027.ts` and set `NEWS_CHECKED` to the date you checked it. It does not update by itself.
- **AIR 100 toolkit:** Command Centre (`/home`), Daily Challenge (`/daily`), Speed Drill (`/speed`), Target Tracker (`/target`), Chapter Priority Matrix (`/priority`), Mistake Notebook (`/mistakes`), Revision Scheduler (`/revise`), Focus Timer with study heatmap (`/focus`), Daily Goals (`/goals`), and a Mock Analyzer on every test result (time per question, time sinks, attempt rate, tips).

Accounts, the server-side exam simulator, the 60-day plan and the admin CMS exist only in the full app. Build it locally with `npm run pages:build` (output in `pages-site/out`).

The repo also runs **GitHub Actions CI** (`.github/workflows/ci.yml`) on every push: it starts PostgreSQL, applies migrations, seeds the content, typechecks and builds the full app.

**One-click hosting from the GitHub repo (Render).** `render.yaml` is a Render Blueprint. In Render choose *New → Blueprint*, connect this repository, and enter `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (and `SEED_STUDENT_PASSWORD`) when prompted. It creates a free web service and a free PostgreSQL database. Render's free database expires after 30 days unless upgraded. The first deploy also adds 15 invented students, named "Sample Student 01" to "15"; set `SAMPLE_STUDENTS=off` and deploy to remove them. To change the admin login later, edit the two `SEED_ADMIN_*` values and deploy again: the seed applies a changed value to the existing account and signs it out everywhere. A password changed on the Settings page is kept until those values change.

**Student accounts and marks on the public site.** GitHub Pages has no database, so accounts and marks live in the full app:

1. Host the full app (for example with the Blueprint above) and sign in as the admin.
2. In the GitHub repository open *Settings → Secrets and variables → Actions → Variables* and add `RESULTS_API` with the app's address, without a slash at the end. It overrides the default address in `.github/workflows/pages.yml`.
3. Run the *Deploy static edition to GitHub Pages* workflow again. The site now asks for name, email and phone. A known student goes straight in; anyone else continues to the create-account page.
4. If the static site has another address, add it to `RESULTS_ALLOWED_ORIGINS` on the app.

The app marks the answers again itself, so a changed score cannot be sent. Students have no password: email and phone together let them in, so the sign-in returns only the account name, and neither email nor phone is verified. An account needs the consent box ticked. Many students are under 18, so get a parent's or guardian's agreement, and delete a student's record from *Students* when asked. Exams finished before the account existed are not sent. A free Render database is deleted after 30 days: export the CSV or upgrade.

Any other Node host with a managed PostgreSQL also works (Railway, Fly.io, a VPS, and so on).

1. Create a PostgreSQL database and set these environment variables:
   - `DATABASE_URL`: the database connection string.
   - `SESSION_DAYS`: optional; defaults to 30.
   - `ANTHROPIC_API_KEY`: optional; switches on the AI features. `AI_MODEL`: optional.
   - `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`: **choose a strong password**. Optionally also `SEED_STUDENT_EMAIL` and `SEED_STUDENT_PASSWORD`, or delete the demo student after seeding.
2. Build: `npm ci && npm run build`. `postinstall` runs `prisma generate`.
3. On each release, run `npm run db:deploy`. Run `npm run db:seed` **once** for the initial content.
4. Start: `npm start` (port 3100; behind a proxy, map it or set `PORT` and change the script).
5. Cookies are set as `Secure` when `NODE_ENV=production`, so serve the app over HTTPS.

Vercel also works for the Next.js app with an external PostgreSQL. Use a pooled connection string and run the migrate and seed commands from your machine or CI.

## 10. Known limitations and next steps

- No outside teacher has reviewed the content (see §1).
- The AI features have only been tested without a key.
- A website cannot lock a computer. For a supervised room use Safe Exam Browser or a kiosk account.
- Formula Arena draws on 15 formulas, so rounds repeat until more are added.
- The rate limiter keeps its counts in memory, so run one server or move it to the database first.
- The PYQ library has papers for 2022, 2023 and 2026 only, without worked solutions; question-by-question practice needs licensed questions imported.
- Every topic has one five-level Gym set (5 questions). More questions per level would make the unlock rules more meaningful; `npx tsx scripts/list-coverage.ts --all` shows counts per level.
- The JEE Advanced 2027 syllabus mapping waits for the official publication (IIT Delhi's page said "Coming soon" on 19 Nov 2026).
- The GitHub Pages edition stores progress in the browser only (accounts and exam marks are on the server when `RESULTS_API` is set, see §9); the Progress page offers export and import.
- Animations pause when the browser tab is in the background (standard `requestAnimationFrame` behaviour).
