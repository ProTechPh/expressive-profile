# GitHub Pages Deployment Design

## Intent

Publish the existing Vite application at `https://protechph.github.io/expressive-profile/` using GitHub Actions and the GitHub CLI.

## Goals

- Rename the repository from `ProTechPh/impressive-profile` to `ProTechPh/expressive-profile`.
- Build and deploy the current `main` branch automatically.
- Preserve the existing `/expressive-profile/` Vite base path.
- Verify the public URL returns HTTP 200 after deployment.

## Non-goals

- No application redesign or feature changes.
- No custom domain.
- No changes to the profile renderer workflow.

## Constraints

- Repository owner is `ProTechPh` and the default branch is `main`.
- GitHub CLI is authenticated with repository administration and workflow scopes.
- The Pages workflow uses Node.js 24, npm, and Vite; the existing profile renderer remains on Node.js 20.

## Approaches considered

1. **Rename and deploy (selected):** Rename the repository and publish with GitHub Pages. This preserves the requested URL and the existing Vite base path.
2. **Keep the current repository name:** Deploy at `/impressive-profile/` and update all links and the Vite base path. This avoids a rename but changes the requested URL.
3. **Manual upload:** Upload `dist/` without automation. This is faster once but does not keep the site current.

## Selected implementation

Add `.github/workflows/pages.yml` using the official Pages configure, upload, and deploy actions. Rename the repository with `gh repo rename`, push the workflow to `main`, enable Pages with the GitHub CLI, and verify deployment.
