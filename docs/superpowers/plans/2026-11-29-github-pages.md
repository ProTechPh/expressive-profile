# GitHub Pages Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the Vite application at `https://protechph.github.io/expressive-profile/`.

**Architecture:** A GitHub Actions workflow builds the existing npm project and publishes `dist/` with the official GitHub Pages actions. The repository is renamed to match the existing Vite base path, and Pages is configured for workflow deployments.

**Tech Stack:** Vite, npm, Node.js 20, GitHub Actions, GitHub Pages, GitHub CLI.

**Spec:** `docs/superpowers/specs/2026-11-29-github-pages-design.md`

## Global Constraints

- Repository owner: `ProTechPh`.
- Default branch: `main`.
- Public URL: `https://protechph.github.io/expressive-profile/`.
- Vite production base: `/expressive-profile/`.
- Pages runtime: Node.js 24.
- Both Pages jobs must run only when `github.ref == 'refs/heads/main'`.
- Use GitHub CLI for repository rename and Pages configuration.

## Review Focus

- Missing `profile.json` must not affect the unrelated Pages deployment.
- The Pages workflow must deploy only from `main` and must not trigger the profile renderer.
- Pages permissions must include `pages: write` and `id-token: write`.
- The uploaded artifact must be `dist/`, because Vite emits the production site there.
- Repository rename must update the local Git remote before pushing.

---

### Task 1: Add the Pages workflow

**Files:**
- Create: `.github/workflows/pages.yml`

**Interfaces:**
- Consumes: existing `npm run build` script and `dist/` output.
- Produces: a workflow-triggered GitHub Pages deployment.

- [x] **Step 1: Create `.github/workflows/pages.yml`**

Use `push` on `main` and `workflow_dispatch`. Set `contents: read`, `pages: write`, and `id-token: write`. Guard both jobs with `github.ref == 'refs/heads/main'`. Build with Node.js 24 using `npm ci` and `npm run build`; configure Pages, upload `dist/`, and deploy with the official Pages actions.

- [x] **Step 2: Verify the production build**

Run: `npm run build`

Expected: Vite completes successfully and emits `dist/index.html`.

- [x] **Step 3: Review workflow syntax and permissions**

Run: `git diff --check`

Expected: no whitespace errors; workflow contains the required permissions and deploys `dist/`.

### Task 2: Rename and publish with GitHub CLI

**Files:**
- Modify: Git remote configuration after repository rename.

**Interfaces:**
- Consumes: authenticated `gh` CLI with admin and workflow scopes.
- Produces: repository named `ProTechPh/expressive-profile` with the Pages workflow on `main`.

- [x] **Step 1: Create a deployment branch and commit the workflow**

Use the repository's Git workflow conventions and include the required commit attribution.

- [x] **Step 2: Rename the repository**

Run: `gh repo rename expressive-profile --yes`

Expected: repository URL becomes `https://github.com/ProTechPh/expressive-profile`.

- [ ] **Step 3: Push and integrate the deployment workflow into `main`**

Ensure the local remote points to the renamed repository and the workflow is present on `main`.

- [x] **Step 4: Enable GitHub Pages for workflow deployments**

Use `gh api` to create the Pages site with `build_type=workflow`, or confirm it already exists.

### Task 3: Verify the live deployment

**Files:**
- None.

**Interfaces:**
- Consumes: completed Pages workflow run.
- Produces: verified public HTTP 200 response.

- [ ] **Step 1: Watch the Pages workflow**

Use `gh run list` and `gh run watch` for the Pages workflow.

Expected: build and deployment jobs complete successfully.

- [ ] **Step 2: Verify the public URL**

Run: `curl -sS -o /dev/null -w '%{http_code}\n' https://protechph.github.io/expressive-profile/`

Expected: `200`.
