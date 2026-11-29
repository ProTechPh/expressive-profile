import { zipSync, strToU8 } from "fflate";
import core from "../render/core-icons.json";
import { pickIcons, readme, render, streakOf, usedIcons, type Config, type Data, type Day, type Icons, type Repo } from "../render";

// Icons
export const store: Icons = structuredClone(core) as Icons;
let full: Promise<void> | null = null;

export function loadAllIcons() {
  full ??= Promise.all([
    fetch("symbols.json").then((r) => r.json()),
    fetch("brands.json").then((r) => r.json()),
  ]).then(([s, b]) => {
    Object.assign(store.symbol, s);
    Object.assign(store.brand, b);
  });
  return full;
}

export function hasIcon(name: string) {
  return name.startsWith("brand:") ? !!store.brand[name.slice(6)] : !!store.symbol[name];
}

let rendererText = "";
export async function loadRenderer() {
  if (!rendererText) rendererText = await fetch("renderer.mjs").then((r) => r.text());
}

// Demo
function demoDays(): (Day | null)[][] {
  const now = new Date();
  const out: (Day | null)[][] = [];
  const seed = [3, 0, 5, 8, 2, 0, 1, 4, 6, 0, 2, 9, 3, 1, 0, 7, 4, 2, 5, 0, 3];
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay() - 14);
  for (let w = 0; w < 3; w++) {
    const row: (Day | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      row.push(date > now ? null : { c: seed[w * 7 + d], day: date.getDate(), today: date.toDateString() === now.toDateString() });
    }
    out.push(row);
  }
  return out;
}

const demoRepos: Repo[] = [
  { name: "pixel-garden", url: "#", text: "A cozy pixel art editor that runs in the browser", fork: false, stars: 64, language: "TypeScript", topics: ["design"] },
  { name: "tiny-weather", url: "#", text: "Minimal weather widget for the desktop", fork: false, stars: 31, language: "Rust", topics: [] },
  { name: "echo-bot", url: "#", text: "Discord bot that plays lo-fi radio", fork: false, stars: 18, language: "Python", topics: ["discord"] },
  { name: "dotfiles", url: "#", text: "Hyprland setup with Material You colors", fork: true, stars: 9, language: "Shell", topics: ["hyprland"] },
];

export const DEMO: Data = {
  stars: 128,
  contributions: 1024,
  repos: 24,
  followers: 56,
  languages: [["TypeScript", 48], ["Python", 22], ["Rust", 14], ["CSS", 9], ["HTML", 7]],
  days: demoDays(),
  streak: { current: 4, longest: 23 },
  pins: demoRepos,
  all: demoRepos,
};

// GitHub
export class LoadError extends Error {
  reset?: Date;
}

const GH_API = "https://api.github.com";

async function api(path: string) {
  const r = await fetch(`${GH_API}/${path.replace(/^\//, "")}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (r.status === 404) throw new LoadError("notFound");
  if (r.status === 403 || r.status === 429) {
    const e = new LoadError("limit");
    const seconds = Number(r.headers.get("retry-after")) || (Number(r.headers.get("x-ratelimit-reset")) - Date.now() / 1000);
    if (seconds > 0) e.reset = new Date(Date.now() + seconds * 1000);
    throw e;
  }
  if (!r.ok) throw new LoadError("failed");
  return r.json();
}

async function toDataUrl(url: string) {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result as string);
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function daysFromCalendar(cal: Record<string, number>) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay() - 14);
  const out: (Day | null)[][] = [];
  for (let w = 0; w < 3; w++) {
    const row: (Day | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const iso = dt.toISOString().slice(0, 10);
      if (dt > now && iso !== today) row.push(null);
      else row.push({ c: cal[iso] || 0, day: dt.getDate(), today: iso === today });
    }
    out.push(row);
  }
  const yearPrefix = `${now.getFullYear()}-`;
  const total = Object.entries(cal)
    .filter(([k]) => k.startsWith(yearPrefix))
    .reduce((sum, [, c]) => sum + c, 0);

  const series: number[] = [];
  for (let back = 365; back >= 0; back--) {
    const d = new Date(now);
    d.setDate(now.getDate() - back);
    const iso = d.toISOString().slice(0, 10);
    if (iso <= today) series.push(cal[iso] || 0);
  }
  return { days: out, total, streak: streakOf(series) };
}

type Loaded = { data: Data; avatar: string | null; name: string | null; stale?: boolean; exact?: boolean };
const cache = new Map<string, Promise<Loaded>>();
const FRESH = 30 * 60 * 1000;

function saved(key: string): { t: number; v: Loaded } | null {
  try {
    const raw = localStorage.getItem(`ep:gh:${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function save(key: string, v: Loaded) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith("ep:gh:") && k !== `ep:gh:${key}`) localStorage.removeItem(k);
    }
    localStorage.setItem(`ep:gh:${key}`, JSON.stringify({ t: Date.now(), v }));
  } catch {}
}

export function loadProfile(login: string, force = false): Promise<Loaded> {
  const key = login.toLowerCase();
  const hit = saved(key);
  if (!force && hit && Date.now() - hit.t < FRESH) return Promise.resolve(hit.v);
  if (!cache.has(key) || force) {
    const p = fetchProfile(login).then(
      (v) => {
        save(key, v);
        return v;
      },
      (e) => {
        cache.delete(key);
        if (e instanceof LoadError && e.message === "limit" && hit) return { ...hit.v, stale: true };
        throw e;
      },
    );
    cache.set(key, p);
  }
  return cache.get(key)!;
}

async function fetchProfile(login: string): Promise<Loaded> {
  const name = encodeURIComponent(login);
  const user = await api(`users/${name}`);
  const projects: any[] = await api(`users/${name}/repos?per_page=100&sort=updated&type=owner`);

  const langResults = await Promise.all(
    projects.slice(0, 30).map(async (r) => (r.fork ? {} : await api(`repos/${name}/${encodeURIComponent(r.name)}/languages`).catch(() => ({})))),
  );

  const langSum: Record<string, number> = {};
  for (const l of langResults) {
    for (const [k, v] of Object.entries(l as Record<string, number>)) langSum[k] = (langSum[k] ?? 0) + v;
  }
  if (!Object.keys(langSum).length) {
    for (const r of projects) if (r.language) langSum[r.language] = (langSum[r.language] ?? 0) + 1;
  }

  const all: Repo[] = projects.map((r, idx) => ({
    name: r.name,
    url: r.html_url,
    text: (r.description || "").trim(),
    fork: !!r.fork,
    stars: r.stargazers_count || 0,
    language: r.language || Object.entries(langResults[idx] || {}).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] || null,
    topics: r.topics || [],
  }));

  const own = all.filter((r) => !r.fork);
  const pins = [...own].sort((a, b) => b.stars - a.stars).slice(0, 4);
  // GitHub has no public REST contribution calendar; exact stats come from the first Actions run.
  const { days, total, streak } = daysFromCalendar({});
  const data: Data = {
    stars: own.reduce((a, r) => a + r.stars, 0),
    contributions: total,
    repos: own.length,
    followers: user.followers || 0,
    languages: Object.entries(langSum).sort((a, b) => (b[1] as number) - (a[1] as number)).slice(0, 7),
    days,
    streak,
    pins,
    all,
  };
  const avatar = user.avatar_url ? await toDataUrl(user.avatar_url) : null;
  const exact = await actionData(login);
  if (exact) {
    data.pins = exact.pins ?? data.pins;
    data.languages = exact.languages ?? data.languages;
    data.contributions = exact.contributions ?? data.contributions;
    data.stars = exact.stars ?? data.stars;
    data.streak = exact.streak ?? data.streak;
    data.days = exact.days ?? data.days;
  }
  return { data, avatar, name: user.name || null, exact: !!exact };
}

async function actionData(login: string): Promise<Partial<Data> | null> {
  try {
    const name = encodeURIComponent(login);
    const r = await fetch(`https://raw.githubusercontent.com/${name}/${name}/main/.profile/data.json`);
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j.pins) ? j : null;
  } catch {
    return null;
  }
}

// GitHub Actions
const WORKFLOW = `name: Update profile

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
        if: \${{ hashFiles('profile.json') != '' }}
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          if [ -f .profile/render.mjs ]; then
            node .profile/render.mjs
          else
            node action/render.mjs
          fi
      - name: Commit
        if: \${{ hashFiles('profile.json') != '' }}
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
`;

export function profileFiles(c: Config, d: Data, avatar: string | null) {
  const svgs = render(c, d, store, avatar);
  const files: Record<string, string> = { ...svgs };
  files["README.md"] = readme(c, d, svgs);
  files["profile.json"] = JSON.stringify(c, null, 2) + "\n";
  files[".profile/icons.json"] = JSON.stringify(pickIcons(store, usedIcons(c, d)));
  if (!rendererText) throw new Error("Renderer not loaded");
  files[".profile/render.mjs"] = rendererText;
  files[".github/workflows/update.yml"] = WORKFLOW;
  return files;
}

export async function buildZip(c: Config, d: Data, avatar: string | null) {
  await loadRenderer();
  const files: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(profileFiles(c, d, avatar))) files[path] = strToU8(text);
  const zip = zipSync(files, { level: 9 });
  const url = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${c.login}-github-profile.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
