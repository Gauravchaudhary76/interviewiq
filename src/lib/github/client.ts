export interface ParsedRepoSlug {
  owner: string;
  repo: string;
  fullName: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  htmlUrl: string;
  description: string | null;
  defaultBranch: string;
  isPrivate: boolean;
  primaryLanguage: string | null;
  starsCount: number;
  updatedAt: string;
}

export interface RepoSnapshot {
  meta: GitHubRepoSummary;
  languages: Record<string, number>;
  treePaths: string[];
  files: Array<{ path: string; content: string }>;
}

const GITHUB_API = "https://api.github.com";

export function parseGitHubRepoUrl(input: string): ParsedRepoSlug | null {
  const trimmed = input.trim().replace(/\/+$/, "").replace(/\.git$/i, "");
  if (!trimmed) return null;

  // Accept "owner/repo"
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    const [, owner, repo] = shortMatch;
    return { owner, repo, fullName: `${owner}/${repo}` };
  }

  // Strictly allow github.com HTTPS URLs only
  try {
    const url = new URL(trimmed);
    if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
      return null;
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
      return null;
    }
    return { owner, repo, fullName: `${owner}/${repo}` };
  } catch {
    return null;
  }
}

function ghHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "INTERVIEWIQ-App",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function fetchGitHubUser(token: string) {
  const res = await fetch(`${GITHUB_API}/user`, {
    headers: ghHeaders(token),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`GitHub authentication failed (${res.status}).`);
  }
  const data = (await res.json()) as {
    id: number;
    login: string;
    avatar_url?: string;
    html_url?: string;
  };
  return {
    githubId: String(data.id),
    username: data.login,
    avatarUrl: data.avatar_url ?? null,
    profileUrl: data.html_url ?? null,
  };
}

export async function listUserRepositories(token: string): Promise<GitHubRepoSummary[]> {
  const res = await fetch(
    `${GITHUB_API}/user/repos?sort=updated&per_page=30&affiliation=owner,collaborator`,
    { headers: ghHeaders(token), cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch repositories (${res.status}).`);
  }
  const items = (await res.json()) as Array<{
    id: number;
    name: string;
    full_name: string;
    owner: { login: string };
    html_url: string;
    description: string | null;
    default_branch: string;
    private: boolean;
    language: string | null;
    stargazers_count: number;
    updated_at: string;
  }>;

  return items.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner.login,
    htmlUrl: r.html_url,
    description: r.description,
    defaultBranch: r.default_branch || "main",
    isPrivate: Boolean(r.private),
    primaryLanguage: r.language,
    starsCount: r.stargazers_count ?? 0,
    updatedAt: r.updated_at,
  }));
}

const IGNORED_PATH_PREFIXES = [
  "node_modules/",
  ".git/",
  ".next/",
  "dist/",
  "build/",
  "coverage/",
  "__pycache__/",
  "target/",
  "vendor/",
];

const HIGH_PRIORITY_FILES = [
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "pom.xml",
  "build.gradle",
  "go.mod",
  "Cargo.toml",
  "prisma/schema.prisma",
  "docker-compose.yml",
  "Dockerfile",
  "README.md",
];

const SOURCE_EXTENSIONS = /\.(ts|tsx|js|jsx|py|java|go|rs|cpp|cs|rb|php|sql)$/i;

function selectImportantFiles(treePaths: string[]): string[] {
  const chosen: string[] = [];
  const lowerMap = new Map(treePaths.map((p) => [p.toLowerCase(), p]));

  for (const hp of HIGH_PRIORITY_FILES) {
    const found = lowerMap.get(hp.toLowerCase());
    if (found && !chosen.includes(found)) {
      chosen.push(found);
    }
  }

  const sourceCandidates = treePaths.filter(
    (p) =>
      SOURCE_EXTENSIONS.test(p) &&
      !p.includes(".test.") &&
      !p.includes(".spec.") &&
      !p.endsWith(".d.ts") &&
      !chosen.includes(p)
  );

  // Prefer shallower entrypoints / routes / models / services first
  sourceCandidates.sort((a, b) => {
    const score = (f: string) => {
      let s = f.split("/").length * 2;
      if (/(route|server|app|main|index|schema|model|controller|service|api)/i.test(f)) {
        s -= 4;
      }
      return s;
    };
    return score(a) - score(b);
  });

  for (const candidate of sourceCandidates) {
    if (chosen.length >= 12) break;
    chosen.push(candidate);
  }

  return chosen;
}

export async function fetchRepositorySnapshot(
  owner: string,
  repo: string,
  token?: string | null
): Promise<RepoSnapshot> {
  const headers = ghHeaders(token);

  const metaRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}`, {
    headers,
    cache: "no-store",
  });
  if (!metaRes.ok) {
    if (metaRes.status === 404) {
      throw new Error("Repository not found or requires GitHub authentication.");
    }
    throw new Error(`GitHub repository lookup failed (${metaRes.status}).`);
  }

  const rawMeta = (await metaRes.json()) as {
    id: number;
    name: string;
    full_name: string;
    owner: { login: string };
    html_url: string;
    description: string | null;
    default_branch: string;
    private: boolean;
    language: string | null;
    stargazers_count: number;
    updated_at: string;
  };

  const defaultBranch = rawMeta.default_branch || "main";

  const [langRes, treeRes] = await Promise.all([
    fetch(`${GITHUB_API}/repos/${owner}/${repo}/languages`, { headers, cache: "no-store" }),
    fetch(
      `${GITHUB_API}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      { headers, cache: "no-store" }
    ),
  ]);

  const languages = langRes.ok ? ((await langRes.json()) as Record<string, number>) : {};

  let treePaths: string[] = [];
  if (treeRes.ok) {
    const treeData = (await treeRes.json()) as {
      tree?: Array<{ path: string; type: string }>;
    };
    treePaths = (treeData.tree ?? [])
      .filter(
        (item) =>
          item.type === "blob" &&
          !IGNORED_PATH_PREFIXES.some((prefix) => item.path.startsWith(prefix))
      )
      .map((item) => item.path)
      .slice(0, 300);
  }

  const selectedPaths = selectImportantFiles(treePaths);
  const files: Array<{ path: string; content: string }> = [];

  for (const filePath of selectedPaths) {
    try {
      const encodedPath = filePath
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/");
      const fRes = await fetch(
        `${GITHUB_API}/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(defaultBranch)}`,
        { headers, cache: "no-store" }
      );
      if (!fRes.ok) continue;
      const fJson = (await fRes.json()) as { content?: string; encoding?: string };
      if (fJson.content && fJson.encoding === "base64") {
        const decoded = Buffer.from(fJson.content, "base64")
          .toString("utf8")
          .replace(/\u0000/g, "")
          .slice(0, 4200);
        files.push({ path: filePath, content: decoded });
      }
    } catch {
      // Skip unreadable file without failing the whole snapshot
    }
  }

  return {
    meta: {
      id: rawMeta.id,
      name: rawMeta.name,
      fullName: rawMeta.full_name,
      owner: rawMeta.owner.login,
      htmlUrl: rawMeta.html_url,
      description: rawMeta.description,
      defaultBranch,
      isPrivate: Boolean(rawMeta.private),
      primaryLanguage: rawMeta.language,
      starsCount: rawMeta.stargazers_count ?? 0,
      updatedAt: rawMeta.updated_at,
    },
    languages,
    treePaths,
    files,
  };
}
