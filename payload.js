function curlletMain() {
  'use strict';
  if (window.__curllet) { window.__curllet.show(); return; }
  var JA = (navigator.language || '').toLowerCase().indexOf('ja') === 0;
  var L = JA ? {
    title: 'CurlLet', send: '送信', sending: '送信中…',
    method: 'メソッド', url: 'URL', headers: 'ヘッダ（1行に Name: value）', body: 'ボディ',
    cred: '認証情報（credentials）', credSame: 'same-origin（同一オリジンのみCookie送信）',
    credInclude: 'include（常にCookie送信）', credOmit: 'omit（Cookieを送らない）',
    curlPaste: 'curlコマンドを貼り付けて取り込む', curlPh: "curl 'https://example.com/api' -H 'Content-Type: application/json' --data '{\"a\":1}'",
    parse: '取り込む', genCurl: 'curlコマンドをコピー', copyRes: 'レスポンスをコピー',
    copied: 'コピーしました', parseOk: 'curlコマンドを取り込みました', parseNg: 'curlコマンドとして読み取れませんでした',
    result: '結果', resHeaders: 'レスポンスヘッダ', resBody: 'レスポンス本文',
    history: '履歴', historyEmpty: 'まだ履歴がありません', clearHistory: '履歴を消す',
    close: '終了', collapse: '最小化', expand: '開く',
    originNoteSame: '同一オリジン宛て: Cookie付きで自由に送れます。',
    originNoteCross: '別オリジン宛て: 相手サイトのCORS設定次第です。許可がなければブラウザがブロックします。',
    forbiddenNote: 'ブラウザが送らせてくれないヘッダが含まれています（自動で除外されます）: ',
    corsError: '送信できませんでした。別オリジン宛ての場合は、相手サイトのCORS設定でブロックされた可能性が高いです（curlと違い、ブラウザは相手の許可なしにレスポンスを読めません）。',
    netError: '送信できませんでした。URL・接続・Mixed Content（httpsページからhttp宛て）を確認してください。',
    truncated: '…（表示は先頭200KBまで。コピーも表示分のみです）',
    noBody: '（本文なし）', ms: 'ms', bytes: 'bytes',
    jsonBtn: 'Content-Type: application/json を入れる',
    ignoredOpts: '取り込み時に無視したオプション: '
  } : {
    title: 'CurlLet', send: 'Send', sending: 'Sending…',
    method: 'Method', url: 'URL', headers: 'Headers (one "Name: value" per line)', body: 'Body',
    cred: 'Credentials', credSame: 'same-origin (cookies only to same origin)',
    credInclude: 'include (always send cookies)', credOmit: 'omit (never send cookies)',
    curlPaste: 'Paste a curl command to import', curlPh: "curl 'https://example.com/api' -H 'Content-Type: application/json' --data '{\"a\":1}'",
    parse: 'Import', genCurl: 'Copy as curl command', copyRes: 'Copy response',
    copied: 'Copied', parseOk: 'Imported the curl command', parseNg: 'Could not parse that as a curl command',
    result: 'Result', resHeaders: 'Response headers', resBody: 'Response body',
    history: 'History', historyEmpty: 'No history yet', clearHistory: 'Clear history',
    close: 'Close', collapse: 'Minimize', expand: 'Open',
    originNoteSame: 'Same-origin: sent freely, cookies included.',
    originNoteCross: 'Cross-origin: depends on the target site\'s CORS settings. Without permission the browser blocks it.',
    forbiddenNote: 'Contains headers the browser refuses to send (they will be dropped): ',
    corsError: 'Request failed. For cross-origin targets this is usually the target site\'s CORS policy blocking it (unlike curl, the browser cannot read the response without permission).',
    netError: 'Request failed. Check the URL, connection, and mixed content (http target from an https page).',
    truncated: '… (showing first 200KB; copy covers the shown part only)',
    noBody: '(no body)', ms: 'ms', bytes: 'bytes',
    jsonBtn: 'Insert Content-Type: application/json',
    ignoredOpts: 'Options ignored on import: '
  };
  var FORBIDDEN = ['accept-charset','accept-encoding','access-control-request-headers','access-control-request-method','connection','content-length','cookie','cookie2','date','dnt','expect','host','keep-alive','origin','referer','te','trailer','transfer-encoding','upgrade','via','user-agent'];
  var HIST_KEY = 'curllet.history.v1';
  var state = { collapsed: false, sending: false, lastResponseText: '' };

  function loadHistory() {
    try { var h = JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); return Array.isArray(h) ? h : []; }
    catch (e) { return []; }
  }
  function saveHistory(h) { try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 20))); } catch (e) {} }

  // ---------- curl parsing ----------
  function tokenize(s) {
    var out = [], i = 0, cur = '', has = false;
    s = s.replace(/\\\r?\n/g, ' ');
    while (i < s.length) {
      var c = s[i];
      if (c === "'" ) {
        has = true; i++;
        while (i < s.length && s[i] !== "'") { cur += s[i]; i++; }
        i++;
      } else if (c === '"') {
        has = true; i++;
        while (i < s.length && s[i] !== '"') {
          if (s[i] === '\\' && i + 1 < s.length && '"\\$`'.indexOf(s[i + 1]) >= 0) { cur += s[i + 1]; i += 2; }
          else { cur += s[i]; i++; }
        }
        i++;
      } else if (c === '\\' && i + 1 < s.length) {
        has = true; cur += s[i + 1]; i += 2;
      } else if (/\s/.test(c)) {
        if (has) { out.push(cur); cur = ''; has = false; }
        i++;
      } else { has = true; cur += c; i++; }
    }
    if (has) out.push(cur);
    return out;
  }
  function parseCurl(text) {
    var toks = tokenize(text.trim());
    if (!toks.length) return null;
    if (toks[0] === 'curl') toks.shift();
    var r = { method: '', url: '', headers: [], body: '', ignored: [] };
    var dataParts = [];
    function needVal(i) { return i + 1 < toks.length ? toks[i + 1] : ''; }
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t === '-X' || t === '--request') { r.method = needVal(i).toUpperCase(); i++; }
      else if (t.indexOf('--request=') === 0) r.method = t.slice(10).toUpperCase();
      else if (t === '-H' || t === '--header') { r.headers.push(needVal(i)); i++; }
      else if (t.indexOf('--header=') === 0) r.headers.push(t.slice(9));
      else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary' || t === '--data-ascii') { dataParts.push(needVal(i)); i++; }
      else if (t.indexOf('--data=') === 0) dataParts.push(t.slice(7));
      else if (t.indexOf('--data-raw=') === 0) dataParts.push(t.slice(11));
      else if (t === '--data-urlencode') { dataParts.push(needVal(i)); i++; }
      else if (t === '-u' || t === '--user') {
        var cred = needVal(i); i++;
        try { r.headers.push('Authorization: Basic ' + btoa(cred)); } catch (e) { r.ignored.push('-u'); }
      }
      else if (t === '-A' || t === '--user-agent') { r.headers.push('User-Agent: ' + needVal(i)); i++; }
      else if (t === '-e' || t === '--referer') { r.headers.push('Referer: ' + needVal(i)); i++; }
      else if (t === '-b' || t === '--cookie') { r.headers.push('Cookie: ' + needVal(i)); i++; }
      else if (t === '--url') { r.url = needVal(i); i++; }
      else if (t === '-G' || t === '--get') { if (!r.method) r.method = 'GET'; }
      else if (t === '-I' || t === '--head') { r.method = 'HEAD'; }
      else if (/^-[a-zA-Z]+$/.test(t) && t.length > 2 && !/^[^-]/.test(t)) {
        // bundled short flags like -sS, -k, -i, -v: ignore, unless it contains d/H/X/u
        if (/[dHXu]/.test(t)) r.ignored.push(t);
      }
      else if (t.charAt(0) === '-') {
        // known value-taking options we skip with their value
        if (['-o','--output','-w','--write-out','--connect-timeout','-m','--max-time','--retry','-x','--proxy','--cacert','-E','--cert','--key','-F','--form','--form-string','-T','--upload-file','--resolve','--interface','-a','--append'].indexOf(t) >= 0) {
          r.ignored.push(t); i++;
        } else if (t.indexOf('=') > 0) { r.ignored.push(t.split('=')[0]); }
        else if (['-s','-S','-v','-i','-k','--insecure','--compressed','-L','--location','-f','--fail','--http1.1','--http2','-g','--globoff','--no-buffer','-N','-#','--progress-bar','--silent','--show-error','--verbose','--include'].indexOf(t) < 0) {
          r.ignored.push(t);
        }
      }
      else if (!r.url) r.url = t;
    }
    if (dataParts.length) {
      r.body = dataParts.join('&');
      if (!r.method) r.method = 'POST';
      var hasCt = r.headers.some(function (h) { return /^content-type\s*:/i.test(h); });
      if (!hasCt) r.headers.push('Content-Type: application/x-www-form-urlencoded');
    }
    if (!r.method) r.method = 'GET';
    if (!r.url) return null;
    return r;
  }
  function shellQuote(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }
  function buildCurl(method, url, headerLines, body) {
    var parts = ['curl ' + shellQuote(url)];
    if (method && method !== 'GET') parts.push('-X ' + method);
    headerLines.forEach(function (h) { if (h.trim()) parts.push('-H ' + shellQuote(h.trim())); });
    if (body) parts.push('--data ' + shellQuote(body));
    return parts.join(' \\\n  ');
  }

  // ---------- panel ----------
  var host = document.createElement('div');
  host.id = 'curllet-host';
  host.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;width:min(560px,calc(100vw - 16px))';
  var shadow = host.attachShadow({ mode: 'open' });
  var css = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}',
    '.panel{background:#0d1117;color:#e6edf3;border:1px solid #8a6d1f;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.55);overflow:hidden}',
    '.head{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#161b22;border-bottom:1px solid #30363d}',
    '.title{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:800;font-size:17px;color:#f0b429;flex:1}',
    '.origin{font-size:12px;color:#a8b8c8;word-break:break-all;padding:6px 12px 0}',
    '.body{padding:10px 12px 12px;max-height:min(78dvh,720px);overflow:auto}',
    'label{display:block;font-size:13px;font-weight:700;color:#a8b8c8;margin:10px 0 4px}',
    'input[type=text],select,textarea{width:100%;background:#0a0e14;color:#e6edf3;border:1px solid #30363d;border-radius:10px;padding:10px 11px;font-size:16px}',
    'textarea{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;min-height:58px;resize:vertical}',
    '.row{display:flex;gap:8px}.row .m{flex:0 0 128px}.row .u{flex:1;min-width:0}',
    'button{border:1px solid #30363d;background:#1c2330;color:#e6edf3;border-radius:10px;min-height:44px;padding:9px 14px;font-size:14.5px;font-weight:700;cursor:pointer}',
    'button:hover{border-color:#79c0ff}',
    'button.primary{background:#f0b429;color:#241a00;border-color:#f0b429;font-size:16px;width:100%;margin-top:12px}',
    'button.primary:disabled{opacity:.55;cursor:wait}',
    'button.small{min-height:44px;padding:7px 11px;font-size:13.5px}',
    'button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #79c0ff;outline-offset:2px}',
    '.btnrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
    '.note{font-size:13px;color:#a8b8c8;margin-top:6px;line-height:1.55}',
    '.note.warn{color:#f0b429}',
    '.msg{font-size:13.5px;margin-top:8px;color:#7ee787;min-height:1.2em}',
    '.msg.err{color:#ff7b72}',
    '.status{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:16px;font-weight:800;margin-top:12px}',
    '.status.ok{color:#7ee787}.status.ng{color:#ff7b72}',
    'pre{background:#0a0e14;border:1px solid #30363d;border-radius:10px;padding:10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;white-space:pre-wrap;word-break:break-all;max-height:260px;overflow:auto;margin:4px 0 0}',
    '.hist{margin-top:6px;display:flex;flex-direction:column;gap:6px}',
    '.hist button{text-align:left;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;font-weight:600;word-break:break-all}',
    '.hist .st{color:#7ee787}.hist .st.ng{color:#ff7b72}',
    '@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}'
  ].join('\n');
  shadow.innerHTML = '<style>' + css + '</style>' +
    '<div class="panel" role="dialog" aria-label="CurlLet">' +
    '<div class="head"><span class="title">CurlLet</span>' +
    '<button type="button" class="small" id="collapseBtn" aria-label="' + L.collapse + '">' + L.collapse + '</button>' +
    '<button type="button" class="small" id="closeBtn" aria-label="' + L.close + '">' + L.close + '</button></div>' +
    '<div class="origin" id="originLine"></div>' +
    '<div class="body" id="panelBody">' +
      '<label for="curlIn">' + L.curlPaste + '</label>' +
      '<textarea id="curlIn" placeholder="' + L.curlPh.replace(/"/g, '&quot;') + '" spellcheck="false"></textarea>' +
      '<div class="btnrow"><button type="button" class="small" id="parseBtn">' + L.parse + '</button></div>' +
      '<div class="row"><div class="m"><label for="methodIn">' + L.method + '</label>' +
      '<input type="text" id="methodIn" list="methods" value="GET" autocomplete="off" spellcheck="false">' +
      '<datalist id="methods"><option value="GET"></option><option value="POST"></option><option value="PUT"></option><option value="PATCH"></option><option value="DELETE"></option><option value="HEAD"></option><option value="OPTIONS"></option></datalist></div>' +
      '<div class="u"><label for="urlIn">' + L.url + '</label>' +
      '<input type="text" id="urlIn" autocomplete="off" spellcheck="false"></div></div>' +
      '<div class="note" id="originNote" aria-live="polite"></div>' +
      '<label for="headersIn">' + L.headers + '</label>' +
      '<textarea id="headersIn" placeholder="Content-Type: application/json" spellcheck="false"></textarea>' +
      '<div class="btnrow"><button type="button" class="small" id="jsonBtn">' + L.jsonBtn + '</button></div>' +
      '<div class="note warn" id="forbiddenNote" hidden></div>' +
      '<label for="bodyIn">' + L.body + '</label>' +
      '<textarea id="bodyIn" spellcheck="false"></textarea>' +
      '<label for="credIn">' + L.cred + '</label>' +
      '<select id="credIn"><option value="same-origin">' + L.credSame + '</option>' +
      '<option value="include">' + L.credInclude + '</option>' +
      '<option value="omit">' + L.credOmit + '</option></select>' +
      '<button type="button" class="primary" id="sendBtn">' + L.send + '</button>' +
      '<div class="btnrow"><button type="button" class="small" id="genBtn">' + L.genCurl + '</button>' +
      '<button type="button" class="small" id="copyResBtn">' + L.copyRes + '</button></div>' +
      '<div class="msg" id="msg" aria-live="polite"></div>' +
      '<div id="resultArea" hidden>' +
        '<div class="status" id="statusLine" aria-live="polite"></div>' +
        '<label>' + L.resHeaders + '</label><pre id="resHeaders"></pre>' +
        '<label>' + L.resBody + '</label><pre id="resBody"></pre>' +
      '</div>' +
      '<label>' + L.history + '</label>' +
      '<div class="hist" id="histList"></div>' +
      '<div class="btnrow"><button type="button" class="small" id="clearHistBtn">' + L.clearHistory + '</button></div>' +
    '</div></div>';
  (document.body || document.documentElement).appendChild(host);

  function $(id) { return shadow.getElementById(id); }
  var methodIn = $('methodIn'), urlIn = $('urlIn'), headersIn = $('headersIn'), bodyIn = $('bodyIn'),
      credIn = $('credIn'), msg = $('msg');
  urlIn.value = location.href;
  $('originLine').textContent = location.origin;

  function setMsg(text, isErr) { msg.textContent = text || ''; msg.className = 'msg' + (isErr ? ' err' : ''); }
  function absUrl(u) { try { return new URL(u, location.href); } catch (e) { return null; } }
  function refreshNotes() {
    var u = absUrl(urlIn.value.trim());
    $('originNote').textContent = !u ? '' : (u.origin === location.origin ? L.originNoteSame : L.originNoteCross);
    var bad = [];
    headersIn.value.split('\n').forEach(function (line) {
      var m = line.match(/^\s*([^:\s]+)\s*:/);
      if (m && FORBIDDEN.indexOf(m[1].toLowerCase()) >= 0) bad.push(m[1]);
    });
    var fn = $('forbiddenNote');
    if (bad.length) { fn.hidden = false; fn.textContent = L.forbiddenNote + bad.join(', '); }
    else fn.hidden = true;
  }
  urlIn.addEventListener('input', refreshNotes);
  headersIn.addEventListener('input', refreshNotes);
  refreshNotes();

  function copyText(text) {
    function done() { setMsg(L.copied); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { setMsg(text, true); }
      ta.remove();
    }
  }

  $('jsonBtn').addEventListener('click', function () {
    if (/^content-type\s*:/im.test(headersIn.value)) {
      headersIn.value = headersIn.value.replace(/^content-type\s*:.*$/im, 'Content-Type: application/json');
    } else {
      headersIn.value = (headersIn.value.trim() ? headersIn.value.replace(/\n?$/, '\n') : '') + 'Content-Type: application/json';
    }
    refreshNotes();
  });

  $('parseBtn').addEventListener('click', function () {
    var r = parseCurl($('curlIn').value);
    if (!r) { setMsg(L.parseNg, true); return; }
    methodIn.value = r.method;
    urlIn.value = r.url;
    headersIn.value = r.headers.join('\n');
    bodyIn.value = r.body;
    refreshNotes();
    setMsg(L.parseOk + (r.ignored.length ? ' / ' + L.ignoredOpts + r.ignored.join(', ') : ''));
  });

  $('genBtn').addEventListener('click', function () {
    copyText(buildCurl(methodIn.value.trim().toUpperCase() || 'GET', urlIn.value.trim(),
      headersIn.value.split('\n'), bodyIn.value));
  });
  $('copyResBtn').addEventListener('click', function () {
    if (state.lastResponseText) copyText(state.lastResponseText);
  });

  function renderHistory() {
    var h = loadHistory(), list = $('histList');
    list.innerHTML = '';
    if (!h.length) {
      var d = document.createElement('div');
      d.className = 'note'; d.textContent = L.historyEmpty; list.appendChild(d); return;
    }
    h.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      var st = document.createElement('span');
      st.className = 'st' + (item.status >= 200 && item.status < 400 ? '' : ' ng');
      st.textContent = (item.status || 'ERR') + ' ';
      b.appendChild(st);
      b.appendChild(document.createTextNode(item.method + ' ' + item.url));
      b.addEventListener('click', function () {
        methodIn.value = item.method; urlIn.value = item.url;
        headersIn.value = item.headers || ''; bodyIn.value = item.body || '';
        credIn.value = item.credentials || 'same-origin';
        refreshNotes(); setMsg('');
      });
      list.appendChild(b);
    });
  }
  $('clearHistBtn').addEventListener('click', function () { saveHistory([]); renderHistory(); });
  renderHistory();

  $('sendBtn').addEventListener('click', function () {
    if (state.sending) return;
    var method = (methodIn.value.trim() || 'GET').toUpperCase();
    var url = urlIn.value.trim();
    var u = absUrl(url);
    if (!u) { setMsg(L.netError, true); return; }
    var headers = {};
    headersIn.value.split('\n').forEach(function (line) {
      var m = line.match(/^\s*([^:\s]+)\s*:\s*(.*)$/);
      if (m) headers[m[1]] = m[2];
    });
    var opts = { method: method, headers: headers, credentials: credIn.value, redirect: 'follow' };
    if (bodyIn.value && method !== 'GET' && method !== 'HEAD') opts.body = bodyIn.value;
    state.sending = true;
    var btn = $('sendBtn');
    btn.disabled = true; btn.textContent = L.sending; setMsg('');
    var t0 = performance.now();
    fetch(u.href, opts).then(function (res) {
      return res.text().then(function (text) {
        var ms = Math.round(performance.now() - t0);
        var headLines = [];
        res.headers.forEach(function (v, k) { headLines.push(k + ': ' + v); });
        var shown = text;
        var ct = res.headers.get('content-type') || '';
        if (/json/i.test(ct) || /^\s*[[{]/.test(text)) {
          try { shown = JSON.stringify(JSON.parse(text), null, 2); } catch (e) {}
        }
        var truncated = false;
        if (shown.length > 200 * 1024) { shown = shown.slice(0, 200 * 1024); truncated = true; }
        $('resultArea').hidden = false;
        var sl = $('statusLine');
        sl.className = 'status ' + (res.ok ? 'ok' : 'ng');
        sl.textContent = res.status + ' ' + res.statusText + ' / ' + ms + L.ms + ' / ' +
          new Blob([text]).size + ' ' + L.bytes + (res.redirected ? ' / → ' + res.url : '');
        $('resHeaders').textContent = headLines.join('\n') || L.noBody;
        $('resBody').textContent = (shown || L.noBody) + (truncated ? '\n' + L.truncated : '');
        state.lastResponseText = shown;
        var h = loadHistory();
        h.unshift({ method: method, url: u.href, headers: headersIn.value, body: bodyIn.value,
                    credentials: credIn.value, status: res.status, at: Date.now() });
        saveHistory(h); renderHistory();
      });
    }).catch(function (err) {
      $('resultArea').hidden = false;
      var sl = $('statusLine');
      sl.className = 'status ng';
      sl.textContent = 'ERR / ' + Math.round(performance.now() - t0) + L.ms;
      $('resHeaders').textContent = L.noBody;
      var cross = u.origin !== location.origin;
      $('resBody').textContent = cross ? L.corsError : L.netError;
      state.lastResponseText = '';
      var h = loadHistory();
      h.unshift({ method: method, url: u.href, headers: headersIn.value, body: bodyIn.value,
                  credentials: credIn.value, status: 0, at: Date.now() });
      saveHistory(h); renderHistory();
    }).then(function () {
      state.sending = false;
      btn.disabled = false; btn.textContent = L.send;
    });
  });

  $('collapseBtn').addEventListener('click', function () {
    state.collapsed = !state.collapsed;
    $('panelBody').style.display = state.collapsed ? 'none' : '';
    $('originLine').style.display = state.collapsed ? 'none' : '';
    this.textContent = state.collapsed ? L.expand : L.collapse;
    this.setAttribute('aria-label', state.collapsed ? L.expand : L.collapse);
  });
  $('closeBtn').addEventListener('click', function () {
    host.remove();
    delete window.__curllet;
  });

  window.__curllet = {
    show: function () {
      if (state.collapsed) $('collapseBtn').click();
      host.scrollIntoView({ block: 'nearest' });
    }
  };
}

// Auto-run when loaded via the short loader bookmarklet (script tag).
// Alert on failure so a startup error never looks like "nothing happened".
try { curlletMain(); } catch (e) { alert('CurlLet failed to start: ' + (e && e.message || e)); }
