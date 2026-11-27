import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import core from "../render/core-icons.json";
import { readme, render, streakOf, type Config, type Data, type Day, type Icons, type Repo } from "../render";

const NOISE = new Set(["Inno Setup", "Batchfile", "PowerShell", "VBScript", "Shell", "Makefile", "Dockerfile"]);
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const API = "https://api.github.com";

async function api<T>(path: string): Promise<T> {
  const url = path.startsWith("http") ? path : `${API}/${path.replace(/^\//, "")}`;
  const headers: Record<string, string> = { "User-Agent": "expressive-profile", Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(url, { headers });
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    throw new Error(`GitHub API error (${r.status} ${url}): ${text}`);
  }
  return r.json();
}

interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  followers: number;
}

interface GitHubRepo {
  name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  fork: boolean;
  language: string | null;
  topics?: string[];
}

// GitHub has no public contributions API; the public page carries exact counts in tooltips.
async function contributions(login: string): Promise<{ calendar: Record<string, number>; total: number }> {
  const empty = { calendar: {} as Record<string, number>, total: 0 };
  try {
    const r = await fetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
      headers: { "User-Agent": "expressive-profile" },
    });
    if (!r.ok) return empty;
    const html = await r.text();
    const dates = new Map<string, string>();
    for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="(contribution-day-component-[\d-]+)"/g)) dates.set(m[2], m[1]);
    const calendar: Record<string, number> = {};
    for (const m of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>(?:(\d+) contributions?|No contributions) on/g)) {
      const date = dates.get(m[1]);
      if (date) calendar[date] = m[2] ? Number(m[2]) : 0;
    }
    const totalMatch = /(\d[\d,]*)\s*contributions?\s*in the last year/.exec(html);
    return { calendar, total: totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : 0 };
  } catch {
    return empty;
  }
}

function primaryLang(langs: Record<string, number>): string | null {
  const entries = Object.entries(langs).filter(([name]) => !NOISE.has(name));
  if (!entries.length) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

function aggregateLanguages(projectLanguages: { langs: Record<string, number> }[]): [string, number][] {
  const sum: Record<string, number> = {};
  for (const { langs } of projectLanguages) {
    for (const [name, bytes] of Object.entries(langs)) {
      if (!NOISE.has(name)) sum[name] = (sum[name] ?? 0) + bytes;
    }
  }
  return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 7);
}

async function fetchData(login: string): Promise<{ data: Data; userAvatarUrl: string }> {
  const user = await api<GitHubUser>(`users/${encodeURIComponent(login)}`);
  const rawProjects = await api<GitHubRepo[]>(`users/${encodeURIComponent(login)}/repos?per_page=100&sort=updated&type=owner`);

  const langResults = await Promise.all(
    rawProjects.map(async (p) => {
      if (p.fork) return { name: p.name, langs: {} as Record<string, number> };
      try {
        const langs = await api<Record<string, number>>(`repos/${encodeURIComponent(login)}/${encodeURIComponent(p.name)}/languages`);
        return { name: p.name, langs };
      } catch {
        return { name: p.name, langs: {} as Record<string, number> };
      }
    }),
  );
  const langMap = new Map(langResults.map((x) => [x.name, x.langs]));
  const topLangs = aggregateLanguages(langResults);

  const { calendar: calendarData, total: yearContributions } = await contributions(login);
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay() - 14);
  const days: (Day | null)[][] = [];
  for (let w = 0; w < 3; w++) {
    const row: (Day | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const iso = dt.toISOString().slice(0, 10);
      if (dt > now && iso !== today) row.push(null);
      else row.push({ c: calendarData[iso] || 0, day: dt.getDate(), today: iso === today });
    }
    days.push(row);
  }

  const counts: number[] = [];
  for (let i = 365; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    if (iso <= today) counts.push(calendarData[iso] || 0);
  }
  const streak = streakOf(counts);
  const yearPrefix = `${now.getFullYear()}-`;
  const totalContributions = yearContributions || Object.entries(calendarData)
    .filter(([k]) => k.startsWith(yearPrefix))
    .reduce((sum, [, c]) => sum + c, 0);

  const all: Repo[] = rawProjects.map((p) => ({
    name: p.name,
    url: p.html_url,
    text: (p.description || "").trim(),
    fork: p.fork,
    stars: p.stargazers_count || 0,
    language: p.language || primaryLang(langMap.get(p.name) || {}),
    topics: p.topics || [],
  }));

  const own = all.filter((r) => !r.fork);
  const pins = [...own].sort((a, b) => b.stars - a.stars).slice(0, 6);

  const data: Data = {
    stars: own.reduce((a, r) => a + r.stars, 0),
    contributions: totalContributions,
    repos: own.length,
    followers: user.followers || 0,
    languages: topLangs,
    days,
    streak,
    pins,
    all,
  };

  return { data, userAvatarUrl: user.avatar_url };
}

async function avatar(userAvatarUrl: string) {
  try {
    if (!userAvatarUrl) return null;
    const r = await fetch(userAvatarUrl, { headers: { "User-Agent": "expressive-profile" } });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") || "image/png";
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

function hash(s: string) {
  let h = 0;
  for (let n = 0; n < s.length; n++) h = (h * 31 + s.charCodeAt(n)) | 0;
  return (h >>> 0).toString(16);
}

// Main
async function main() {
  const config: Config = JSON.parse(readFileSync("profile.json", "utf8"));
  const icons: Icons = structuredClone(core) as Icons;
  if (existsSync(".profile/icons.json")) {
    const own: Icons = JSON.parse(readFileSync(".profile/icons.json", "utf8"));
    Object.assign(icons.symbol, own.symbol);
    Object.assign(icons.brand, own.brand);
  }
  mkdirSync(".profile", { recursive: true });
  const cacheFile = ".profile/data.json";
  const cached = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : null;

  const { data, userAvatarUrl } = await fetchData(config.login);
  const ava = await avatar(userAvatarUrl);
  const { days, ...rest } = data;
  const key = hash(JSON.stringify({ rest, avatar: ava ? hash(ava) : null, config }));

  const isSchedule = process.env.GITHUB_EVENT_NAME === "schedule";
  if (isSchedule && cached?.key === key) {
    console.log("no changes");
    return;
  }

  writeFileSync(cacheFile, JSON.stringify({ key, ...data }, null, 1));
  const files = render(config, data, icons, ava);
  mkdirSync("assets", { recursive: true });
  for (const f of readdirSync("assets")) if (f.endsWith(".svg") && !files[`assets/${f}`]) unlinkSync(`assets/${f}`);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  writeFileSync("README.md", readme(config, data, files));
  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
