# E2E tests — HireZoot (WP Job Openings)

Playwright end-to-end tests for the free plugin, run against a live WordPress site.
Config and conventions match the Pro Pack suite (`pro-pack-for-wp-job-openings/tests/e2e/`).

## Setup (once)

From the plugin root:

```bash
npm install                      # also patches @wordpress/e2e-test-utils-playwright (postinstall)
npx playwright install chromium  # add firefox/webkit for cross-browser runs
cp tests/e2e/.env.sample tests/e2e/.env
```

Edit `tests/e2e/.env` with your site URL and an admin login. It's gitignored, so never commit it.

The site must run **this** checkout with the free plugin active and **Pro Pack inactive**: several
specs assert free-only states such as `.is-pro-locked`.

## Running

```bash
npm run test:e2e:chromium   # headed, one browser
npm run test:e2e:ui         # interactive UI mode
npm run test:e2e:debug      # step through
npm run test:e2e            # headed, all browsers

# one file, headless, readable output
npx playwright test --config=tests/e2e/playwright.config.ts tests/job-openings.spec.ts --project=chromium --reporter=list
```

Reports go to `playwright-report/` (`npx playwright show-report playwright-report`) and traces to
`test-results/`, both at the plugin root and gitignored.

## Layout

```
tests/e2e/
├── .env.sample
├── playwright.config.ts
├── config/global-setup.ts   # HTTP login → artifacts/storage-states/admin.json
├── utils/                   # shared helpers (named exports)
├── page-objects/            # one class per screen/component; no assertions
└── tests/                   # *.spec.ts — new files in kebab-case
```

New tests are generated automatically by the `hirezoot` Claude skill after each feature, enhancement,
or bug fix. See `.claude/skills/hirezoot/references/playwright-test-generation.md`.
