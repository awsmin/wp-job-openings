# Playwright test generation (automatic, post-implementation)

This phase is **part of every development task in this repo**: new features, enhancements, and bug
fixes. It runs on its own once the code change is in place. Don't wait for the user to ask for tests
and don't offer them as an optional extra. Generating, running, and reporting the tests is part of
finishing the task.

The browser-level suite for this plugin does **not** live in this repo. It lives in the sibling
**`pro-pack-for-wp-job-openings`** repo under `tests/e2e/`, with free-plugin coverage in
`tests/e2e/tests/free/`. All generated tests go there. Read that repo's `wp-e2e-playwright` skill
(`.claude/skills/wp-e2e-playwright/`): its `references/test-patterns.md`, `references/plugin-tests.md`
(selectors, admin URLs, REST paths, timeouts) and `references/known-issues.md` (datepicker, Select2,
iframe canvas, welcome modal, reCAPTCHA, AJAX submit and other workarounds) are the source of truth
for *how* to write a spec. This file covers *when*, *what*, and *how to report*.

---

## 0) When it runs and when it may be skipped

Run this phase after the implementation compiles/builds and the PHPCS/PHPStan checks in the skill's
Verification section pass. Run it again if you change the implementation later in the same task.

Skip it **only** when the change has no runtime behaviour a browser could observe:

- docs only (`readme.txt`, `README.md`, `CHANGELOG.md`, code comments, `.claude/`, `.agent/`)
- version-number bumps, `.pot`/translation regeneration, build-config-only changes with identical output
- PHPStan/PHPCS-only fixes that don't change behaviour (type hints, docblocks, escaping that already
  produced identical output)

A skip still has to appear in the development summary, with the reason (see step 6). "No time" or "no
environment" is not a reason to skip *generation*. A missing environment only blocks *execution*
(step 4).

---

## 1) Analyse the change

Work out exactly what changed and what it can affect. Don't rely on what you remember writing:

```bash
# This repo — everything on the branch plus uncommitted work
git diff --stat master...HEAD
git diff master...HEAD
git status --short
```

For each changed file, map it to a user-facing surface and to existing coverage:

| Changed path (this repo) | Surface | Existing spec in Pro Pack `tests/e2e/tests/free/` |
|---|---|---|
| `blocks/src/**`, `inc/class-awsm-job-openings-block.php`, `inc/template-functions-block.php`, `inc/templates/block-files/**` | Job Listings block: editor inspector + frontend render | `Block_settings.spec.ts`, `Block_styles.spec.ts` |
| `inc/class-awsm-job-openings-filters.php`, `assets/js/public/**` (listing/filter/search/pagination AJAX) | Frontend listing, search, filters, load-more | `Block_settings.spec.ts` (block only; shortcode has none) |
| `inc/class-awsm-job-openings-form.php`, `inc/templates/single-job/**`, upload handling | Application form: fields, validation, submission, uploads | `Job-opening-E2E.spec.ts` |
| `inc/class-awsm-job-openings-core.php` (CPT registration), taxonomy registration in `wp-job-openings.php`, `admin/class-awsm-job-openings-meta.php`, `admin/templates/meta/**` | Admin job CRUD, specifications, meta boxes, list-table columns | `job-openings.spec.ts`, `Job-opening-E2E.spec.ts` |
| `admin/class-awsm-job-openings-settings.php`, `admin/templates/{general,specifications,form,notification,appearance}.php` | Settings tabs | partial: settings are only touched as setup steps |
| `admin/class-awsm-job-openings-overview.php`, `admin/templates/overview/**` | Overview dashboard page | **none** |
| `[awsmjobs]` shortcode (`wp-job-openings.php`), `inc/templates/job-openings/**`, `inc/widgets/**` | Shortcode, Recent Jobs widget, dashboard widget | **none**: generate new coverage |
| `inc/class-awsm-job-openings-elementor*.php` | Elementor widget (needs Elementor active) | **none**: guard with a `test.skip` if Elementor is inactive |
| `inc/class-awsm-job-openings-mail-customizer.php`, `inc/templates/mail/**` | Notification emails | not browser-testable. List under coverage gaps |
| shared render code (any of the block/shortcode/widget paths) | all three listing surfaces | regression: see step 2 |

Then read the changed code paths and the matching existing spec(s) **before** planning, so new tests
extend real behaviour rather than imagined behaviour. If the change touches a hook consumed by an
add-on (see `wp-best-practices.md`), note which Pro Pack behaviour depends on it. That becomes a
regression case.

---

## 2) Plan the test cases

Build a short test plan before writing code. Every category below must be either covered or marked
**N/A with a one-line reason**. Don't silently leave one out.

| Category | What to generate for this plugin |
|---|---|
| **Positive** | The happy path of the new/changed behaviour with valid input, verified through the UI *and*, where cheap, through REST/state (e.g. post meta via `requestUtils.rest`). |
| **Negative** | Invalid input, missing permissions (e.g. logged-out frontend, a role without `edit_jobs`), disabled settings, pro-locked controls on the free plugin (`.is-pro-locked`), expired/closed jobs. |
| **Functional workflows & user interactions** | The end-to-end flow a user actually performs: admin creates/edits job → inserts block/shortcode → visitor filters/searches/applies → admin sees the application. Clicks, keyboard, toggles, panel expansion. |
| **Form validation & error handling** | Required-field errors, email/phone format, file type/size rejection on uploads, server-side `validation_error`, AJAX failure messaging, the submit button leaving `Submitting..`. |
| **UI elements & navigation** | Elements render with correct text/attributes (`data-awsm-layout`, `data-placement`…), visibility toggles, links/pagination/load-more navigate correctly, admin menu & settings-tab navigation, empty states ("No jobs found"/"Start adding job openings…"). |
| **Edge cases & boundaries** | Zero / one / many jobs; `listings per page` at 1 and at the max; very long titles; special characters & non-Latin text (i18n); HTML in input (must be escaped: an XSS-style payload such as `<img src=x onerror=…>` must render as text); empty taxonomies; expired-job date at today/yesterday. |
| **Regression** | Existing behaviour around the change that must not move: re-run the existing spec(s) mapped in step 1; for bug fixes, add a test that **fails on the old code and passes on the fix** (reproduce the reported bug first); for shared render changes, assert the block *and* the shortcode output. |

Give each case an ID and a one-line intent, following the `Job-opening-E2E.spec.ts` header style:

```
TC-01  [positive]   Layout "grid" renders .awsm-b-job-listing-items.awsm-b-row on the frontend
TC-02  [negative]   "Filtered" list type stays locked on the free plugin (.is-pro-locked)
TC-03  [validation] Submitting the form without email shows the required-field error
TC-04  [edge]       Job title with <script> is rendered escaped in the listing
TC-05  [regression] Existing search filter still narrows results after the change
```

Keep the plan proportional. A one-line bug fix needs a regression test plus the neighbouring
positive/negative cases, not 30 tests. A new feature gets the full matrix.

---

## 3) Write the tests (follow the existing suite)

### Where

- **Repo:** `pro-pack-for-wp-job-openings` → `tests/e2e/tests/free/` for anything this plugin owns.
  (Use `tests/pro/` only if the behaviour needs Pro Pack active.)
- **Branch:** Pro Pack is a separate git repo. Put the tests on a branch there with **the same name
  as this repo's current branch**, created from Pro Pack's `dev-branch` if it doesn't exist yet
  (check out the existing one if it does). Never commit onto whatever branch happens to be checked
  out there, and never `git push`; commit locally and leave pushing to the user.
- **Extend vs. new file:** if the change belongs to a surface an existing spec already owns, add a
  new `test.describe` block to that spec. Otherwise create a new **`kebab-case.spec.ts`** file (the
  convention for new files; don't rename the existing `Block_settings.spec.ts`-style files).

### Reusable utilities & Page Object Model

The current specs each re-declare the same helpers (`dismissWelcomeModal`, `addTermIfEmpty`,
`createJob`, `openSearchFiltersPanel`…). Don't add another copy. For new tests:

- Put shared helpers in **`tests/e2e/utils/`** (e.g. `editor.ts`, `jobs.ts`, `terms.ts`) as named
  exports. Before writing a helper, check whether it already exists there; extend it rather than
  duplicating. Port the existing implementations from the specs (they encode real workarounds; see
  the Pro Pack skill's `known-issues.md`) instead of rewriting them from scratch.
- Put page objects in **`tests/e2e/page-objects/`**, one class per screen or component the new tests
  drive, e.g. `JobListingsBlockInspector` (panel open/toggle helpers), `JobListingsFrontend` (search,
  filters, items, pagination), `ApplicationForm` (fill, upload, submit, read errors),
  `JobsSettingsPage` (tab navigation, save). A page object takes `page` (and `editor` where needed)
  in its constructor, exposes **locators as readonly properties** and **intent-level methods**
  (`await form.submitWith( applicant )`), and does **not** contain assertions. Assertions stay in
  the spec.
- Both folders sit outside `testDir: 'tests'`, so Playwright won't try to run them as specs; they're
  already covered by `tests/e2e/tsconfig.json`'s `include: ["**/*.ts"]`. Import them relatively
  (`../../utils/jobs`).
- Don't refactor existing specs onto the new utilities as part of a feature task. That's a separate
  change the user should ask for.

### Coding standards (match the existing specs)

- `import { test, expect } from '@wordpress/e2e-test-utils-playwright';`. Never import from
  `@playwright/test` directly in a spec. Use the `admin`, `editor`, `page`, `requestUtils` fixtures.
- WordPress JS style as in the existing files: tabs, spaces inside parentheses/brackets, single quotes,
  semicolons, a file header comment listing the TC IDs it covers.
- **Locators, in priority order:** `getByRole` / `getByLabel` / `getByText` → the plugin's stable
  hooks (`awsm-*` classes, `name="awsm_applicant_*"`, ids and `data-awsm-*` attributes listed in
  Pro Pack's `plugin-tests.md`) → WordPress component classes scoped with `.filter( { hasText } )`.
  No XPath, no generated/hashed class names, and no `.nth()` unless the order is itself under test.
  Block-editor content goes through `editor.canvas`. After a `page.goto()`, use
  `page.frameLocator( 'iframe[name="editor-canvas"]' )`.
- **Waiting:** web-first assertions (`await expect( locator ).toBeVisible()`, `toHaveText`,
  `toHaveCount`) and `page.waitForResponse` for AJAX/REST. Don't add new `waitForTimeout` calls
  beyond the documented REST/AJAX-settle case in `known-issues.md`.
- **Isolation & data:** each test sets up its own data, preferably via `requestUtils.rest` (faster
  and less flaky than the UI) unless the UI step is what's under test. Clean up in
  `beforeEach`/`afterEach`/`afterAll` (`requestUtils.deleteAllPosts( 'awsm_job_openings' )`, delete
  created terms/applications). Prefix created titles/terms with `E2E-` so leftovers are identifiable.
  Restore any plugin setting a test changes.
- **No machine-specific values:** URLs come from `process.env.WP_BASE_URL` / relative admin paths;
  upload files use inline buffers (`setInputFiles( { name, mimeType, buffer } )`), never absolute
  paths like `D:/Downloads/...`.
- **Timeouts:** follow the table in Pro Pack's `plugin-tests.md` (`test.setTimeout( 120000 )` for
  publish + frontend visit, etc.). Don't raise the global config.
- **Tags:** put `@regression` in the title of regression cases (`test( 'TC-05 search still narrows
  results @regression', … )`) so they can be selected with `--grep @regression`.
- Never commit `test.only`, and don't leave `test.skip`/`test.fixme` in place to get a green run
  (the config sets `forbidOnly` on CI). The only acceptable `test.skip` is a data-dependent guard,
  like the documented "no filter items" case, with a reason string.

---

## 4) Run the tests (when the environment is available)

### Preflight: check each item, don't assume

Run from the Pro Pack plugin root (`../pro-pack-for-wp-job-openings`):

| Check | Command | If it fails |
|---|---|---|
| Dependencies installed | `ls node_modules/@playwright/test node_modules/@wordpress/e2e-test-utils-playwright` | Ask the user before running `npm ci` (it rewrites `node_modules` and runs the postinstall patch). |
| Browsers installed | `npx playwright --version` and a dry run (`--list`) | `npx playwright install chromium` (ask first). |
| `.env` present | `test -f tests/e2e/.env` | **Blocked.** Never create it with guessed credentials. Ask the user, or report as not executed. |
| Site reachable | `curl -s -o /dev/null -w '%{http_code}' "$WP_BASE_URL/wp-login.php"` → 200 | **Blocked**: report "environment unavailable". |
| Site runs *this* checkout | Confirm `WP_BASE_URL` is the site whose `wp-content/plugins/wp-job-openings` is this working copy (here: `devawslocal`), and the plugin is active | Results would test different code. Report it and don't present them as verification of the change. |
| Built assets are current | If `blocks/src/**` or `assets/` sources changed: `cd blocks && npm run build` / `npm run build` in this repo | Rebuild first. Otherwise you're testing stale JS/CSS. |
| Specs compile | `npx playwright test --config=tests/e2e/playwright.config.ts --list` | Fix the TypeScript errors before running. |

### Execution order

```bash
# 1. New/changed specs: chromium, headless, readable output
npx playwright test --config=tests/e2e/playwright.config.ts \
  tests/free/<spec>.spec.ts --project=chromium --reporter=list

# 2. Regression: the existing specs mapped in step 1 (or --grep @regression)
npx playwright test --config=tests/e2e/playwright.config.ts \
  tests/free/<existing-spec>.spec.ts --project=chromium --reporter=list

# 3. Cross-browser, once chromium is green and the change is UI-visible
npx playwright test --config=tests/e2e/playwright.config.ts \
  tests/free/<spec>.spec.ts --project=firefox --project=webkit --reporter=list
```

(The `npm run test:e2e*` scripts run `--headed`. Use the direct `npx` form above for agent runs.
File arguments are a filter matched against each spec's path, so `tests/free/<spec>` and the
full `tests/e2e/tests/free/<spec>` both work.) The HTML report still lands in
`playwright-report/` and traces in `test-results/` at the Pro Pack root.

If the full suite is long, running only the affected specs is fine. Say so in the summary rather
than implying the whole suite passed.

---

## 5) Analyse failures

For every failure, open the error output and, if it's unclear, the trace
(`npx playwright show-trace test-results/<test>/trace.zip`) or the failure screenshot, then put it
in exactly one bucket:

| Bucket | Signal | Action |
|---|---|---|
| **Product bug from this change** | Assertion fails on behaviour the change was meant to deliver or must not have broken | Fix the plugin code (not the test), rebuild, re-run. |
| **Test defect** | Locator matches 0 or many elements, timing race, iframe/stale-canvas, welcome modal, wrong expectation about real behaviour | Fix the test using the patterns in `known-issues.md`. Don't loosen the assertion until it means nothing, and don't paper over it with sleeps or `force: true` (except where `known-issues.md` documents it). |
| **Environment** | Login failed in global setup, 404/500 on the site, plugin inactive, missing taxonomy terms, reCAPTCHA | Fix the setup in-test if it's data (e.g. `addTermIfEmpty`); otherwise report it as an environment issue. |
| **Pre-existing** | An existing test that also fails without this change | Confirm (e.g. re-run it against `master` of this repo, or check it fails identically on code the change doesn't touch). Report it separately; don't fix unrelated tests in this task unless trivial and the user agrees. |

Iterate up to **3 fix-and-rerun cycles** per failing test. If it's still failing after that, stop and
report what you found. Don't keep guessing. Never present a failing or skipped test as passing.

---

## 6) Report in the development summary

Every task summary for this repo ends with this section (fill it in, delete nothing; use "N/A — reason"):

```markdown
### Playwright tests

**Change analysed:** <one line: files/surfaces touched>
**Test location:** pro-pack-for-wp-job-openings @ branch `<branch>` (uncommitted | commit <sha>)

| ID | Category | Scenario | File | Result |
|----|----------|----------|------|--------|
| TC-01 | positive | … | tests/free/<spec>.spec.ts | ✅ pass (chromium) |
| TC-02 | negative | … | … | ❌ fail → fixed (product bug: …) |
| TC-05 | regression | … | … | ⚠ not run (env) |

**Categories N/A:** <category — reason>, …
**New utilities / page objects:** <paths, or "none">
**Execution:** `<exact command(s) run>` → <passed>/<failed>/<skipped> on <browsers>, <duration>
  — or — **Not executed:** <which preflight check failed> → to run: `<command>`
**Failures & analysis:** <per failure: bucket, root cause, what was done>
**Coverage gaps:** <anything not automatable here, e.g. visual/CSS, email delivery, flagged for manual QA>
```

If the phase was skipped under step 0, the section is one line:
`### Playwright tests — skipped: <reason from step 0>`.
