// Minimal GitHub Contents API client for content/post/*.md files.

import { base64ToUtf8, utf8ToBase64 } from './http.js';

export class GitHubError extends Error {
  constructor(message, status = 502, details = null) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.details = details;
  }
}

export function getConfig(env) {
  if (!env.GITHUB_TOKEN) {
    throw new GitHubError('后台未配置 GITHUB_TOKEN', 500);
  }
  return {
    token: String(env.GITHUB_TOKEN),
    repo: String(env.GITHUB_REPO || 'dirkyxf/dirkyxf_hugo'),
    branch: String(env.GITHUB_BRANCH || 'master'),
  };
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function githubFetch(env, path, { method = 'GET', body } = {}) {
  const cfg = getConfig(env);
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'dirkyxf-blog-admin',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = (data && (data.message || data.error)) || `GitHub API 返回 ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      throw new GitHubError(
        `GitHub 认证失败或无权访问仓库（${message}），请检查 GITHUB_TOKEN`,
        502,
        data,
      );
    }
    throw new GitHubError(message, response.status, data);
  }
  return data;
}

export function validatePostPath(path) {
  if (typeof path !== 'string' || path.length === 0 || path.length > 300) return false;
  if (!path.startsWith('content/post/') || !path.endsWith('.md')) return false;
  if (path.includes('\\') || path.includes('\0')) return false;
  const segments = path.split('/');
  if (segments.length < 3) return false;
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return false;
    // Letters (incl. CJK), numbers, dot, underscore, dash.
    if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(seg)) return false;
  }
  return true;
}

export async function listPosts(env) {
  const cfg = getConfig(env);
  const tree = await githubFetch(
    env,
    `/repos/${cfg.repo}/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`,
  );
  const entries = Array.isArray(tree && tree.tree) ? tree.tree : [];
  const items = [];
  for (const entry of entries) {
    if (!entry || entry.type !== 'blob') continue;
    const path = entry.path || '';
    if (!path.startsWith('content/post/') || !path.endsWith('.md')) continue;
    const basename = path.split('/').pop();
    if (basename === '_index.md' || basename.startsWith('.')) continue;
    const match = path.match(/^content\/post\/(\d{4})\/(\d{2})\/([^/]+)\/index\.md$/);
    items.push({
      path,
      slug: match ? match[3] : path.split('/').pop().replace(/\.md$/i, ''),
      year: match ? match[1] : '',
      month: match ? match[2] : '',
    });
  }
  items.sort((a, b) => (a.path < b.path ? 1 : a.path > b.path ? -1 : 0));
  return { items, truncated: Boolean(tree && tree.truncated) };
}

export async function getPost(env, path) {
  if (!validatePostPath(path)) throw new GitHubError('文章路径不合法', 400);
  const cfg = getConfig(env);
  try {
    const data = await githubFetch(
      env,
      `/repos/${cfg.repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(cfg.branch)}`,
    );
    if (!data || Array.isArray(data) || data.type !== 'file') {
      throw new GitHubError('目标不是文件', 400);
    }
    return {
      path,
      sha: data.sha,
      content: data.content ? base64ToUtf8(data.content) : '',
      htmlUrl: data.html_url || null,
    };
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return null;
    throw err;
  }
}

export async function savePost(env, { path, content, sha, message }) {
  if (!validatePostPath(path)) throw new GitHubError('文章路径不合法', 400);
  if (typeof content !== 'string') throw new GitHubError('文章内容不合法', 400);
  const bytes = new TextEncoder().encode(content).length;
  if (bytes > 2 * 1024 * 1024) throw new GitHubError('文章内容超过 2MB，请检查是否误贴了大段内容', 413);

  const cfg = getConfig(env);
  const body = {
    message: message && typeof message === 'string' ? message.slice(0, 200) : `${sha ? 'Update' : 'Create'} post: ${path}`,
    content: utf8ToBase64(content),
    branch: cfg.branch,
  };
  if (sha) body.sha = String(sha);

  try {
    const data = await githubFetch(
      env,
      `/repos/${cfg.repo}/contents/${encodePath(path)}`,
      { method: 'PUT', body },
    );
    return {
      ok: true,
      path,
      sha: data && data.content ? data.content.sha : null,
      commitUrl: data && data.commit ? data.commit.html_url : null,
      commitSha: data && data.commit ? data.commit.sha : null,
    };
  } catch (err) {
    if (err instanceof GitHubError) {
      if (err.status === 409 || (err.status === 422 && /sha/i.test(err.message))) {
        throw new GitHubError('文件已在别处被修改或同名文件已存在，请刷新后重试', 409);
      }
    }
    throw err;
  }
}
