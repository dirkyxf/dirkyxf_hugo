import {
  buildSessionCookie,
  clearSessionCookie,
  createSession,
  isAuthenticated,
  isConfigured,
  verifyAdminToken,
} from '../../functions-lib/auth.js';
import { fail, json } from '../../functions-lib/http.js';

export async function onRequest({ request, env }) {
  const method = request.method.toUpperCase();

  if (method === 'GET') {
    if (!isConfigured(env)) {
      return json({ authenticated: false, configured: false });
    }
    return json({
      authenticated: await isAuthenticated(request, env),
      configured: true,
    });
  }

  if (!isConfigured(env)) {
    return fail('后台未配置 ADMIN_TOKEN', 500);
  }

  if (method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return fail('请求体必须是 JSON');
    }
    const token = body && typeof body.token === 'string' ? body.token : '';
    if (!(await verifyAdminToken(env, token))) {
      // Small delay makes brute-force attempts less pleasant.
      await new Promise((resolve) => setTimeout(resolve, 300));
      return fail('令牌无效', 401);
    }
    const session = await createSession(env);
    return json(
      { ok: true, expiresAt: session.expiresAt },
      200,
      { 'set-cookie': buildSessionCookie(request, session.token, session.maxAge) },
    );
  }

  if (method === 'DELETE') {
    return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(request) });
  }

  return fail('不支持的请求方法', 405);
}
