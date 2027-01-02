// Admin authentication: ADMIN_TOKEN login + signed HttpOnly session cookie.
// The session signing key is SESSION_SECRET when set, otherwise it is derived
// from ADMIN_TOKEN so a single secret is enough to get started.

import {
  bytesToB64Url,
  isLocalRequest,
  parseCookies,
  timingSafeEqualStrings,
} from './http.js';

export const SESSION_COOKIE = 'blog_admin_session';
export const SESSION_TTL = 30 * 24 * 60 * 60; // 30 days, seconds

const encoder = new TextEncoder();

function sessionSecret(env) {
  if (env.SESSION_SECRET) return String(env.SESSION_SECRET);
  if (env.ADMIN_TOKEN) return 'blog-admin-session:' + String(env.ADMIN_TOKEN);
  return null;
}

async function hmacSign(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToB64Url(new Uint8Array(sig));
}

export function isConfigured(env) {
  return typeof env.ADMIN_TOKEN === 'string' && env.ADMIN_TOKEN.trim().length > 0;
}

export async function verifyAdminToken(env, token) {
  if (!isConfigured(env) || typeof token !== 'string' || token.length === 0) return false;
  if (token.length > 4096) return false;
  return timingSafeEqualStrings(token, env.ADMIN_TOKEN);
}

export async function createSession(env) {
  const secret = sessionSecret(env);
  if (!secret) throw new Error('ADMIN_TOKEN is not configured');
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const nonce = bytesToB64Url(crypto.getRandomValues(new Uint8Array(16)));
  const payload = `v1.${exp}.${nonce}`;
  const sig = await hmacSign(secret, payload);
  return { token: `${payload}.${sig}`, maxAge: SESSION_TTL, expiresAt: exp * 1000 };
}

export async function verifySession(env, token) {
  const secret = sessionSecret(env);
  if (!secret || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return false;
  const [version, expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) return false;
  if (!nonce || !sig) return false;
  const expected = await hmacSign(secret, `${version}.${expStr}.${nonce}`);
  return timingSafeEqualStrings(sig, expected);
}

export function buildSessionCookie(request, token, maxAge) {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];
  if (!isLocalRequest(request)) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(request) {
  return buildSessionCookie(request, '', 0);
}

// Accepts either the session cookie or `Authorization: Bearer <ADMIN_TOKEN>`.
export async function isAuthenticated(request, env) {
  if (!isConfigured(env)) return false;

  const auth = request.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    if (await verifyAdminToken(env, auth.slice(7).trim())) return true;
  }

  const cookies = parseCookies(request.headers.get('cookie') || '');
  const session = cookies[SESSION_COOKIE];
  if (session && (await verifySession(env, session))) return true;

  return false;
}
