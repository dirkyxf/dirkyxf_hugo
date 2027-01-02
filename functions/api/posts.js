import {
  GitHubError,
  getPost,
  listPosts,
  savePost,
  validatePostPath,
} from '../../functions-lib/github.js';
import { fail, json } from '../../functions-lib/http.js';

function handleError(err) {
  if (err instanceof GitHubError) {
    return fail(err.message, err.status >= 400 && err.status < 600 ? err.status : 502);
  }
  console.error('posts API error', err);
  return fail('服务器错误：' + (err && err.message ? err.message : String(err)), 500);
}

export async function onRequest({ request, env }) {
  const method = request.method.toUpperCase();
  try {
    if (method === 'GET') {
      const url = new URL(request.url);
      const path = url.searchParams.get('path');
      if (!path) {
        return json(await listPosts(env));
      }
      if (!validatePostPath(path)) return fail('文章路径不合法', 400);
      const post = await getPost(env, path);
      if (!post) return fail('文章不存在', 404);
      return json(post);
    }

    if (method === 'PUT' || method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch {
        return fail('请求体必须是 JSON');
      }
      if (!body || typeof body !== 'object') return fail('请求体不合法');
      const { path, content, sha, message } = body;
      if (!validatePostPath(path)) return fail('文章路径不合法', 400);
      if (typeof content !== 'string') return fail('文章内容不合法', 400);
      const result = await savePost(env, {
        path,
        content,
        sha: sha ? String(sha) : undefined,
        message: typeof message === 'string' ? message : undefined,
      });
      return json(result);
    }

    return fail('不支持的请求方法', 405);
  } catch (err) {
    return handleError(err);
  }
}
