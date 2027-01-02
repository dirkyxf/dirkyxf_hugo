// Proxies image uploads to the self-hosted CloudFlare-ImgBed worker and
// returns Vditor's expected JSON shape. The ImgBed API token / authCode stays
// on the server side.

import { fail } from '../../functions-lib/http.js';

const MAX_SIZE = 20 * 1024 * 1024;
const ALLOWED_EXT = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i;

function vditorResult(url, filename) {
  return new Response(
    JSON.stringify({
      msg: '',
      code: 0,
      data: { errFiles: [], succMap: { [filename]: url } },
    }),
    { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } },
  );
}

function vditorError(message, filename = '') {
  return new Response(
    JSON.stringify({
      msg: message,
      code: 1,
      data: { errFiles: filename ? [filename] : [], succMap: {} },
    }),
    { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } },
  );
}

function extractUrl(data, baseUrl) {
  const item = Array.isArray(data) ? data[0] : data;
  if (!item || typeof item !== 'object') return null;
  const raw = item.publicUrl || item.src || item.url || item.link;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return new URL(raw, baseUrl).href;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (request.method.toUpperCase() !== 'POST') return fail('不支持的请求方法', 405);

  let form;
  try {
    form = await request.formData();
  } catch {
    return vditorError('上传请求格式不正确');
  }

  const file = form.get('file') || form.get('file[]') || form.get('files[]');
  if (!(file instanceof File) || file.size === 0) {
    return vditorError('没有收到图片文件');
  }
  if (file.size > MAX_SIZE) {
    return vditorError('图片超过 20MB 限制', file.name);
  }
  const typeOk = (file.type && file.type.startsWith('image/')) || ALLOWED_EXT.test(file.name || '');
  if (!typeOk) {
    return vditorError('只支持上传图片文件', file.name);
  }

  const uploadUrl = new URL(env.IMAGE_BED_UPLOAD_URL || 'https://img.dirkyxf.de/upload');
  uploadUrl.searchParams.set('uploadFolder', env.IMAGE_BED_FOLDER || 'ImageBed/blog');
  uploadUrl.searchParams.set('returnFormat', 'full');
  uploadUrl.searchParams.set('responseFormat', 'object');
  if (env.IMAGE_BED_CHANNEL) uploadUrl.searchParams.set('uploadChannel', env.IMAGE_BED_CHANNEL);

  const headers = {};
  if (env.IMAGE_BED_TOKEN) headers.Authorization = `Bearer ${env.IMAGE_BED_TOKEN}`;
  if (env.IMAGE_BED_AUTH_CODE) headers.authCode = String(env.IMAGE_BED_AUTH_CODE);

  const upstreamForm = new FormData();
  upstreamForm.append('file', file, file.name || 'image.png');

  let upstream;
  try {
    upstream = await fetch(uploadUrl.href, {
      method: 'POST',
      headers,
      body: upstreamForm,
    });
  } catch (err) {
    console.error('image upload request failed', err);
    return vditorError('图床上传请求失败：' + (err && err.message ? err.message : String(err)), file.name);
  }

  const text = await upstream.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!upstream.ok) {
    const detail = (data && (data.error || data.message || data.msg)) || text.slice(0, 200) || `HTTP ${upstream.status}`;
    return vditorError('图床返回错误：' + detail, file.name);
  }

  const url = extractUrl(data, uploadUrl.href);
  if (!url) {
    return vditorError('图床响应中没有可用的图片地址', file.name);
  }
  return vditorResult(url, file.name || 'image.png');
}
