# EnvEasy

Get any Node.js project running locally with a single command.

EnvEasy detects your project's setup requirements, validates your environment, and guides you through everything needed to go from `git clone` to running dev server.

```
npx enveasy init    # scan project → generate enveasy.json
npx enveasy doctor  # validate local environment
npx enveasy up      # full setup: validate → install → prompt env vars → start (coming soon)
```

---

## The Problem

Every Node.js project has the same undocumented ritual:

- Which Node version? Check `.nvmrc`, or `package.json`, or ask someone.
- `npm install` or `pnpm install` or `yarn`?
- Which env vars are required? Copy `.env.example`, fill in the blanks, guess the values.
- Run migrations? Seed the database? The README might say. Or might not.

EnvEasy captures this knowledge in a machine-readable `enveasy.json` and automates the validation.

---

## Commands

### `enveasy init`

Scans the project and generates `enveasy.json`.

Auto-detects:
- **Node version** — from `engines.node` in `package.json`, `.nvmrc`, or `.node-version`
- **Package manager** — from lockfile (`pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`)
- **Required env vars** — key names from `.env.example` or `.env` (never reads values)

```
EnvEasy › init

  ✓  runtime.node      22.x         [from package.json]
  ✓  packageManager    pnpm         [from lockfile]
  ✓  env               3 vars       [from .env.example]
  ~  commands.install  pnpm install [inferred]
  ~  commands.dev      pnpm run dev [inferred]

  Wrote enveasy.json
```

Options: `--force` to overwrite without prompting.

### `enveasy doctor`

Validates your local environment against `enveasy.json`.

Checks:
- Node version matches requirement (supports `>=`, `^`, `~`, `X.x`, exact)
- Package manager binary is available on PATH
- All required env vars are present in `.env`

```
EnvEasy › doctor

  Node version
  ✗  requires 22.x, found v18.19.0
     → run: nvm use 22

  Package manager
  ✓  pnpm found

  Environment variables
  ✗  DATABASE_URL      missing from .env
  ✓  STRIPE_SECRET_KEY present

  1 issue found.
```

Exits with code `1` if any checks fail — works in CI.

---

## `enveasy.json`

Human-readable, version-controlled. Commit it alongside your code.

```json
{
  "runtime": { "node": "22.x" },
  "packageManager": "pnpm",
  "env": ["DATABASE_URL", "STRIPE_SECRET_KEY"],
  "commands": {
    "install": "pnpm install",
    "setup": "pnpm prisma migrate dev",
    "dev": "pnpm run dev",
    "test": "pnpm test"
  },
  "notes": ["Requires PostgreSQL running locally"]
}
```

Edit it freely after `init` generates it — the detected values are a starting point, not locked in.

---

## Installation

No install required — use `npx`:

```bash
npx enveasy init
```

Or install globally:

```bash
npm install -g enveasy
```

---

## Development

```bash
git clone <repo>
npm install

npm run build       # compile → dist/index.js
npm test            # run all tests (vitest)
npm run test:watch  # watch mode
npm run typecheck   # type check without building
```

Tests use isolated fixture directories — no shared state between test runs.

---

## Roadmap

| Phase | Status | Scope |
|---|---|---|
| **Phase 1** | ✅ Done | `init`, `doctor`, Node/lockfile/env detection |
| **Phase 2** | Planned | `up` command, interactive env prompts, config generation |
| **Phase 3** | Planned | Broader detection, package manager hints, docs |
| **Phase 4** | Future | Multi-language, integrations, team workflows |

---

## Design Principles

- **Zero secrets logged** — env var values are never read, printed, or stored
- **Minimal dependencies** — one runtime dep (`commander`); fast `npx` cold start
- **Detected vs. inferred** — output always shows where each value came from
- **Preview before change** — destructive actions prompt for confirmation
- **CI-friendly** — `doctor` exits 1 on failure, works in pipelines
