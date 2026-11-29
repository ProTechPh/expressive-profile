# Expressive Profile for GitHub

Generator of GitHub profile READMEs in the Material 3 Expressive style with automated daily updates via GitHub Actions.

> [!NOTE]
> **Author Attribution & Origin**
>
> This project is based on the original **[expressive-profile](https://github.com/metawka/expressive-profile)** created by **[metawka](https://github.com/metawka)**. All original Material 3 expressive concepts, layout engine, and artwork are by **metawka**.
> Adapted for the GitHub API / GitHub Actions and maintained by **[ProTechPh](https://github.com/ProTechPh)**.

<p align="center">
  <a href="https://ProTechPh.github.io/expressive-profile/"><b>Open the generator</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ProTechPh">Live GitHub example</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ProTechPh/expressive-profile">GitHub Repository</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/metawka/expressive-profile">Original Project</a>
</p>

<div align="center">

<a href="https://github.com/ProTechPh"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/hero-dark.svg"><img src="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/hero-light.svg" width="100%" alt="Profile header"></picture></a>

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/stats-dark.svg"><img src="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/stats-light.svg" width="100%" alt="GitHub activity"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/streak-dark.svg"><img src="https://raw.githubusercontent.com/ProTechPh/ProTechPh/main/assets/streak-light.svg" width="100%" alt="Streak"></picture>

<sub>Live cards from <a href="https://github.com/ProTechPh">github.com/ProTechPh</a>, refreshed daily by GitHub Actions. Adapts dynamically to GitHub light and dark mode.</sub>

</div>

## Features

- **Blocks**: Header, social links, about me, tech stack, project cards, GitHub contribution activity, streak counter, wave divider, link buttons.
- **GitHub-Native Integration**: Uses the GitHub REST API and your public contribution page for accurate stars, commit activity, contribution streaks, and top project languages — no personal token required.
- **GitHub Actions Automated Updates**: Built-in `.github/workflows/update.yml` renders and commits only when something changed.
- **Material 3 Expressive Design**: Color palette derived from a single seed color, custom hex, or avatar. Five palette styles (Tonal Spot, Vibrant, Expressive, Fidelity, Monochrome) in both light and dark themes.
- **Expressive Shapes**: 8 Material 3 shapes (cookie, cookie-12, clover, sunny, flower, pill, soft, gem) for avatar and project cards.
- **Smooth Animations**: Typing animation for subtitle, card pop-in, floating animations (with `prefers-reduced-motion` accessibility support).
- **Extensive Icon Library**: Built-in search across Google Material Symbols and Simple Icons (including GitHub, Git, languages, and frameworks).
- **Bilingual Interface**: Full English and Russian localization.

## Screenshots

<table>
  <tr>
    <td colspan="2"><img src="docs/editor.png" alt="Editor with the header settings open"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">Editor: live preview, editing by click, drag to reorder</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/style.png" alt="Style settings"></td>
    <td width="50%"><img src="docs/projects.png" alt="Project cards"></td>
  </tr>
  <tr>
    <td align="center">Templates, main color and palette styles</td>
    <td align="center">Project cards from top or chosen repositories</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/activity.png" alt="Activity and streak"></td>
    <td width="50%"><img src="docs/setup.png" alt="Profile setup"></td>
  </tr>
  <tr>
    <td align="center">Activity, streak and link buttons</td>
    <td align="center">Install to GitHub or download an archive</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/remix.png" alt="Make one like this page"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">The "Made with Expressive Profile" link under a profile opens a page with its setup</td>
  </tr>
</table>

## How GitHub Profile READMEs Work

On GitHub, a profile README is rendered on your profile page (`https://github.com/<username>`) when you have a **public repository** whose name exactly matches your username:

```
https://github.com/<username>/<username>
```

For example, for user `ProTechPh`, the profile repository is `https://github.com/ProTechPh/ProTechPh`. The `README.md` in that repository is displayed directly on your GitHub profile!

## Usage

### Option 1: Web Generator & Direct Install

1. Open the [Expressive Profile Generator](https://ProTechPh.github.io/expressive-profile/).
2. Enter your GitHub username to preview your live stats and repositories.
3. Customize your colors, blocks, tech stack, and social links.
4. Click **Download** → **Install to GitHub**.
5. Provide a classic Personal Access Token with `repo` and `workflow` scopes to create the profile repository and upload the files.

### Option 2: Manual Setup with Archive

1. In the generator, click **Download** → **Download archive** to get a `.zip` containing all SVG assets, `README.md`, `profile.json`, `.profile/render.mjs`, `.profile/icons.json`, and `.github/workflows/update.yml`. The renderer is included, so no published package or npx is needed.
2. On GitHub, create a new **public** repository named exactly like your username (`github.com/<username>/<username>`).
3. Commit and push the contents of the archive to the repository.
4. Go to **Actions** → **Update profile** → **Enable workflow**, then use **Run workflow** to trigger the first update. No token or secret is needed — the built-in `GITHUB_TOKEN` is enough.

## GitHub Actions Workflow

The profile archive includes this self-contained `.github/workflows/update.yml`:

```yaml
name: Update profile

on:
  schedule:
    - cron: "0 4 * * *"
  workflow_dispatch:
  push:
    branches: [main]
    paths:
      - profile.json
      - .profile/icons.json
      - .github/workflows/update.yml

permissions:
  contents: write

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Render
        if: ${{ hashFiles('profile.json') != '' }}
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          if [ -f .profile/render.mjs ]; then
            node .profile/render.mjs
          else
            node action/render.mjs
          fi
      - name: Commit
        if: ${{ hashFiles('profile.json') != '' }}
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add -A assets README.md .profile
          if ! git diff --cached --quiet; then
            git commit -m "Update profile stats"
            git push
          else
            echo "No changes to commit."
          fi
```

> [!TIP]
> **Scheduled Updates**: GitHub Actions runs on the `schedule` event. GitHub may delay or skip scheduled runs during high load; use **Run workflow** to refresh manually. You can also run the renderer locally with `node action/render.mjs` from a cron job. Contribution streaks and daily counts are read automatically from your public GitHub contribution page — no PAT, GraphQL, or extra secret is required. The web editor preview shows zeros until the first workflow run saves `.profile/data.json`.

## Local Development & CLI

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/ProTechPh/expressive-profile.git
cd expressive-profile
npm install
npm run dev
```

### CLI Rendering

To render a profile locally in any directory containing a `profile.json`:

```bash
node /path/to/expressive-profile/action/render.mjs
```

The generated archive also includes its own `.profile/render.mjs`, so the workflow works in any repository without npx or a published package.

### Building for Production

```bash
npm run build
```

This compiles:
- The web app into `dist/` (ready for GitHub Pages deployment).
- The standalone zero-dependency ESM renderer into `action/render.mjs`.

## Credits & License

- **Original Author**: [metawka](https://github.com/metawka) — creator of [expressive-profile](https://github.com/metawka/expressive-profile).
- **GitHub Build**: [ProTechPh](https://github.com/ProTechPh).
- **Typography**: Google Sans Flex and Roboto Flex (SIL Open Font License, see `fonts/`).
- **Icons**: Material Symbols (Apache License 2.0) and Simple Icons (CC0 1.0). Brand icons remain the property of their respective owners.
- **Code License**: [MIT License](LICENSE).
