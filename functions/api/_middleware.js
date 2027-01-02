import { isAuthenticated } from '../../functions-lib/auth.js';
import { json } from '../../functions-lib/http.js';

export async function onRequest(context) {
  const { request, env } = context;
  const pathname = new URL(request.url).pathname;

  // Login / logout / status endpoint handles its own checks.
  if (pathname === '/api/auth') return context.next();

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  if (!(await isAuthenticated(request, env))) {
    return json({ error: '未登录或登录已过期' }, 401);
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  if (!headers.has('cache-control')) headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
