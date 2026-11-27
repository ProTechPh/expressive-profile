const GH_API = "https://api.github.com";

export interface DeviceCode {
  device_code: string;
  user_code: string;
  verification_uri: string;
  interval: number;
  expires_in: number;
}

export class InstallError extends Error {}

export async function requestCode(): Promise<DeviceCode> {
  return {
    device_code: "gh-token-flow",
    user_code: "repo, workflow",
    verification_uri: "https://github.com/settings/tokens/new?scopes=repo,workflow&description=expressive-profile",
    interval: 2,
    expires_in: 900,
  };
}

let pendingTokenResolver: ((t: string) => void) | null = null;

export function submitToken(t: string) {
  if (pendingTokenResolver) {
    pendingTokenResolver(t);
    pendingTokenResolver = null;
  }
}

export async function waitForToken(_code: DeviceCode, signal: AbortSignal): Promise<string> {
  const saved = localStorage.getItem("ep:gh_token");
  if (saved) return saved;
  return new Promise((resolve, reject) => {
    pendingTokenResolver = (t: string) => {
      localStorage.setItem("ep:gh_token", t);
      resolve(t);
    };
    signal.addEventListener("abort", () => {
      pendingTokenResolver = null;
      reject(new InstallError("cancel"));
    });
  });
}

async function gh(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${GH_API}${path.startsWith("/") ? "" : "/"}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = r.status === 204 ? null : await r.json().catch(() => null);
  return { status: r.status, body };
}

function base64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export async function whoami(token: string) {
  const r = await gh(token, "/user");
  if (r.status !== 200 || !r.body?.login) throw new InstallError("auth");
  return r.body.login as string;
}

export async function existingReadme(token: string, login: string) {
  const repo = await gh(token, `/repos/${login}/${login}`);
  if (repo.status === 404) return false;
  const own = await gh(token, `/repos/${login}/${login}/contents/profile.json`);
  if (own.status === 200) return false;
  const readme = await gh(token, `/repos/${login}/${login}/contents/README.md`);
  return readme.status === 200;
}

export async function install(token: string, login: string, files: Record<string, string>, step: (n: number) => void, name = login) {
  step(0);
  const owner = encodeURIComponent(login);
  let repo = await gh(token, `/repos/${owner}/${name}`);
  if (repo.status === 404) {
    repo = await gh(token, "/user/repos", {
      method: "POST",
      body: JSON.stringify({ name, private: false, auto_init: true, description: "My GitHub profile" }),
    });
    if (repo.status !== 201) throw new InstallError("repo");
  }

  step(1);
  const branch = repo.body?.default_branch || "main";
  const shas = new Map<string, string>();
  try {
    const tree = await gh(token, `/repos/${owner}/${name}/git/trees/${branch}?recursive=1`);
    for (const item of tree.body?.tree ?? []) if (item.type === "blob") shas.set(item.path, item.sha);
  } catch {}

  step(2);
  for (const [path, content] of Object.entries(files)) {
    const apiPath = path.split("/").map(encodeURIComponent).join("/");
    const sha = shas.get(path);
    const r = await gh(token, `/repos/${owner}/${name}/contents/${apiPath}`, {
      method: "PUT",
      body: JSON.stringify({ message: "Added Expressive Profile", content: base64(content), branch, ...(sha ? { sha } : {}) }),
    });
    if (r.status !== 200 && r.status !== 201) throw new InstallError("upload");
  }

  step(3);
}
