# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

EnvEasy is a developer productivity CLI that helps developers get a Node.js project running locally with a single command. It detects setup requirements, validates the environment, prompts for missing config, and standardizes onboarding steps.

**Distribution:** via `npx enveasy <command>` — keep install size and startup time minimal.

## MVP CLI Commands

Three commands ship in the MVP:

- **`enveasy init`** — scan the project and generate `enveasy.json`
- **`enveasy doctor`** — validate local environment, report issues (wrong Node version, missing env vars, lockfile mismatches, broken setup)
- **`enveasy up`** — full setup flow: validate → switch/warn Node version → install deps → prompt missing env vars → run setup command → start dev server

## Auto-Detection Targets

Detection must be deterministic and safe. The tool infers:

- Node version from `engines.node` in `package.json`, `.nvmrc`, or `.node-version`
- Package manager from lockfiles (`package-lock.json` → npm, `yarn.lock` → yarn, `pnpm-lock.yaml` → pnpm)
- Required env vars from `.env.example`, `.env`, or project config
- TypeScript from `tsconfig.json`
- Build tool from config files then `devDependencies` (`vite`, `webpack`, `next`)
- Test framework from config files then `devDependencies` (`vitest`, `jest`, `mocha`)
- Database/ORM from config files then dependencies (`prisma`, `drizzle`, `sequelize`)

Show inferred vs. explicitly declared values separately; always allow user override.

## Config File: `enveasy.json`

```json
{
  "runtime": { "node": "22.x" },
  "packageManager": "pnpm",
  "env": ["DATABASE_URL", "STRIPE_SECRET_KEY"],
  "commands": {
    "install": "pnpm install",
    "setup": "pnpm prisma migrate dev",
    "dev": "pnpm dev",
    "test": "pnpm test"
  },
  "notes": ["Requires PostgreSQL locally"],
  "typescript": true,
  "buildTool": "vite",
  "testFramework": "vitest",
  "database": "prisma"
}
```

This file is human-readable and version-controlled. Never overwrite existing `.env` values without explicit user approval.

## MVP Boundaries

**In scope:** init, doctor, up commands; Node/JS projects only; local file updates; interactive env prompts; `enveasy.json` generation.

**Out of scope (do not add):** cloud dashboard, secret sharing, Dockerfile generation, CI/CD integrations, multi-language support, plugin marketplace.

## Key Design Constraints

- Cross-platform: macOS, Linux, Windows
- Minimal dependencies — keep runtime complexity low
- Never log or print secret values; never commit `.env` to git
- Output style: concise, grouped by phase, show exactly what was detected vs. inferred
- Users can preview actions before changes are made

## Commands

```bash
npm run build          # bundle with tsup → dist/
npm run dev            # tsup --watch (incremental)
npm test               # vitest run (all tests)
npm run typecheck      # tsc --noEmit
```

**Build gotcha:** `npm run build` fails in Claude's shell tool due to PATH lookup. Use `node_modules/.bin/tsup` directly instead.

## Architecture

Layered: detectors → commands → output

```
src/
  index.ts                  CLI entry (Commander.js)
  output.ts                 ANSI print helpers
  detectors/
    node.ts                 reads engines.node → .nvmrc → .node-version
    packageManager.ts       reads lockfiles to infer pm
    env.ts                  reads .env.example / .env (keys only, never values)
    typescript.ts           detects tsconfig.json
    buildTool.ts            detects vite/webpack/next from config files or devDeps
    testFramework.ts        detects vitest/jest/mocha from config files or devDeps
    database.ts             detects prisma/drizzle/sequelize from config files or deps
  commands/
    init.ts                 writes enveasy.json
    doctor.ts               validates node version, pm binary, env vars
  helpers/
    prompt.ts               readline confirm/promptValue helpers
    spawn.ts                spawns child processes with inherited stdio
tests/
  fixtures/                 static fixture dirs (never write to these)
  commands/                 integration tests (write to mkdtemp copies)
  detectors/                unit tests
```

## Implementation Status

- **Phase 1 (complete):** `init` + `doctor` commands, core detectors
- **Phase 2 (complete):** `up` command, interactive env prompts, dev server
- **Phase 3 (complete):** 4 new detectors, PM install hints, conflicting lockfile warning, 35/35 tests passing

## Gotchas

- **Test fixture writes:** Always copy fixtures to a `mkdtemp` temp dir before writing. Vitest runs workers in parallel and shared fixture writes cause race conditions.
- **`nodeVersionMatches`:** Handles `>=`, `^`, `~`, `X.x`, bare major, and exact versions — check this function before adding new semver logic.
- **PATH in shell:** `npm run build` / `npm run dev` may fail in the shell tool; call `node_modules/.bin/tsup` directly.
- **Mocking `execFile`:** `vi.spyOn(childProcess, 'execFile')` throws "Cannot redefine property". Use `vi.mock('child_process', async (importOriginal) => ...)` instead.
- **IDE diagnostics on fixtures:** Fixture files under `tests/fixtures/` trigger false IDE type errors (e.g., missing `vite` module). These are harmless — `tsconfig.json` excludes `tests/` so `npm run typecheck` is the source of truth.
- **Detector pattern:** Each detector has local `exists`/`readText` helpers — intentionally not shared. Detector tests are read-only so they use fixture paths directly (no mkdtemp needed).

## Architecture Decisions (resolved)

- Node version: warn-only (no auto-switch, no nvm/fnm integration)
- Config format: strict JSON (not JSONC)
- Env writes: single `.env` file only
- Migration/seed auto-run: deferred to Phase 2 decision
