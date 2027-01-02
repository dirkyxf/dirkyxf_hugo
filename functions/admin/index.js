import { isAuthenticated, isConfigured } from '../../functions-lib/auth.js';
import { configErrorHtml, editorHtml, loginHtml } from '../../functions-lib/admin-html.js';

const SECURITY_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

export async function onRequest({ request, env }) {
  if (!isConfigured(env)) {
    return new Response(configErrorHtml('缺少环境变量 ADMIN_TOKEN。'), {
      status: 500,
      headers: SECURITY_HEADERS,
    });
  }

  const authed = await isAuthenticated(request, env);
  return new Response(authed ? editorHtml() : loginHtml(), {
    status: 200,
    headers: SECURITY_HEADERS,
  });
}
