# Deploying to Hostinger

Render stays the live site until every check in step 6 passes on the new address. Nothing here removes it.

## 1. What you need

- **A plan that runs Node.js apps.** Hostinger lists Business web hosting and the Cloud plans ([guide](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)). A VPS also works.
- **PostgreSQL.** The app does not run on MySQL: its migrations and some queries are written for PostgreSQL. We found no managed PostgreSQL on Hostinger's web plans, so use a hosted one such as Supabase or Neon, keep the Render database and connect to its *external* address, or install PostgreSQL on a VPS.
- **Node.js 20** or later.

## 2. Back up the database first

Do this before every release that has a new folder in `prisma/migrations`. Use `pg_dump` from the same or a newer PostgreSQL version than the server.

```bash
pg_dump "$OLD_DATABASE_URL" --format=custom --no-owner --file=jee-edge-backup.dump
```

Test the backup by restoring it into an empty database, not the live one:

```bash
pg_restore --no-owner --exit-on-error --dbname="$NEW_DATABASE_URL" jee-edge-backup.dump
```

Keep the file private. It holds names, emails, phone numbers and password hashes.

## 3. Move the data

1. Choose a quiet time and tell students. Suspend the Render web service, so that no answers are saved to the old database after the copy.
2. Run the two commands above, old database to new.
3. Compare a few counts in both: `select count(*) from "User"`, `"Attempt"`, `"MockAttempt"`, `"MistakeEntry"`.

Skip this step if both sites will use the same database. In that case take a backup, and deploy the same version to both.

## 4. Create the app in hPanel

Choose *Websites → Add website → Node.js web app*, connect GitHub and pick the repository. Names in hPanel may change.

| Setting | Value |
|---|---|
| Framework | Next.js |
| Node version | 20 or later |
| Install command | `npm ci --include=dev` |
| Build command | `npm run build:host` |
| Start command | `npm start` (uses the host's `PORT`) |

`build:host` applies new migrations, loads the content library and builds. Migrations only move forward and the seed never touches student rows. If hPanel does not let you change the build command, run `npx prisma migrate deploy` and `npm run db:seed` from your computer with `DATABASE_URL` set to the new database, and leave the build as `npm run build`.

## 5. Environment variables

Set these in hPanel, never in the repository. The names are the same as on Render.

| Name | Needed | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Add `?sslmode=require` if the provider asks for it. With a pooled address, migrations need the direct one |
| `SITE_URL` | Yes | `https://your-domain`, set **before** building. Render fills this in by itself; Hostinger does not |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | First deploy | 12 or more characters |
| `SEED_STUDENT_PASSWORD` | No | Demo student. Skipped when empty |
| `AI_PROVIDER` | For AI | `gemini` or `anthropic` |
| `GEMINI_API_KEY` | For AI | Read on the server only |
| `GEMINI_MODEL` | No | Default `gemini-3.8-flash` |
| `ANTHROPIC_API_KEY`, `AI_MODEL` | No | Only for `AI_PROVIDER=anthropic` |
| `SESSION_DAYS` | No | Default 30 |
| `RESULTS_ALLOWED_ORIGINS` | Yes, if the public exam site sends results | Comma-separated |

## 6. Check the new address

- [ ] `/login` opens over HTTPS. Sign in as admin and as a student, then sign out
- [ ] An old student account signs in and its history is there
- [ ] A practice answer, a mock (save, reload, submit) and a mistake note are saved
- [ ] A student who opens `/admin` is sent away
- [ ] Doubt Solver answers, if a key is set
- [ ] Offline Study saves a chapter and opens it with the network off
- [ ] The link crawl passes. It signs in as the admin and the demo student and opens pages, so both `SEED_` passwords must be set: `E2E_BASE=https://your-domain npm run test:crawl`

Never run `test:e2e`, `test:platform` or `test:features` on the live site: they create and delete accounts.

## 7. Addresses to change

- **The app's own API** uses the same address as its pages, so there is no backend URL to change. Requests from other sites are refused, except to the results address below.
- **Sign-in** uses the app's own cookie, so there are no callback URLs to register. Students sign in again on the new address.
- **`pages-site/`** (the public GitHub Pages edition) sends results to the address in the GitHub repository variable `RESULTS_API` (Settings → Secrets and variables → Actions → Variables), or to Render when it is not set. Set it to the new address and run the Pages workflow again, only after the switch.
- **DNS**: point your domain to Hostinger last.

## 8. Going back

Until the switch is final, resume the Render service: its database was not changed. Answers saved on the new site after the move are not in the old database, so decide quickly.

Retire Render only after a full week without problems, and keep the last backup.
