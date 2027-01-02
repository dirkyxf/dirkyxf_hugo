// HTML pages for /admin. No secrets or dynamic data are embedded here.

const BASE_HEAD = `
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
`;

export function loginHtml() {
  return String.raw`<!doctype html>
<html lang="zh-CN">
<head>
  ${BASE_HEAD}
  <title>博客后台登录</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background: #f5f6f8; color: #1f2328; padding: 24px;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #16181d; color: #e6e8eb; }
      .card { background: #1f2228; border-color: #30343c; }
      input { background: #16181d; color: #e6e8eb; border-color: #3a3f48; }
      .hint { color: #9aa0a8; }
    }
    .card {
      width: 100%; max-width: 400px; background: #fff; border: 1px solid #e1e4e8;
      border-radius: 12px; padding: 28px; box-shadow: 0 8px 30px rgba(0,0,0,.06);
    }
    h1 { margin: 0 0 8px; font-size: 20px; }
    p.hint { margin: 0 0 20px; font-size: 13px; color: #6b7280; line-height: 1.6; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input[type=password] {
      width: 100%; padding: 10px 12px; font-size: 14px; border: 1px solid #d0d7de;
      border-radius: 8px; outline: none;
    }
    input[type=password]:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,.15); }
    button {
      margin-top: 14px; width: 100%; padding: 10px 12px; font-size: 14px; font-weight: 600;
      border: 0; border-radius: 8px; background: #2563eb; color: #fff; cursor: pointer;
    }
    button:disabled { opacity: .6; cursor: default; }
    .error { margin-top: 12px; color: #dc2626; font-size: 13px; min-height: 18px; }
    a { color: inherit; }
  </style>
</head>
<body>
  <form class="card" id="login-form" autocomplete="off">
    <h1>博客后台</h1>
    <p class="hint">请输入环境变量 <code>ADMIN_TOKEN</code> 中设置的访问令牌。登录状态会保存在本机的 HttpOnly Cookie 中；也可以收藏带 <code>#token=</code> 的链接自动登录（令牌只留在浏览器端）。</p>
    <label for="token">访问令牌</label>
    <input id="token" name="token" type="password" autocomplete="current-password" required autofocus>
    <button id="submit" type="submit">登录</button>
    <div class="error" id="error" role="alert"></div>
  </form>
  <script>
    (function () {
      var form = document.getElementById('login-form');
      var input = document.getElementById('token');
      var button = document.getElementById('submit');
      var error = document.getElementById('error');
      function submitToken(token) {
        if (!token) { error.textContent = '请输入令牌'; return; }
        button.disabled = true;
        error.textContent = '';
        fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: token })
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || '登录失败');
            if (location.hash && history.replaceState) {
              history.replaceState(null, '', location.pathname + location.search);
            }
            location.reload();
          });
        }).catch(function (err) {
          error.textContent = err.message || '登录失败';
          button.disabled = false;
          input.select();
        });
      }

      form.addEventListener('submit', function (event) {
        event.preventDefault();
        submitToken(input.value.trim());
      });

      // 支持书签链接 /admin#token=<ADMIN_TOKEN> 自动登录。
      // 用 hash 而不是 query，令牌不会出现在服务器访问日志里；
      // 手动解析而不是 URLSearchParams，避免 base64 里的 '+' 被当成空格。
      (function autoLogin() {
        var hash = location.hash.replace(/^#/, '');
        if (hash.indexOf('token=') !== 0) return;
        var token = hash.slice(6);
        try { token = decodeURIComponent(token); } catch (e) { /* keep raw */ }
        if (!token) return;
        input.value = token;
        if (history.replaceState) {
          history.replaceState(null, '', location.pathname + location.search);
        }
        submitToken(token);
      })();
    })();
  </script>
</body>
</html>`;
}

export function configErrorHtml(message) {
  return String.raw`<!doctype html>
<html lang="zh-CN">
<head>
  ${BASE_HEAD}
  <title>后台未配置</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif; padding: 48px 24px; color: #1f2328; }
    code { background: #f0f2f5; padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>后台尚未配置</h1>
  <p>${String(message || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</p>
  <p>请在 Cloudflare Pages 项目的 Settings → Environment variables 中配置 <code>ADMIN_TOKEN</code> 和 <code>GITHUB_TOKEN</code>，然后重新部署。</p>
</body>
</html>`;
}

export function editorHtml() {
  return String.raw`<!doctype html>
<html lang="zh-CN">
<head>
  ${BASE_HEAD}
  <title>博客后台</title>
  <link rel="stylesheet" href="/vditor/dist/index.css">
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f5f6f8; --panel: #ffffff; --border: #e1e4e8; --text: #1f2328;
      --muted: #6b7280; --primary: #2563eb; --danger: #dc2626; --success: #15803d;
      --input-bg: #ffffff;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #16181d; --panel: #1f2228; --border: #30343c; --text: #e6e8eb;
        --muted: #9aa0a8; --primary: #3b82f6; --danger: #f87171; --success: #4ade80;
        --input-bg: #16181d;
      }
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; margin: 0; }
    body {
      display: flex; flex-direction: column; overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background: var(--bg); color: var(--text); font-size: 14px;
    }
    [hidden] { display: none !important; }
    .topbar {
      flex: 0 0 auto; display: flex; align-items: center; gap: 10px; padding: 10px 16px;
      background: var(--panel); border-bottom: 1px solid var(--border);
    }
    .topbar strong { font-size: 15px; }
    .spacer { flex: 1; }
    .dirty { font-size: 12px; color: #b45309; background: rgba(245,158,11,.14); padding: 2px 8px; border-radius: 999px; }
    .btn {
      padding: 7px 12px; font-size: 13px; border-radius: 7px; border: 1px solid var(--border);
      background: var(--panel); color: var(--text); cursor: pointer; white-space: nowrap;
    }
    .btn:hover { border-color: var(--primary); }
    .btn.primary { background: var(--primary); border-color: var(--primary); color: #fff; font-weight: 600; }
    .btn.primary:disabled { opacity: .6; cursor: default; }
    .btn.ghost { color: var(--muted); }
    .layout { flex: 1 1 auto; display: flex; min-height: 0; }
    .sidebar {
      flex: 0 0 260px; width: 260px; min-height: 0; overflow-y: auto;
      background: var(--panel); border-right: 1px solid var(--border); padding: 10px;
    }
    .sidebar-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 12px; color: var(--muted); }
    .sidebar-head button { border: 0; background: none; color: var(--primary); cursor: pointer; font-size: 12px; padding: 2px 4px; }
    .post-list { display: flex; flex-direction: column; gap: 4px; }
    .post-item {
      width: 100%; text-align: left; border: 1px solid transparent; background: transparent; color: var(--text);
      border-radius: 7px; padding: 7px 8px; cursor: pointer; overflow: hidden;
    }
    .post-item:hover { background: rgba(37,99,235,.08); }
    .post-item.active { background: rgba(37,99,235,.14); border-color: rgba(37,99,235,.35); }
    .post-title { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .post-sub { font-size: 11px; color: var(--muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .muted { color: var(--muted); font-size: 12px; padding: 8px; line-height: 1.6; }
    .main { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 12px 16px 16px; }
    .status { flex: 0 0 auto; min-height: 20px; font-size: 13px; color: var(--muted); }
    .status.error { color: var(--danger); }
    .status.success { color: var(--success); }
    .status a { color: var(--primary); margin-left: 6px; }
    .meta-grid {
      flex: 0 0 auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px;
      background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 12px;
      max-height: 42vh; overflow-y: auto;
    }
    .field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .field > span { font-size: 12px; color: var(--muted); }
    .field.span2 { grid-column: 1 / -1; }
    .field input {
      width: 100%; padding: 7px 9px; font-size: 13px; border: 1px solid var(--border); border-radius: 7px;
      background: var(--input-bg); color: var(--text); outline: none;
    }
    .field input:focus { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(37,99,235,.15); }
    .check { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
    .path-line { grid-column: 1 / -1; font-size: 12px; color: var(--muted); word-break: break-all; }
    .path-line code { font-size: 12px; }
    .editor-wrap { flex: 1 1 auto; min-height: 280px; display: flex; overflow: hidden; }
    #vditor { flex: 1 1 auto; min-width: 0; min-height: 0; }
    #vditor .vditor { height: 100% !important; border-radius: 10px; }
    @media (max-width: 820px) {
      .layout { flex-direction: column; }
      .sidebar { flex: 0 0 auto; width: 100%; max-height: 170px; border-right: 0; border-bottom: 1px solid var(--border); }
      .main { padding: 10px; }
      .meta-grid { max-height: 36vh; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <strong>博客后台</strong>
    <span id="dirty-indicator" class="dirty" hidden>未保存</span>
    <div class="spacer"></div>
    <button id="btn-new" class="btn" type="button">新建文章</button>
    <button id="btn-save" class="btn primary" type="button">保存并发布</button>
    <button id="btn-logout" class="btn ghost" type="button">退出</button>
  </header>

  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-head">
        <span>文章列表</span>
        <button id="btn-refresh" type="button">刷新</button>
      </div>
      <div id="post-list" class="post-list"><div class="muted">加载中…</div></div>
    </aside>

    <main class="main">
      <div id="status" class="status" role="status"></div>

      <section class="meta-grid">
        <label class="field span2"><span>标题</span>
          <input id="f-title" type="text" placeholder="文章标题" autocomplete="off">
        </label>
        <label class="field"><span>日期</span>
          <input id="f-date" type="text" placeholder="2027-01-02T11:00:00+08:00" autocomplete="off">
        </label>
        <label class="field"><span>Slug</span>
          <input id="f-slug" type="text" placeholder="my-post-slug" autocomplete="off">
        </label>
        <label class="field span2"><span>摘要</span>
          <input id="f-description" type="text" placeholder="列表页与 SEO 摘要" autocomplete="off">
        </label>
        <label class="field"><span>分类（逗号分隔）</span>
          <input id="f-categories" type="text" placeholder="GitHub" autocomplete="off">
        </label>
        <label class="field"><span>标签（逗号分隔）</span>
          <input id="f-tags" type="text" placeholder="开源项目, GitHub" autocomplete="off">
        </label>
        <label class="field span2"><span>封面图 URL（可选）</span>
          <input id="f-image" type="url" placeholder="https://img.dirkyxf.de/file/ImageBed/blog/xxx.png" autocomplete="off">
        </label>
        <label class="check"><input id="f-draft" type="checkbox"><span>草稿（draft: true，不会出现在生产构建）</span></label>
        <div class="path-line">文件路径：<code id="f-path">（新建时自动生成）</code></div>
      </section>

      <section class="editor-wrap">
        <div id="vditor"></div>
      </section>
    </main>
  </div>

  <script src="/vditor/dist/index.min.js"></script>
  <script>
    (function () {
      'use strict';

      // 登录成功后清掉地址栏里可能残留的 #token=...
      if (location.hash && location.hash.indexOf('#token=') === 0 && history.replaceState) {
        history.replaceState(null, '', location.pathname + location.search);
      }

      var $ = function (id) { return document.getElementById(id); };
      var KNOWN_KEYS = { title: 1, date: 1, slug: 1, description: 1, categories: 1, tags: 1, image: 1, draft: 1 };
      var state = {
        vditor: null,
        currentPath: null,
        currentSha: null,
        dirty: false,
        posts: [],
        extra: [],
        loading: true,
        saving: false
      };

      function setStatus(message, kind, link) {
        var el = $('status');
        el.className = 'status' + (kind ? ' ' + kind : '');
        el.textContent = message || '';
        if (link) {
          var a = document.createElement('a');
          a.href = link;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = '查看提交';
          el.appendChild(a);
        }
      }

      function setDirty(value) {
        state.dirty = !!value;
        $('dirty-indicator').hidden = !state.dirty;
      }

      function nowShanghai() {
        var d = new Date(Date.now() + 8 * 3600 * 1000);
        return d.toISOString().slice(0, 19) + '+08:00';
      }

      function defaultSlug(dateStr) {
        var m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return 'post-' + m[1] + '-' + m[2] + '-' + m[3];
        var d = new Date(Date.now() + 8 * 3600 * 1000);
        return 'post-' + d.toISOString().slice(0, 10);
      }

      function normalizeSlug(raw) {
        return String(raw || '').trim().toLowerCase()
          .replace(/[^\p{L}\p{N}._-]+/gu, '-')
          .replace(/-+/g, '-')
          .replace(/^[-.]+|[-.]+$/g, '');
      }

      function buildNewPath(dateStr, slug) {
        var m = String(dateStr || '').match(/^(\d{4})-(\d{2})/);
        var now = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
        var y = m ? m[1] : now.slice(0, 4);
        var mo = m ? m[2] : now.slice(5, 7);
        var s = normalizeSlug(slug) || defaultSlug(dateStr);
        return 'content/post/' + y + '/' + mo + '/' + s + '/index.md';
      }

      function parseScalar(raw) {
        var v = String(raw == null ? '' : raw).trim();
        if (v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') {
          return v.slice(1, -1).replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        }
        if (v.length >= 2 && v.charAt(0) === "'" && v.charAt(v.length - 1) === "'") {
          return v.slice(1, -1).replace(/''/g, "'");
        }
        if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
        if (/^(null|~)$/i.test(v)) return '';
        return v;
      }

      function parseInlineList(raw) {
        var inner = raw.trim().slice(1, -1).trim();
        if (!inner) return [];
        var out = [];
        var cur = '';
        var quote = null;
        for (var i = 0; i < inner.length; i++) {
          var ch = inner.charAt(i);
          if (quote) {
            cur += ch;
            if (ch === quote && inner.charAt(i - 1) !== '\\') quote = null;
          } else if (ch === '"' || ch === "'") {
            quote = ch;
            cur += ch;
          } else if (ch === ',') {
            out.push(parseScalar(cur));
            cur = '';
          } else {
            cur += ch;
          }
        }
        if (cur.trim()) out.push(parseScalar(cur));
        return out;
      }

      function parseFrontMatter(text) {
        text = String(text || '').replace(/\r\n/g, '\n');
        var lines = text.split('\n');
        var fields = { title: '', date: '', slug: '', description: '', categories: [], tags: [], image: '', draft: false };
        var extra = [];
        if (lines.length < 2 || lines[0].trim() !== '---') return { fields: fields, extra: extra, body: text };
        var end = -1;
        for (var k = 1; k < lines.length; k++) {
          if (/^(---|\.\.\.)\s*$/.test(lines[k])) { end = k; break; }
        }
        if (end === -1) return { fields: fields, extra: extra, body: text };
        var fm = lines.slice(1, end);
        var body = lines.slice(end + 1).join('\n').replace(/^\n+/, '');
        var i = 0;
        while (i < fm.length) {
          var line = fm[i];
          if (!line.trim() || /^\s*#/.test(line)) { i++; continue; }
          if (/^\s/.test(line)) { extra.push({ raw: line }); i++; continue; }
          var m = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
          if (!m) { extra.push({ raw: line }); i++; continue; }
          var key = m[1];
          var rest = m[2].trim();
          if (!KNOWN_KEYS[key]) {
            var block = [line];
            var j = i + 1;
            while (j < fm.length && /^\s/.test(fm[j])) { block.push(fm[j]); j++; }
            extra.push({ raw: block.join('\n') });
            i = j;
            continue;
          }
          if (rest === '') {
            var list = [];
            var j2 = i + 1;
            while (j2 < fm.length) {
              var l = fm[j2];
              if (/^\s*-\s+/.test(l) || /^\s*-\s*$/.test(l)) {
                list.push(parseScalar(l.replace(/^\s*-\s?/, '')));
                j2++;
              } else {
                break;
              }
            }
            if (key === 'categories' || key === 'tags') fields[key] = list.map(String);
            else fields[key] = list.length ? String(list[0]) : '';
            i = j2;
            continue;
          }
          if (/^\[.*\]$/.test(rest)) {
            var arr = parseInlineList(rest);
            if (key === 'categories' || key === 'tags') fields[key] = arr.map(String);
            else fields[key] = arr.length ? String(arr[0]) : '';
          } else {
            var val = parseScalar(rest);
            if (key === 'categories' || key === 'tags') {
              fields[key] = Array.isArray(val) ? val.map(String) : (String(val || '').trim() ? [String(val).trim()] : []);
            } else if (key === 'draft') {
              fields.draft = val === true || String(val).toLowerCase() === 'true';
            } else {
              fields[key] = String(val == null ? '' : val);
            }
          }
          i++;
        }
        return { fields: fields, extra: extra, body: body };
      }

      function quoteYaml(value) {
        var s = String(value == null ? '' : value);
        return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '') + '"';
      }

      function yamlListItem(value) {
        var s = String(value == null ? '' : value);
        if (s && !/[\r\n]/.test(s) && !/^[\s\-?:,\[\]{}#&*!|>'"%@\x60]/.test(s) && !/:\s| #/.test(s)) return s;
        return quoteYaml(s);
      }

      function serializePost(meta, body, extra) {
        var lines = ['---'];
        lines.push('title: ' + quoteYaml(meta.title));
        lines.push('date: ' + quoteYaml(meta.date));
        lines.push('slug: ' + quoteYaml(meta.slug));
        if (meta.description) lines.push('description: ' + quoteYaml(meta.description));
        if (meta.categories.length) {
          lines.push('categories:');
          meta.categories.forEach(function (c) { lines.push('  - ' + yamlListItem(c)); });
        }
        if (meta.tags.length) {
          lines.push('tags:');
          meta.tags.forEach(function (t) { lines.push('  - ' + yamlListItem(t)); });
        }
        if (meta.image) lines.push('image: ' + quoteYaml(meta.image));
        lines.push('draft: ' + (meta.draft ? 'true' : 'false'));
        (extra || []).forEach(function (entry) {
          if (entry && entry.raw) lines.push(entry.raw);
        });
        lines.push('---');
        var cleanBody = String(body == null ? '' : body).replace(/\r\n/g, '\n').replace(/^\n+/, '');
        if (cleanBody && !/\n$/.test(cleanBody)) cleanBody += '\n';
        return lines.join('\n') + '\n\n' + cleanBody;
      }

      function splitList(value) {
        return String(value || '').split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
      }

      function collectMeta() {
        return {
          title: $('f-title').value.trim(),
          date: $('f-date').value.trim(),
          slug: $('f-slug').value.trim(),
          description: $('f-description').value.trim(),
          categories: splitList($('f-categories').value),
          tags: splitList($('f-tags').value),
          image: $('f-image').value.trim(),
          draft: $('f-draft').checked
        };
      }

      function updatePathHint() {
        if (state.currentPath) {
          $('f-path').textContent = state.currentPath;
          return;
        }
        var meta = collectMeta();
        $('f-path').textContent = buildNewPath(meta.date, meta.slug || meta.title);
      }

      function renderList() {
        var list = $('post-list');
        list.textContent = '';
        if (!state.posts.length) {
          var empty = document.createElement('div');
          empty.className = 'muted';
          empty.textContent = '暂无文章';
          list.appendChild(empty);
          return;
        }
        state.posts.forEach(function (post) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'post-item' + (post.path === state.currentPath ? ' active' : '');
          btn.dataset.path = post.path;
          var title = document.createElement('div');
          title.className = 'post-title';
          title.textContent = post.slug || post.path;
          var sub = document.createElement('div');
          sub.className = 'post-sub';
          sub.textContent = post.year ? post.year + '-' + post.month : post.path;
          btn.appendChild(title);
          btn.appendChild(sub);
          btn.addEventListener('click', function () { openPost(post.path); });
          list.appendChild(btn);
        });
      }

      function loadPosts() {
        return fetch('/api/posts').then(function (res) {
          if (res.status === 401) { location.reload(); throw new Error('未登录'); }
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || '加载文章列表失败');
            state.posts = data.items || [];
            renderList();
            if (data.truncated) setStatus('仓库文件较多，列表可能不完整', 'error');
          });
        }).catch(function (err) {
          var list = $('post-list');
          list.textContent = '';
          var div = document.createElement('div');
          div.className = 'muted';
          div.textContent = '加载失败：' + err.message;
          list.appendChild(div);
        });
      }

      function newPost() {
        if (state.dirty && !confirm('当前文章有未保存的修改，确定要新建吗？')) return;
        var date = nowShanghai();
        $('f-title').value = '';
        $('f-date').value = date;
        $('f-slug').value = defaultSlug(date);
        $('f-description').value = '';
        $('f-categories').value = '';
        $('f-tags').value = '';
        $('f-image').value = '';
        $('f-draft').checked = false;
        state.currentPath = null;
        state.currentSha = null;
        state.extra = [];
        state.loading = true;
        if (state.vditor) state.vditor.setValue('', true);
        updatePathHint();
        renderList();
        setStatus('');
        window.setTimeout(function () {
          state.loading = false;
          setDirty(false);
        }, 80);
        $('f-title').focus();
      }

      function openPost(path) {
        if (state.dirty && !confirm('当前文章有未保存的修改，确定要切换吗？')) return;
        setStatus('正在加载…');
        fetch('/api/posts?path=' + encodeURIComponent(path)).then(function (res) {
          if (res.status === 401) { location.reload(); throw new Error('未登录'); }
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || '加载失败');
            var parsed = parseFrontMatter(data.content);
            var f = parsed.fields;
            $('f-title').value = f.title || '';
            $('f-date').value = f.date || '';
            $('f-slug').value = f.slug || '';
            $('f-description').value = f.description || '';
            $('f-categories').value = (f.categories || []).join(', ');
            $('f-tags').value = (f.tags || []).join(', ');
            $('f-image').value = typeof f.image === 'string' ? f.image : '';
            $('f-draft').checked = !!f.draft;
            state.currentPath = data.path;
            state.currentSha = data.sha;
            state.extra = parsed.extra || [];
            state.loading = true;
            state.vditor.setValue(parsed.body || '', true);
            updatePathHint();
            renderList();
            setStatus('已加载 ' + data.path);
            window.setTimeout(function () {
              state.loading = false;
              setDirty(false);
            }, 80);
          });
        }).catch(function (err) {
          setStatus('加载失败：' + err.message, 'error');
        });
      }

      function savePost() {
        if (state.saving || !state.vditor) return;
        var meta = collectMeta();
        if (!meta.title) {
          setStatus('请填写标题', 'error');
          $('f-title').focus();
          return;
        }
        if (!/^\d{4}-\d{2}-\d{2}/.test(meta.date)) {
          setStatus('日期格式应以 YYYY-MM-DD 开头，例如 2027-01-02T11:00:00+08:00', 'error');
          $('f-date').focus();
          return;
        }
        var slug = normalizeSlug(meta.slug || meta.title) || defaultSlug(meta.date);
        meta.slug = slug;
        $('f-slug').value = slug;
        var path = state.currentPath || buildNewPath(meta.date, slug);
        if (!state.currentPath && !confirm('将创建文章：\n' + path + '\n\n确认保存并推送到 master？')) return;
        var body = state.vditor.getValue();
        var content = serializePost(meta, body, state.extra);
        var payload = {
          path: path,
          content: content,
          message: (state.currentPath ? 'Update post via admin: ' : 'Create post via admin: ') + slug
        };
        if (state.currentPath && state.currentSha) payload.sha = state.currentSha;
        state.saving = true;
        $('btn-save').disabled = true;
        setStatus('正在提交到 GitHub…');
        fetch('/api/posts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (res) {
          if (res.status === 401) { location.reload(); throw new Error('未登录'); }
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || ('保存失败 (' + res.status + ')'));
            state.currentPath = data.path || path;
            state.currentSha = data.sha || null;
            updatePathHint();
            setDirty(false);
            setStatus('已提交，Cloudflare Pages 将自动重新构建', 'success', data.commitUrl);
            return loadPosts();
          });
        }).catch(function (err) {
          setStatus('保存失败：' + err.message, 'error');
        }).then(function () {
          state.saving = false;
          $('btn-save').disabled = false;
        });
      }

      function onFieldChange(event) {
        if (state.loading) return;
        var id = event.target && event.target.id;
        if (id === 'f-date' || id === 'f-slug') updatePathHint();
        setDirty(true);
      }

      function initEditor() {
        if (!window.Vditor) {
          $('vditor').textContent = 'Vditor 资源加载失败，请检查 /vditor/dist/index.min.js 是否存在';
          return;
        }
        state.vditor = new Vditor('vditor', {
          cdn: '/vditor',
          lang: 'zh_CN',
          mode: 'ir',
          height: '100%',
          placeholder: '正文使用 Markdown，可粘贴或拖拽图片上传到图床…',
          cache: { enable: false },
          counter: { enable: true },
          toolbar: ['emoji', 'headings', 'bold', 'italic', 'strike', 'link', '|', 'list', 'ordered-list', 'check', 'outdent', 'indent', '|', 'quote', 'line', 'code', 'inline-code', '|', 'upload', 'table', '|', 'undo', 'redo', '|', 'fullscreen', 'edit-mode', 'export', 'outline', 'preview'],
          upload: {
            url: '/api/upload',
            fieldName: 'file',
            accept: 'image/*',
            multiple: false,
            max: 20 * 1024 * 1024,
            format: function (files, responseText) {
              try {
                var r = JSON.parse(responseText);
                if (r && r.code === 0 && r.data && r.data.succMap) return responseText;
                var names = [];
                for (var i = 0; i < files.length; i++) names.push(files[i].name);
                return JSON.stringify({ msg: (r && r.msg) || '上传失败', code: 1, data: { errFiles: names, succMap: {} } });
              } catch (e) {
                return JSON.stringify({ msg: '上传响应解析失败', code: 1, data: { errFiles: [], succMap: {} } });
              }
            }
          },
          input: function () {
            if (state.loading) return;
            setDirty(true);
          },
          after: function () {
            state.loading = false;
            newPost();
            loadPosts();
          }
        });
      }

      ['f-title', 'f-date', 'f-slug', 'f-description', 'f-categories', 'f-tags', 'f-image', 'f-draft'].forEach(function (id) {
        var el = $(id);
        el.addEventListener('input', onFieldChange);
        el.addEventListener('change', onFieldChange);
      });

      $('btn-new').addEventListener('click', newPost);
      $('btn-save').addEventListener('click', savePost);
      $('btn-refresh').addEventListener('click', function () { loadPosts(); });
      $('btn-logout').addEventListener('click', function () {
        if (state.dirty && !confirm('当前文章有未保存的修改，确定退出吗？')) return;
        fetch('/api/auth', { method: 'DELETE' }).then(function () { location.reload(); });
      });

      document.addEventListener('keydown', function (event) {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          savePost();
        }
      });

      window.addEventListener('beforeunload', function (event) {
        if (!state.dirty) return;
        event.preventDefault();
        event.returnValue = '';
      });

      initEditor();
    })();
  </script>
</body>
</html>`;
}
