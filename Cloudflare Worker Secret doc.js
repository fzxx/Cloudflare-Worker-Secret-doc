var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/config.js
var Config = {
  SharePath: "s",
  // 分享路径
  DeletePath: "delete",
  // 删除路径
  Shareid_control: 2,
  // 1: UUID, 2: 哈希ID
  Max_times: -1,
  // 最大浏览次数，-1表示无限制
  Max_countdown: 10080,
  // 最长倒计时（分钟），-1表示不限制，1440是一天，10080是一周，43200是一个月，525600是一年
  HmacKey: "\u98CE\u4E4B\u6687\u60F3",
  // HMAC密钥，用于请求签名验证；密钥随页面脚本下发，仅作为轻量防滥用手段，不构成机密
  HomePageCacheDuration: 36e5,
  // 首页内存缓存时间（毫秒），1小时 = 3600000
  BrowserCacheDuration: 86400,
  // 浏览器缓存时间（秒），1天 = 86400
  MaxBodySize: 512 * 1024
  // 请求体大小上限（字符数）；前端密文是 Base64 ASCII，1 字符约等于 1 字节
};

// src/utils/response.js
var createResponse = /* @__PURE__ */ __name((body, status = 200, contentType = "text/html; charset=UTF-8", extraHeaders = {}) => new Response(body, {
  status,
  headers: { "Content-Type": contentType, ...extraHeaders }
}), "createResponse");
var createJSONResponse = /* @__PURE__ */ __name((data, status = 200) => createResponse(JSON.stringify(data), status, "application/json; charset=UTF-8"), "createJSONResponse");
var createHTMLResponse = /* @__PURE__ */ __name((html, status = 200, cacheSeconds = 0) => {
  const headers = cacheSeconds > 0 ? { "Cache-Control": `public, max-age=${cacheSeconds}` } : { "Cache-Control": "no-store" };
  return createResponse(html, status, void 0, headers);
}, "createHTMLResponse");
var createRedirectResponse = /* @__PURE__ */ __name((location = "/") => createResponse("404", 302, "text/plain; charset=UTF-8", { Location: location }), "createRedirectResponse");
var createForbiddenResponse = /* @__PURE__ */ __name(() => createResponse("", 403, "text/plain; charset=UTF-8"), "createForbiddenResponse");
var ERROR_MESSAGES = {
  NOT_FOUND: '\u4E0D\u5B58\u5728\u6216\u5DF2\u8FC7\u671F\u6216\u5DF2\u88AB\u9500\u6BC1\uFF0C<a href="/"><strong>\u8FD4\u56DE\u9996\u9875</strong></a>\u3002',
  INVALID_DATA: '\u6587\u6863\u6570\u636E\u65E0\u6548\uFF0C<a href="/"><strong>\u8FD4\u56DE\u9996\u9875</strong></a>\u3002'
};
var createErrorPage = /* @__PURE__ */ __name((errorMessage, renderHTML2) => createHTMLResponse(renderHTML2(errorMessage, true, null, true, null, "")), "createErrorPage");

// src/utils/crypto.js
async function verifyHmacSignature(message, signature, key) {
  try {
    if (typeof message !== "string" || typeof signature !== "string" || typeof key !== "string") {
      return false;
    }
    if (!/^[0-9a-f]{64}$/.test(signature)) return false;
    const encoder = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode(key),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const signatureBytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      signatureBytes[i] = parseInt(signature.slice(i * 2, i * 2 + 2), 16);
    }
    return await crypto.subtle.verify("HMAC", cryptoKey, signatureBytes, encoder.encode(message));
  } catch {
    return false;
  }
}
__name(verifyHmacSignature, "verifyHmacSignature");
function generateUUIDv7() {
  const randomBytes = new Uint8Array(10);
  crypto.getRandomValues(randomBytes);
  const uuid = new Uint8Array(16);
  let ts = Date.now();
  for (let i = 5; i >= 0; i--) {
    uuid[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  uuid[6] = 112 | randomBytes[0] & 15;
  uuid[7] = randomBytes[1];
  uuid[8] = 128 | randomBytes[2] & 63;
  uuid.set(randomBytes.slice(3), 9);
  const hex = Array.from(uuid, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
__name(generateUUIDv7, "generateUUIDv7");

// src/handlers/auth.js
async function verifyRequestSignature(body, token) {
  if (!token || !body || body.trim() === "") return null;
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed.requestId !== "string" || !parsed.requestId) return null;
  return await verifyHmacSignature(body, token, Config.HmacKey) ? parsed : null;
}
__name(verifyRequestSignature, "verifyRequestSignature");

// src/utils/validation.js
var isValidString = /* @__PURE__ */ __name((val) => typeof val === "string" && val.trim() !== "", "isValidString");
var isValidNumber = /* @__PURE__ */ __name((val) => {
  if (typeof val === "number") return Number.isFinite(val);
  if (typeof val === "string" && val.trim() !== "") return Number.isFinite(Number(val));
  return false;
}, "isValidNumber");
function validateInput(markdown, views, expiration) {
  if (!isValidString(markdown)) return "\u8BF7\u8F93\u5165\u6587\u6863\u5185\u5BB9";
  if (!isValidNumber(views) || Number(views) < 1) return "\u67E5\u770B\u6B21\u6570\u9700\u4E3A 1 \u6216\u4EE5\u4E0A\uFF081=\u9605\u540E\u5373\u711A\uFF0C\u226510000=\u65E0\u9650\u6B21\uFF09";
  if (!isValidNumber(expiration) || Number(expiration) < 1) return "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u6709\u6548\u671F";
  return null;
}
__name(validateInput, "validateInput");
function processViews(views, maxTimes) {
  const viewsInt = Math.floor(Number(views));
  if (viewsInt === 1) return viewsInt;
  return maxTimes === -1 ? viewsInt >= 1e4 ? -1 : viewsInt : Math.min(viewsInt, maxTimes);
}
__name(processViews, "processViews");
function processExpiration(expiration, maxCountdown) {
  const expirationInt = Math.floor(Number(expiration));
  const now = Date.now();
  if (maxCountdown === -1) {
    return now + expirationInt * 60 * 1e3;
  }
  const effectiveExpiration = expirationInt < 1 || expirationInt > maxCountdown ? maxCountdown : expirationInt;
  return now + effectiveExpiration * 60 * 1e3;
}
__name(processExpiration, "processExpiration");
function formatRemainingTime(ms) {
  if (ms === void 0 || ms === null || !Number.isFinite(ms)) return "\u4E0D\u5B58\u5728";
  const totalSeconds = Math.max(0, Math.floor(ms / 1e3));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor(totalSeconds % 86400 / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days) parts.push(days + "\u5929");
  if (days || hours) parts.push(hours + "\u65F6");
  parts.push(minutes + "\u5206");
  if (!days) parts.push(seconds + "\u79D2");
  return parts.join(" ");
}
__name(formatRemainingTime, "formatRemainingTime");

// src/utils/docId.js
var crc32Table = (() => {
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c;
  }
  return table;
})();
function crc32(str) {
  if (typeof str !== "string") return 0;
  let crc = 0 ^ -1;
  for (let i = 0, len = str.length; i < len; i++) {
    crc = crc >>> 8 ^ crc32Table[(crc ^ str.charCodeAt(i)) & 255];
  }
  return (crc ^ -1) >>> 0;
}
__name(crc32, "crc32");
function generateDocIdWithCrc(docId) {
  if (!docId || typeof docId !== "string") return "";
  return `${docId}${crc32(docId).toString(16).padStart(8, "0")}`;
}
__name(generateDocIdWithCrc, "generateDocIdWithCrc");
function validateAndExtractDocId(docIdWithCrc) {
  if (!docIdWithCrc || typeof docIdWithCrc !== "string" || docIdWithCrc.length < 8) return null;
  const crc = docIdWithCrc.slice(-8);
  const docId = docIdWithCrc.slice(0, -8);
  if (!docId) return null;
  return crc === crc32(docId).toString(16).padStart(8, "0") ? docId : null;
}
__name(validateAndExtractDocId, "validateAndExtractDocId");
async function generateHashId() {
  const timestamp = Date.now().toString();
  const randomBytes = new Uint8Array(64);
  crypto.getRandomValues(randomBytes);
  const encoder = new TextEncoder();
  const timestampBytes = encoder.encode(timestamp);
  const combinedBytes = new Uint8Array(timestampBytes.length + randomBytes.length);
  combinedBytes.set(timestampBytes, 0);
  combinedBytes.set(randomBytes, timestampBytes.length);
  const hashBuffer = await crypto.subtle.digest("SHA-512", combinedBytes);
  return btoa(String.fromCharCode(...new Uint8Array(hashBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
__name(generateHashId, "generateHashId");
async function generateDocId(shareidControl) {
  if (shareidControl === 2) {
    return await generateHashId();
  }
  return generateUUIDv7();
}
__name(generateDocId, "generateDocId");

// src/templates/icons.js
var svg = /* @__PURE__ */ __name((s, p) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">${p}</svg>`, "svg");
var S = {
  eye: svg(14, '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg(14, '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'),
  clock: svg(14, '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'),
  lock: svg(14, '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  lockOpen: svg(14, '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'),
  shuffle: svg(14, '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>'),
  link: svg(18, '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  copy: svg(14, '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  check: svg(14, '<polyline points="20 6 9 17 4 12"/>'),
  alert: svg(14, '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'),
  trash: svg(14, '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  edit: svg(14, '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'),
  sun: '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
  moon: '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
};

// src/templates/styles.js
var MD = `h1,h2,h3,h4,h5,h6{margin-top:24px;margin-bottom:16px;font-weight:600;line-height:1.3}
h1{font-size:2em;border-bottom:1px solid var(--border);padding-bottom:.3em}
h2{font-size:1.5em;border-bottom:1px solid var(--border);padding-bottom:.3em}
h3{font-size:1.25em}
h4{font-size:1em}
h5{font-size:.875em}
h6{font-size:.85em;color:var(--text-light)}
p{margin:0 0 16px}
ul,ol{margin:0 0 16px;padding-left:1.6em}
li{margin:.3em 0}
blockquote{margin:0 0 16px;padding:2px 0 2px 14px;color:var(--text-light);border-left:1px solid var(--border)}
pre{position:relative;background:var(--code-block-bg);border:1px solid var(--border);border-radius:var(--radius-md);padding:16px;overflow-x:auto;margin:0 0 16px;font-family:ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,monospace;font-size:.85em;line-height:1.6}
code{background:var(--code-bg);padding:.18em .38em;border-radius:var(--radius-sm);font-size:.875em;font-family:ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,monospace}
pre code{background:transparent;border:0;padding:0;font-size:1em}
table{border-collapse:collapse;margin:0 0 16px;width:100%;display:block;overflow-x:auto}
th,td{padding:8px 14px;border:1px solid var(--border);text-align:left}
th{background:var(--table-head);font-weight:600}
tr:nth-child(2n){background:var(--table-stripe)}
a{color:var(--primary);text-decoration:none;word-break:break-word}
a:hover{text-decoration:underline;text-underline-offset:2px}
img{max-width:100%;height:auto}
hr{border:0;height:1px;background:var(--border);margin:24px 0}
kbd{background:var(--code-bg);border:1px solid var(--border);border-radius:var(--radius-sm);box-shadow:inset 0 -1px 0 var(--border);padding:.2em .4em;font-size:.85em;font-family:ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,monospace}`;
var CSS = `*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--primary:#2563eb;--primary-dark:#1d4ed8;--primary-contrast:#fff;--primary-soft:#eff6ff;--text:#1e293b;--text-light:#475569;--text-muted:#64748b;--placeholder:#64748b;--bg:#fff;--bg-alt:#f8fafc;--border:#e2e8f0;--danger:#dc2626;--danger-bg:#dc2626;--danger-bg-hover:#b91c1c;--success-bg:#15803d;--code-bg:#eef2f7;--code-block-bg:#f1f5f9;--table-head:#eef2f7;--table-stripe:#f1f5f9;--focus-ring:rgba(37,99,235,.35);--selection:rgba(37,99,235,.18);--radius-sm:6px;--radius-md:10px;--radius-lg:16px;--transition:.2s ease;--control-h:38px;--control-h-sm:30px;--control-h-lg:46px;--card-max:1200px}
[data-theme="dark"]{--primary:#60a5fa;--primary-dark:#3b82f6;--primary-contrast:#0b1220;--primary-soft:rgba(96,165,250,.14);--text:#e2e8f0;--text-light:#cbd5e1;--text-muted:#94a3b8;--placeholder:#94a3b8;--bg:#0f172a;--bg-alt:#1e293b;--border:#334155;--danger:#f87171;--danger-bg:#dc2626;--danger-bg-hover:#b91c1c;--success-bg:#15803d;--code-bg:#0b1220;--code-block-bg:#0b1220;--table-head:#172033;--table-stripe:#172033;--focus-ring:rgba(96,165,250,.45);--selection:rgba(96,165,250,.3);color-scheme:dark}
html{font-size:16px;scroll-behavior:smooth;color-scheme:light}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background:linear-gradient(135deg,var(--bg),var(--bg-alt));color:var(--text);min-height:100vh;visibility:hidden;position:relative;display:flex;flex-direction:column;align-items:center;overflow-x:hidden}
::selection{background:var(--selection);color:var(--text)}
input,textarea{caret-color:var(--primary)}
input::placeholder,textarea::placeholder{color:var(--placeholder)}
body::before{content:'';position:fixed;top:-30%;right:-15%;width:600px;height:600px;background:radial-gradient(circle,rgba(37,99,235,.06),transparent 70%);border-radius:50%;pointer-events:none;z-index:0}
body::after{content:'';position:fixed;bottom:-20%;left:-10%;width:500px;height:500px;background:radial-gradient(circle,rgba(6,182,212,.05),transparent 70%);border-radius:50%;pointer-events:none;z-index:0}
[data-theme="dark"] body::before{background:radial-gradient(circle,rgba(96,165,250,.08),transparent 70%)}
[data-theme="dark"] body::after{background:radial-gradient(circle,rgba(34,211,238,.06),transparent 70%)}
.main-card{width:94%;max-width:var(--card-max);margin:2.5vh auto;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-lg);box-shadow:0 8px 40px rgba(0,0,0,.08);display:flex;flex-direction:column;position:relative;z-index:1}
.doc-card{max-width:1040px}
.app-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 24px 0}
.brand-group{display:flex;align-items:center;gap:14px;min-width:0;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;min-width:0;color:var(--text);font-size:.9375rem;font-weight:600;white-space:nowrap}
.brand-mark{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:var(--primary-soft);color:var(--primary);flex-shrink:0}
.brand-mark svg{width:15px;height:15px}
.theme-toggle{position:relative;display:inline-flex;flex-shrink:0}
.theme-toggle input{position:absolute;width:1px;height:1px;margin:0;opacity:0;pointer-events:none}
.theme-toggle label{display:flex;align-items:center;justify-content:center;width:var(--control-h);height:var(--control-h);background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius-md);cursor:pointer;color:var(--text-light);transition:background var(--transition),border-color var(--transition),color var(--transition)}
.theme-toggle label:hover{border-color:var(--primary);color:var(--primary)}
.theme-toggle .icon-sun,.theme-toggle .icon-moon{width:18px;height:18px}
.theme-toggle .icon-moon{display:none}
.theme-toggle input:checked+label .icon-sun{display:none}
.theme-toggle input:checked+label .icon-moon{display:block}
.card-content{flex:1;display:flex;flex-direction:column;padding:20px 24px 24px}
.tagline{margin:0;font-size:.8125rem;font-weight:500;line-height:1.4;color:var(--text-muted);white-space:nowrap}
.form-section{display:flex;flex-direction:column;gap:16px}
.editor-container{position:relative;height:300px;display:flex;flex-direction:column;flex-shrink:0}
.editor-area{flex:1;min-height:0;padding:16px 16px 8px;background:var(--bg-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius-lg) var(--radius-lg) 0 0;font-size:.9375rem;line-height:1.65;transition:border-color var(--transition),box-shadow var(--transition);overflow-y:auto;outline:none;word-wrap:break-word;white-space:pre-wrap;resize:none}
.editor-area:focus{border-color:var(--primary);box-shadow:0 0 0 3px var(--focus-ring)}
.editor-area::placeholder{color:var(--placeholder)}
.editor-area.preview-mode{background:var(--bg-alt);color:var(--text);padding:16px!important;white-space:normal;line-height:1.75}
.editor-footer{height:44px;display:flex;justify-content:space-between;align-items:center;padding:0 16px;background:var(--bg-alt);border:1px solid var(--border);border-top:none;border-radius:0 0 var(--radius-lg) var(--radius-lg)}
.char-count{font-size:.8125rem;color:var(--text-muted)}
.options-row{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.opt-group{display:flex;align-items:center;gap:12px}
.opt-group label{display:flex;align-items:center;gap:6px;font-size:.875rem;color:var(--text-light);white-space:nowrap}
.opt-group label svg{color:var(--text-muted)}
.opt-group input,.pwd-input-wrap input,.pwd-input-group input{flex:1;min-width:0;height:var(--control-h);padding:0 14px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:var(--radius-md);font-size:.9375rem;transition:border-color var(--transition),box-shadow var(--transition);box-shadow:0 1px 2px rgba(15,23,42,.03)}
.opt-group input:focus,.pwd-input-wrap input:focus,.pwd-input-group input:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px var(--focus-ring)}
.pwd-row{display:flex;align-items:center;gap:12px}
.pwd-row>label{display:flex;align-items:center;gap:6px;font-size:.875rem;color:var(--text-light);white-space:nowrap}
.pwd-row>label svg,.pwd-input-group svg{color:var(--text-muted)}
.pwd-input-wrap{flex:1;min-width:0;display:flex;align-items:center;gap:8px}
.pwd-actions{display:flex;gap:4px;flex-shrink:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:var(--control-h);padding:0 16px;font-size:.875rem;font-weight:600;line-height:1;border:none;border-radius:var(--radius-md);cursor:pointer;transition:background var(--transition),color var(--transition),border-color var(--transition),box-shadow var(--transition)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-primary{background:var(--primary);color:var(--primary-contrast);box-shadow:0 4px 12px rgba(37,99,235,.25)}
.btn-primary:hover:not(:disabled){background:var(--primary-dark);box-shadow:0 8px 22px rgba(37,99,235,.3)}
[data-theme="dark"] .btn-primary{box-shadow:0 4px 12px rgba(96,165,250,.18)}
[data-theme="dark"] .btn-primary:hover:not(:disabled){box-shadow:0 8px 22px rgba(96,165,250,.24)}
.btn-secondary{background:var(--bg-alt);color:var(--text);border:1px solid var(--border)}
.btn-secondary:hover:not(:disabled){border-color:var(--primary);color:var(--primary)}
.btn-danger{background:var(--danger-bg);color:#fff;box-shadow:0 4px 12px rgba(220,38,38,.22)}
.btn-danger:hover:not(:disabled){background:var(--danger-bg-hover);box-shadow:0 8px 22px rgba(220,38,38,.28)}
.btn-ghost{background:transparent;color:var(--text-light);height:auto;padding:8px 12px;font-weight:500}
.btn-ghost:hover{background:var(--bg-alt);color:var(--text)}
.btn-sm{height:var(--control-h-sm);padding:6px 10px;font-size:.75rem}
.btn-lg{height:var(--control-h-lg);padding:0 24px;font-size:1rem;border-radius:12px}
.btn-block{width:100%}
.pwd-actions .btn,.pwd-input-group .btn{width:var(--control-h);height:var(--control-h);padding:0;flex-shrink:0}
.link-container{display:none;align-items:center;gap:12px;padding:16px 20px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius-md)}
.link-container svg{color:var(--primary);flex-shrink:0}
.link-label{font-size:.875rem;color:var(--text-light);white-space:nowrap;font-weight:500}
.link-text{flex:1;min-width:0;background:none;border:0;padding:0;font:inherit;font-size:.875rem;color:var(--primary);word-break:break-all;text-align:left;cursor:pointer;transition:opacity var(--transition)}
.link-text:hover{opacity:.8}
.notification{position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(100px);display:flex;align-items:center;gap:10px;padding:14px 22px;max-width:min(92vw,440px);background:var(--success-bg);color:#fff;border-radius:var(--radius-md);font-size:.9375rem;font-weight:500;line-height:1.45;box-shadow:0 10px 30px rgba(21,128,61,.28);opacity:0;pointer-events:none;transition:transform var(--transition),opacity var(--transition);z-index:1000}
.notification.show{transform:translateX(-50%) translateY(0);opacity:1}
.notification.error{background:var(--danger-bg);box-shadow:0 10px 30px rgba(220,38,38,.25)}
.notification .notif-icon{display:flex;flex-shrink:0}
.notification .notif-err{display:none}
.notification.error .notif-ok{display:none}
.notification.error .notif-err{display:flex}
.notification svg{width:16px;height:16px}
.footer{padding:16px;text-align:center}
.footer p{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 10px;margin:0;font-size:.8125rem;color:var(--text-muted)}
.footer-meta{white-space:nowrap}
.footer a{color:var(--primary);text-decoration:none;font-weight:500}
.footer a:hover{text-decoration:underline}
.doc-header{margin-bottom:16px}
.doc-info-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 18px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius-md);flex-wrap:wrap}
.info-stats{display:flex;align-items:center;gap:12px 20px;flex-wrap:wrap}
.stat-item{display:flex;align-items:center;gap:6px;font-size:.875rem;color:var(--text-light)}
.stat-item svg{color:var(--text-muted)}
.action-btns{display:flex;gap:8px}
.pwd-bar{display:flex;align-items:center;gap:12px;margin-top:12px;padding:14px 18px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius-md)}
.pwd-input-group{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
.pwd-input-group input{height:var(--control-h);padding:0 12px;background:var(--bg)}
.markdown-body{padding:24px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius-lg);overflow-y:auto;color:var(--text);max-height:70vh;font-size:1rem;line-height:1.75;overflow-wrap:break-word}
.markdown-body>*:first-child,.editor-area.preview-mode>*:first-child{margin-top:0!important}
.markdown-body>*:last-child,.editor-area.preview-mode>*:last-child{margin-bottom:0!important}
${MD}
pre code.hljs{background:transparent;padding:0;overflow:visible}
.markdown-body pre:hover .copy-btn,.editor-area.preview-mode pre:hover .copy-btn{opacity:1}
.copy-btn{position:absolute;top:8px;right:8px;width:32px;height:32px;display:flex;align-items:center;justify-content:center;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-sm);color:var(--text-light);cursor:pointer;opacity:0;transition:opacity var(--transition),background var(--transition),color var(--transition)}
.copy-btn:hover,.copy-btn:focus-visible{opacity:1;background:var(--bg-alt);color:var(--text)}
.error-message{color:var(--danger);font-weight:500}
.decrypt-hint{color:var(--text-light);font-style:italic}
.loading-spinner{width:16px;height:16px;border:2px solid rgba(255,255,255,.3);border-top-color:currentColor;border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.confirm-overlay{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.5);z-index:900}
.confirm-overlay.show{display:flex;animation:fadeIn .2s ease}
.confirm-dialog{width:min(420px,100%);padding:24px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-lg);box-shadow:0 20px 60px rgba(0,0,0,.25);animation:dialogIn .2s ease}
.confirm-dialog h3{margin:0 0 10px;font-size:1.125rem;line-height:1.4;color:var(--text)}
.confirm-dialog p{margin:0 0 20px;font-size:.9375rem;line-height:1.6;color:var(--text-light)}
.confirm-actions{display:flex;justify-content:flex-end;gap:10px}
.confirm-actions .btn{min-width:96px}
[data-theme="dark"] .confirm-overlay{background:rgba(2,6,23,.65)}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes dialogIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}
.btn:focus-visible,.copy-btn:focus-visible,.link-text:focus-visible,.theme-toggle input:focus-visible+label{outline:3px solid var(--focus-ring);outline-offset:2px}
.footer a:focus-visible{outline:3px solid var(--focus-ring);outline-offset:3px;border-radius:2px}
::-webkit-scrollbar{width:8px;height:8px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--border);border-radius:4px}
::-webkit-scrollbar-thumb:hover{background:var(--text-muted)}
@media(hover:none){.copy-btn{opacity:.8}}
@media(max-width:768px){:root{--control-h:44px;--control-h-sm:34px;--control-h-lg:50px}.main-card{width:98%;margin:1vh auto}.app-bar{padding:12px 16px 0;gap:10px}.brand-group{gap:10px}.tagline{font-size:.75rem}.card-content{padding:16px}.brand{font-size:.875rem}.brand-mark{width:26px;height:26px}.theme-toggle label{width:var(--control-h);height:var(--control-h)}.editor-container{height:250px}.options-row{grid-template-columns:1fr}.pwd-row{flex-direction:column;align-items:stretch}.pwd-row>label{margin-bottom:4px}.doc-info-bar{flex-direction:column;align-items:stretch}.info-stats{justify-content:center}.action-btns{justify-content:center}.action-btns .btn{flex:1}.pwd-bar{flex-direction:column}.pwd-input-group{width:100%}.markdown-body{max-height:none;padding:18px}.confirm-actions{flex-direction:column-reverse}.confirm-actions .btn{width:100%}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}`;

// src/templates/scripts.js
var getCommon = /* @__PURE__ */ __name(() => `
const HMAC_KEY=${JSON.stringify(Config.HmacKey).replace(/</g, "\\u003c")};
const genHmac=async(m,k)=>{const e=new TextEncoder(),c=await crypto.subtle.importKey('raw',e.encode(k),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',c,e.encode(m)))).map(b=>b.toString(16).padStart(2,'0')).join('')};
const genReqId=async()=>{const d=Date.now().toString()+String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(d)))).map(b=>b.toString(16).padStart(2,'0')).join('')};
const togglePwd=id=>{const el=document.getElementById(id);if(!el)return;const show=el.getAttribute('type')==='password';el.setAttribute('type',show?'text':'password');const btn=el.parentElement.querySelector('button:last-child');if(btn)btn.innerHTML=show?'${S.eyeOff}':'${S.eye}'};
const sendReq=async(u,d)=>{const r=await genReqId(),b=JSON.stringify({...d,requestId:r});return fetch(u,{method:'POST',headers:{'Content-Type':'application/json','X-Signature':await genHmac(b,HMAC_KEY)},body:b})};
const debounce=(f,w)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f.apply(this,a),w)}};
const setTheme=d=>{document.documentElement.setAttribute('data-theme',d?'dark':'light');const l=document.getElementById('hl-light'),k=document.getElementById('hl-dark');if(l)l.disabled=d;if(k)k.disabled=!d};
const fmtTime=ms=>{if(ms===undefined||ms===null||isNaN(ms))return'\u4E0D\u5B58\u5728';const s=Math.max(0,Math.floor(ms/1000));const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sec=s%60;const p=[];if(d)p.push(d+'\u5929');if(d||h)p.push(h+'\u65F6');p.push(m+'\u5206');if(!d)p.push(sec+'\u79D2');return p.join(' ')};
const deriveKey=async(p,s)=>{const e=new TextEncoder();return await crypto.subtle.deriveKey({name:'PBKDF2',salt:e.encode(s),iterations:500000,hash:'SHA-256'},await crypto.subtle.importKey('raw',e.encode(p),{name:'PBKDF2'},false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
const decompress=async d=>{const s=new DecompressionStream('deflate-raw'),w=s.writable.getWriter();const done=new Response(s.readable).arrayBuffer();try{await w.write(new Uint8Array(d));w.close()}catch(e){w.abort(e)}return new TextDecoder().decode(await done)};
const escHtml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escAttr=s=>escHtml(s).replace(/"/g,'&quot;');
const safeUrl=u=>{try{const p=new URL(u,location.href);return p.protocol==='http:'||p.protocol==='https:'?u:'#'}catch(e){return '#'}};
const b64ToBytes=s=>{const d=atob(String(s).replace(/-/g,'+').replace(/_/g,'/'));const b=new Uint8Array(d.length);for(let i=0;i<d.length;i++)b[i]=d.charCodeAt(i);return b};
const cfgMarked=()=>{const r=new marked.Renderer();r.link=function({href,title,tokens}){return '<a href="'+escAttr(safeUrl(href))+'"'+(title?' title="'+escAttr(title)+'"':'')+' target="_blank" rel="noopener noreferrer">'+this.parser.parseInline(tokens)+'</a>'};r.image=({href,title,text})=>'<img src="'+escAttr(safeUrl(href))+'" alt="'+escAttr(text)+'"'+(title?' title="'+escAttr(title)+'"':'')+'>';r.html=({text})=>escHtml(text);marked.setOptions({gfm:true,breaks:true,renderer:r})};
const addCopyBtns=()=>{document.querySelectorAll('pre').forEach(p=>{if(p.querySelector('.copy-btn'))return;const code=p.querySelector('code');if(!code)return;const b=document.createElement('button');b.className='copy-btn';b.innerHTML='${S.copy}';b.addEventListener('click',()=>{if(!navigator.clipboard||!navigator.clipboard.writeText){showNotif('\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236','error');return}navigator.clipboard.writeText(code.innerText).then(()=>{b.innerHTML='${S.check}';setTimeout(()=>b.innerHTML='${S.copy}',2000)}).catch(()=>showNotif('\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236','error'))});p.appendChild(b)})};
const showNotif=(m,type)=>{const el=document.getElementById('notification'),tx=document.getElementById('notificationText');if(!el)return;tx.textContent=m||'\u94FE\u63A5\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F';el.classList.toggle('error',type==='error');el.classList.add('show');clearTimeout(showNotif.t);showNotif.t=setTimeout(()=>el.classList.remove('show'),2000)};
const renderMd=(c,id)=>{const el=document.getElementById(id);if(!el)return;if(typeof marked==='undefined'){el.textContent=c;return}cfgMarked();el.innerHTML=marked.parse(c);if(window.hljs)hljs.highlightAll();addCopyBtns()};
const themeToggle=document.getElementById('theme-toggle-checkbox');let savedTheme=null;try{savedTheme=localStorage.getItem('theme')}catch(e){}const prefersDark=savedTheme?savedTheme==='dark':window.matchMedia?.('(prefers-color-scheme: dark)').matches;if(themeToggle){themeToggle.checked=prefersDark;setTheme(prefersDark);themeToggle.addEventListener('change',e=>{setTheme(e.target.checked);try{localStorage.setItem('theme',e.target.checked?'dark':'light')}catch(err){}})};
`, "getCommon");
var getDocFuncs = /* @__PURE__ */ __name((markdown, isError, remainingTime, docId, usePasswordEncryption) => `
const isErr=${isError},usePwd=${usePasswordEncryption},encData=${JSON.stringify(markdown).replace(/</g, "\\u003c")};
let origMd='',decrypted=false;
const decrypt=async(urlkey,pwd=null)=>{const d=atob(encData),c=new Uint8Array(d.split('').map(ch=>ch.charCodeAt(0)));const k=pwd?await deriveKey(pwd,btoa(String.fromCharCode(...urlkey))):await crypto.subtle.importKey('raw',urlkey,{name:'AES-GCM'},false,['decrypt']);return await decompress(await crypto.subtle.decrypt({name:'AES-GCM',iv:c.slice(0,12)},k,c.slice(12)))};
const getUrlkey=()=>{const h=window.location.hash.substring(1);if(!h)throw new Error('\u7F3A\u5C11\u89E3\u5BC6\u5BC6\u94A5');return b64ToBytes(h)};
const handleDec=c=>{origMd=c;decrypted=true;renderMd(c,'markdown-container')};
const showErr=m=>{document.getElementById('markdown-container').innerHTML='<p class="error-message">'+m+'</p>'};
const decryptDoc=async()=>{const p=(document.getElementById('sharePassword')?.value||'').trim();if(!p){showNotif('\u8BF7\u8F93\u5165\u5BC6\u7801','error');return}try{handleDec(await decrypt(getUrlkey(),p))}catch(e){showNotif('\u89E3\u5BC6\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5BC6\u7801\u662F\u5426\u6B63\u786E','error')}};
document.getElementById('sharePassword')?.addEventListener('keypress',e=>{if(e.key==='Enter')decryptDoc()});
if(!isErr){setTimeout(()=>{if(decrypted)return;if(usePwd){document.getElementById('markdown-container').innerHTML='<p class="decrypt-hint">\u8BF7\u8F93\u5165\u5BC6\u7801\u8FDB\u884C\u89E3\u5BC6</p>'}else{(async()=>{try{handleDec(await decrypt(getUrlkey()))}catch(e){showErr(e&&e.message==='\u7F3A\u5C11\u89E3\u5BC6\u5BC6\u94A5'?e.message:'\u89E3\u5BC6\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u94FE\u63A5\u662F\u5426\u5B8C\u6574')}})()}},3000)}
async function copyDocument(){if(${isError})return;if(!origMd){showNotif('\u6587\u6863\u5C1A\u672A\u89E3\u5BC6\u5B8C\u6210','error');return}try{await navigator.clipboard.writeText(origMd);showNotif('\u6587\u6863\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F')}catch(e){showNotif('\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236','error')}}
const destroyOverlay=document.getElementById('destroyOverlay');
let destroyTrigger=null;
const openDestroyConfirm=()=>{if(${isError}||!destroyOverlay)return;destroyTrigger=document.activeElement;destroyOverlay.classList.add('show');const b=document.getElementById('destroyConfirmBtn');if(b)b.focus()};
const closeDestroyConfirm=()=>{if(!destroyOverlay)return;destroyOverlay.classList.remove('show');if(destroyTrigger&&destroyTrigger.focus)destroyTrigger.focus()};
destroyOverlay?.addEventListener('click',e=>{if(e.target===destroyOverlay)closeDestroyConfirm()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDestroyConfirm()});
async function confirmDestruction(){if(${isError})return;const btn=document.getElementById('destroyConfirmBtn');if(btn){btn.disabled=true;btn.textContent='\u9500\u6BC1\u4E2D...'}try{const d=await(await sendReq(${JSON.stringify("/" + Config.DeletePath + "/" + docId).replace(/</g, "\\u003c")},{})).json();if(d.success){location.reload();return}showNotif('\u9500\u6BC1\u6587\u6863\u65F6\u51FA\u9519','error')}catch(e){showNotif('\u9500\u6BC1\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5','error')}if(btn){btn.disabled=false;btn.textContent='\u786E\u8BA4\u9500\u6BC1'}}
const remTime=${remainingTime};const remTimeEl=document.getElementById('remaining-time');if(remTimeEl&&remTime>0){const deadline=Date.now()+remTime;remTimeEl.textContent='\u5269\u4F59\u65F6\u95F4: '+fmtTime(remTime);const timer=setInterval(()=>{const left=deadline-Date.now();if(left<=0){clearInterval(timer);remTimeEl.textContent='\u5269\u4F59\u65F6\u95F4: 0\u5206 0\u79D2';location.reload();return}remTimeEl.textContent='\u5269\u4F59\u65F6\u95F4: '+fmtTime(left)},1000)};
`, "getDocFuncs");
var getHomeFuncs = /* @__PURE__ */ __name(() => `
const copyLink=debounce(()=>{const t=document.getElementById('link').textContent;if(!navigator.clipboard||!navigator.clipboard.writeText){showNotif('\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236','error');return}navigator.clipboard.writeText(t).then(()=>showNotif()).catch(()=>showNotif('\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236','error'))},300);
const bufToB64=buf=>{const b=buf instanceof Uint8Array?buf:new Uint8Array(buf);let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)};
const bufToB64Url=buf=>bufToB64(buf).split('+').join('-').split('/').join('_').replace(/=+$/,'');
const compress=async t=>{const s=new CompressionStream('deflate-raw'),w=s.writable.getWriter();const done=new Response(s.readable).arrayBuffer();try{await w.write(new TextEncoder().encode(t));w.close()}catch(e){w.abort(e)}return await done};
const encrypt=async(plaintext,urlkey,pwd=null,salt=null)=>{const nonce=crypto.getRandomValues(new Uint8Array(12)),compressed=await compress(plaintext);const k=pwd&&salt?await deriveKey(pwd,salt):await crypto.subtle.importKey('raw',urlkey,{name:'AES-GCM'},false,['encrypt']);const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},k,compressed);const combined=new Uint8Array(nonce.length+enc.byteLength);combined.set(nonce,0);combined.set(new Uint8Array(enc),nonce.length);return bufToB64(combined)};
let isPreview=false;
const updateCount=()=>{const t=document.getElementById('editorArea'),el=document.getElementById('charCount');if(t&&el)el.textContent=t.value?t.value.length:0};
const togglePreview=()=>{const ea=document.getElementById('editorArea'),pt=document.getElementById('previewToggle');if(!ea||!pt)return;if(!isPreview&&typeof marked==='undefined'){showNotif('Markdown \u7EC4\u4EF6\u672A\u52A0\u8F7D','error');return}isPreview=!isPreview;if(isPreview){cfgMarked();const preview=document.createElement('div');preview.className='editor-area preview-mode';preview.innerHTML=marked.parse(ea.value);if(window.hljs)hljs.highlightAll();addCopyBtns();ea.style.display='none';ea.parentNode.insertBefore(preview,ea);pt.innerHTML='${S.edit}\u7F16\u8F91'}else{const preview=document.querySelector('.editor-area.preview-mode');if(preview)preview.remove();ea.style.display='';pt.innerHTML='${S.eye}\u9884\u89C8'}};
const createDoc=debounce(async()=>{const md=document.getElementById('editorArea').value,views=document.getElementById('views').value,exp=document.getElementById('expiration').value,pwd=document.getElementById('password').value.trim(),btn=document.querySelector('button[onclick="createDoc()"]');if(!md||md.trim()===""){showNotif('\u8BF7\u8F93\u5165\u6587\u6863\u5185\u5BB9','error');return}btn.disabled=true;btn.innerHTML='<span class="loading-spinner"></span>\u751F\u6210\u4E2D...';try{const urlkey=crypto.getRandomValues(new Uint8Array(32)),enc=pwd?await encrypt(md,urlkey,pwd,bufToB64(urlkey)):await encrypt(md,urlkey);const res=await sendReq('/submit',{views,expiration:exp,usePasswordEncryption:!!pwd,markdown:enc}),d=await res.json().catch(()=>({error:'\u8BF7\u6C42\u5931\u8D25('+res.status+')'}));if(d.error){showNotif(d.error,'error')}else{document.getElementById('link').textContent=d.link+'#'+bufToB64Url(urlkey);document.getElementById('linkContainer').style.display='flex';copyLink()}}catch(err){showNotif('\u52A0\u5BC6\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5','error')}finally{btn.disabled=false;btn.innerHTML='${S.link}\u751F\u6210\u7AEF\u5230\u7AEF\u52A0\u5BC6\u94FE\u63A5'}},300);
const genPwd=(id,len=20)=>{const c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+',r=crypto.getRandomValues(new Uint8Array(len));const el=document.getElementById(id);if(el)el.value=Array.from(r).map(b=>c.charAt(b%c.length)).join('')};
document.getElementById('editorArea')?.addEventListener('input',updateCount);
updateCount();
`, "getHomeFuncs");

// src/templates/html.js
var getDocContent = /* @__PURE__ */ __name((markdown, remainingViews, remainingTime, isError, usePasswordEncryption) => `
<div class="doc-header">
  <div class="doc-info-bar">
    <div class="info-stats">
      <div class="stat-item">${S.eye}<span>\u5269\u4F59\u67E5\u770B: ${remainingViews === -1 ? "\u65E0\u9650" : remainingViews === null ? "\u4E0D\u5B58\u5728" : remainingViews}</span></div>
      <div class="stat-item">${S.clock}<span id="remaining-time">\u5269\u4F59\u65F6\u95F4: ${formatRemainingTime(remainingTime)}</span></div>
    </div>
    <div class="action-btns">
      <button ${isError ? "disabled" : ""} onclick="copyDocument()" class="btn btn-primary">${S.copy}\u590D\u5236\u6587\u6863</button>
      <button ${isError ? "disabled" : ""} onclick="openDestroyConfirm()" class="btn btn-danger">${S.trash}\u9500\u6BC1\u6587\u6863</button>
    </div>
  </div>
  ${usePasswordEncryption ? `<div class="pwd-bar"><div class="pwd-input-group">${S.lock}<input type="password" id="sharePassword" placeholder="\u8F93\u5165\u5BC6\u7801\u89E3\u5BC6\u6587\u6863"><button type="button" onclick="togglePwd('sharePassword')" class="btn btn-ghost btn-sm">${S.eye}</button></div><button ${isError ? "disabled" : ""} onclick="decryptDoc()" class="btn btn-primary">${S.lockOpen}\u89E3\u5BC6</button></div>` : ""}
</div>
<article class="markdown-body" id="markdown-container">${isError ? `${markdown}` : `<p class="decrypt-hint">${usePasswordEncryption ? "\u8BF7\u8F93\u5165\u5BC6\u7801\u8FDB\u884C\u89E3\u5BC6" : "\u6B63\u5728\u7AEF\u5230\u7AEF\u89E3\u5BC6\u6587\u6863..."}</p>`}</article>
<div class="notification" id="notification" role="status" aria-live="polite"><span class="notif-icon notif-ok">${S.check}</span><span class="notif-icon notif-err">${S.alert}</span><span id="notificationText">\u64CD\u4F5C\u5B8C\u6210</span></div>
`, "getDocContent");
var getDestroyOverlay = /* @__PURE__ */ __name((isError) => isError ? "" : `
<div class="confirm-overlay" id="destroyOverlay" role="dialog" aria-modal="true" aria-labelledby="destroyTitle">
  <div class="confirm-dialog">
    <h3 id="destroyTitle">\u9500\u6BC1\u6587\u6863</h3>
    <p>\u9500\u6BC1\u540E\u7ACB\u5373\u5931\u6548\u4E14\u65E0\u6CD5\u6062\u590D\uFF0C\u786E\u5B9A\u8981\u9500\u6BC1\u8FD9\u4EFD\u6587\u6863\u5417\uFF1F</p>
    <div class="confirm-actions">
      <button type="button" class="btn btn-secondary" onclick="closeDestroyConfirm()">\u53D6\u6D88</button>
      <button type="button" class="btn btn-danger" id="destroyConfirmBtn" onclick="confirmDestruction()">\u786E\u8BA4\u9500\u6BC1</button>
    </div>
  </div>
</div>
`, "getDestroyOverlay");
var getHomeContent = /* @__PURE__ */ __name(() => `
<div class="form-section">
  <div class="editor-container">
    <textarea id="editorArea" class="editor-area" name="secretContent" autocomplete="on" maxlength="100000" placeholder="\u8BF7\u8F93\u5165\u4F60\u7684\u79D8\u5BC6\uFF0C\u652F\u6301 Markdown \u683C\u5F0F..."></textarea>
    <div class="editor-footer">
      <span class="char-count"><span id="charCount">0</span> / 100000</span>
      <button type="button" id="previewToggle" onclick="togglePreview()" class="btn btn-ghost btn-sm">${S.eye}\u9884\u89C8</button>
    </div>
  </div>
  <div class="options-row">
    <div class="opt-group"><label for="views">${S.eye}\u67E5\u770B\u6B21\u6570</label><input type="number" id="views" value="1" min="1" max="10000" step="1" oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
    <div class="opt-group"><label for="expiration">${S.clock}\u6709\u6548\u671F(\u5206\u949F)</label><input type="number" id="expiration" value="1440" min="1" step="1" oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
  </div>
  <div class="pwd-row">
    <label for="password">${S.lock}\u5BC6\u7801</label>
    <div class="pwd-input-wrap">
      <input type="password" id="password" placeholder="\u53EF\u9009\uFF0C\u8BBE\u7F6E\u5BC6\u7801\u52A0\u5BC6">
      <div class="pwd-actions">
        <button type="button" onclick="genPwd('password')" class="btn btn-ghost btn-sm" title="\u968F\u673A\u5BC6\u7801">${S.shuffle}</button>
        <button type="button" onclick="togglePwd('password')" class="btn btn-ghost btn-sm" id="togglePasswordBtn" title="\u663E\u793A/\u9690\u85CF">${S.eye}</button>
      </div>
    </div>
  </div>
  <button onclick="createDoc()" class="btn btn-primary btn-lg btn-block">${S.link}\u751F\u6210\u7AEF\u5230\u7AEF\u52A0\u5BC6\u94FE\u63A5</button>
  <div id="linkContainer" class="link-container">${S.link}<span class="link-label">\u5206\u4EAB\u94FE\u63A5:</span><button type="button" id="link" onclick="copyLink()" class="link-text" title="\u70B9\u51FB\u590D\u5236\u94FE\u63A5"></button></div>
</div>
<div class="notification" id="notification" role="status" aria-live="polite"><span class="notif-icon notif-ok">${S.check}</span><span class="notif-icon notif-err">${S.alert}</span><span id="notificationText">\u94FE\u63A5\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F</span></div>
`, "getHomeContent");
function renderHTML(markdown = "", isDocPage = false, remainingViews = 0, isError = false, remainingTime = 0, docId = "", usePasswordEncryption = false) {
  const content = isDocPage ? getDocContent(markdown, remainingViews, remainingTime, isError, usePasswordEncryption) : getHomeContent();
  const funcs = isDocPage ? getDocFuncs(markdown, isError, remainingTime, docId, usePasswordEncryption) : getHomeFuncs();
  return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>\u79D8\u5BC6\u6587\u6863 - \u7AEF\u5230\u7AEF\u52A0\u5BC6\u9605\u540E\u5373\u711A</title>
  <meta name="description" content="\u79D8\u5BC6\u6587\u6863 - \u7AEF\u5230\u7AEF\u52A0\u5BC6\u7684\u9605\u540E\u5373\u711A\u6587\u6863\u3002">
  <meta name="keywords" content="\u9605\u540E\u5373\u711A,\u6587\u672C\u52A0\u5BC6,\u5B89\u5168,\u52A0\u5BC6,\u7AEF\u5230\u7AEF,\u5BC6\u6587">
  <link rel="icon" type="image/png" href="data:image/x-icon;base64,AAABAAEAEBAAAAEAIABoBAAAFgAAACgAAAAQAAAAIAAAAAEAIAAAAAAAQAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPa3/ED6m/1NAnP9VQZH/VUOG/1VEff9ITnr1AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADy0/5s+q///P6D//0GV//9Civ//RID//5KCsIL0kE9V/pNHVf6UR1X+lEdV/pNHRv2SRgEAAAAAAAAAAAAAAAA7u/+pPbL//zCR5v8aZ7//PYz3/0OG//+7hoX//ZJI//6USP/+lEj//pRI//6USP/+k0dFAAAAAAAAAAAAAAAAOsL/qTy5//8ZcsD/AEaU/y+C4v9Cjf//uoiG//2TSP/+lEj//pRI//6USP/+lEj//pRHVQAAAAAAAAAAAAAAADnJ/6k7wP//Oa/4/y6R4v8/n/7/QZT//7mNh//8mUv//ppL//6aSv/+mUr//phK//6YSVUAAAAAAAAAAAAAAAA4zf5zOsf//Du8//89sf//Pqb//0qc9f/am23//aFO//6hTv/+oE7//qBN//6fTf/+nk1VAAAAAAAAAAAAAAAAAAAAAFfB4lmKsrT/8JVT/1ep5v/7pVL//alS//6oUf/+qFH//qdR//6mUf/+plD//qVQVQAAAAAAAAAAAAAAAAAAAADHsYBUb7/P/1S55/+jsqT//bBV//6wVf/9r1X//a1U//2sVP/9rFT//axT//2rU1UAAAAAAAAAAAAAAAAAAAAA+bhdU/65Wf/+uFn//rhZ//63Wf/+tlj/+7FX//mrVv/4p1b/96dV//mpVv/6q1VWAAAAAAAAAAAAAAAAAAAAAP7AXVP/wF3//8Bc//+/XP//vlz//btb//mwWf/1p1j/86FX//KfVv/zoFb/9qteVgAAAAAAAAAAAAAAAAAAAAD/x2BT/8dg///GYP//xl///8Vf//y+Xv/4uWn//tyt//7hsf/95K3/++WmxffIhQ0AAAAAAAAAAAAAAAAAAAAA/85jU//OY///zWP//81j///MYv/8xGH/+cR5//3jrv/85qr/++mmxfvopw0AAAAAAAAAAAAAAAAAAAAAAAAAAP/VZlP/1Wb//9Rm///UZv//02b//c1k//nLef/76af/+uyjxfrqow0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/22lR/9xq///baf//2mn//9pp//7XaP/51Xn/+e6gxfntoQ0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP8AAIADAACAAwAAgAMAAIADAACAAwAAwAMAAMADAADAAwAAwAMAAMADAADABwAAwA8AAMAfAADAPwAA//8AAA==">
  <link id="hl-light" rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github.min.css">
  <link id="hl-dark" rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github-dark.min.css" disabled>
  <script src="https://fastly.jsdelivr.net/npm/marked@15.0.12/marked.min.js"><\/script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js"><\/script>
  <style>${CSS}</style>
</head>
<body>
  <div class="main-card${isDocPage ? " doc-card" : ""}">
    <div class="app-bar">
      <div class="brand-group">
        <div class="brand"><span class="brand-mark">${S.lock}</span><span>\u79D8\u5BC6\u6587\u6863</span></div>
        ${isDocPage ? "" : '<p class="tagline">\u8BA9\u4F60\u7684\u79D8\u5BC6\u5728\u4E91\u7AEF\u98DE\u4E00\u4F1A\u513F</p>'}
      </div>
      <div class="theme-toggle">
        <input type="checkbox" id="theme-toggle-checkbox" aria-label="\u591C\u95F4\u6A21\u5F0F">
        <label for="theme-toggle-checkbox" title="\u5207\u6362\u65E5\u95F4/\u591C\u95F4\u6A21\u5F0F">${S.sun}${S.moon}</label>
      </div>
    </div>
    <div class="card-content">
      ${content}
    </div>
  </div>
  ${isDocPage ? getDestroyOverlay(isError) : ""}
  <footer class="footer"><p><span>\u79D8\u5BC6\u6587\u6863 - \u6781\u7B80\u3001<a href="https://github.com/fzxx/Cloudflare-Worker-Secret-doc" target="_blank" rel="noopener noreferrer">\u5F00\u6E90</a>\u7AEF\u5230\u7AEF\u52A0\u5BC6\u7684\u9605\u540E\u5373\u711A\u6587\u6863</span><span class="footer-meta">\xA9 \u98CE\u4E4B\u6687\u60F3 | v1.6</span></p></footer>
  <script>${getCommon()}${funcs}document.body.style.visibility='visible';<\/script>
</body>
</html>`;
}
__name(renderHTML, "renderHTML");

// src/handlers/document.js
var createErrorResponse = /* @__PURE__ */ __name((errorMessage) => createErrorPage(errorMessage, renderHTML), "createErrorResponse");
async function createDocument(payload, origin, env) {
  const { markdown, views, expiration, usePasswordEncryption } = payload;
  const errorMessage = validateInput(markdown, views, expiration);
  if (errorMessage) {
    return createJSONResponse({ error: errorMessage }, 400);
  }
  const viewsInt = processViews(views, Config.Max_times);
  const expirationMs = processExpiration(expiration, Config.Max_countdown);
  if (!Number.isFinite(viewsInt) || !Number.isFinite(expirationMs) || expirationMs <= 0) {
    return createJSONResponse({ error: "\u65E0\u6548\u7684\u53C2\u6570\u503C" }, 400);
  }
  const docId = await generateDocId(Config.Shareid_control);
  await env.Worker_Secret_doc.put(docId, JSON.stringify({
    markdown,
    views: viewsInt,
    expiration: expirationMs,
    usePasswordEncryption: Boolean(usePasswordEncryption)
  }), { expiration: Math.ceil(expirationMs / 1e3) + 60 });
  const link = `${origin}/${Config.SharePath}/${generateDocIdWithCrc(docId)}`;
  return createJSONResponse({ link });
}
__name(createDocument, "createDocument");
var isDocumentExpired = /* @__PURE__ */ __name((data) => {
  if (!data || typeof data.expiration !== "number" || typeof data.views !== "number") {
    return { expired: true, reason: "INVALID_DATA" };
  }
  if (typeof data.markdown !== "string" || data.markdown === "") {
    return { expired: true, reason: "INVALID_DATA" };
  }
  if (data.expiration <= 0 || !Number.isFinite(data.expiration)) {
    return { expired: true, reason: "INVALID_DATA" };
  }
  if (Date.now() > data.expiration) {
    return { expired: true, reason: "NOT_FOUND" };
  }
  return { expired: false };
}, "isDocumentExpired");
var decrementViews = /* @__PURE__ */ __name(async (data, docId, env) => {
  if (data.views === -1) return;
  data.views -= 1;
  if (data.views <= 0) {
    await env.Worker_Secret_doc.delete(docId);
    return;
  }
  await env.Worker_Secret_doc.put(docId, JSON.stringify(data), {
    expiration: Math.ceil(data.expiration / 1e3) + 60
  });
}, "decrementViews");
async function getDocument(docIdWithCrc, env) {
  const docId = validateAndExtractDocId(docIdWithCrc);
  if (!docId) return createRedirectResponse();
  const value = await env.Worker_Secret_doc.get(docId);
  if (!value) {
    return createErrorResponse(ERROR_MESSAGES.NOT_FOUND);
  }
  let data;
  try {
    data = JSON.parse(value);
  } catch {
    await env.Worker_Secret_doc.delete(docId);
    return createErrorResponse(ERROR_MESSAGES.INVALID_DATA);
  }
  const { expired, reason } = isDocumentExpired(data);
  if (expired) {
    await env.Worker_Secret_doc.delete(docId);
    return createErrorResponse(ERROR_MESSAGES[reason]);
  }
  await decrementViews(data, docId, env);
  const remainingTime = Math.max(0, data.expiration - Date.now());
  return createHTMLResponse(
    renderHTML(data.markdown, true, data.views, false, remainingTime, docIdWithCrc, data.usePasswordEncryption || false)
  );
}
__name(getDocument, "getDocument");
async function deleteDocument(docIdWithCrc, env) {
  const docId = validateAndExtractDocId(docIdWithCrc);
  if (!docId) return createJSONResponse({ success: false, error: "Invalid document ID" }, 400);
  await env.Worker_Secret_doc.delete(docId);
  return createJSONResponse({ success: true });
}
__name(deleteDocument, "deleteDocument");

// src/handlers/page.js
var homePageCache = null;
var homePageCacheTime = 0;
function getHomePage() {
  const now = Date.now();
  if (homePageCache && now - homePageCacheTime < Config.HomePageCacheDuration) {
    return createHTMLResponse(homePageCache, 200, Config.BrowserCacheDuration);
  }
  homePageCache = renderHTML();
  homePageCacheTime = now;
  return createHTMLResponse(homePageCache, 200, Config.BrowserCacheDuration);
}
__name(getHomePage, "getHomePage");

// src/index.js
var extractPathSegment = /* @__PURE__ */ __name((pathname, prefix) => {
  if (!pathname.startsWith(prefix)) return null;
  return pathname.slice(prefix.length);
}, "extractPathSegment");
async function handleRequest(request, env) {
  try {
    const url = new URL(request.url);
    const { pathname } = url;
    if (request.method === "POST") {
      const declaredLength = Number(request.headers.get("content-length"));
      if (Number.isFinite(declaredLength) && declaredLength > Config.MaxBodySize) {
        return createJSONResponse({ error: "\u6587\u6863\u5185\u5BB9\u8FC7\u5927\uFF0C\u8BF7\u63A7\u5236\u5728 100000 \u5B57\u7B26\u4EE5\u5185" }, 413);
      }
      const body = await request.text();
      if (body.length > Config.MaxBodySize) {
        return createJSONResponse({ error: "\u6587\u6863\u5185\u5BB9\u8FC7\u5927\uFF0C\u8BF7\u63A7\u5236\u5728 100000 \u5B57\u7B26\u4EE5\u5185" }, 413);
      }
      const payload = await verifyRequestSignature(body, request.headers.get("X-Signature"));
      if (!payload) {
        return createForbiddenResponse();
      }
      if (pathname === "/submit") return await createDocument(payload, url.origin, env);
      const deleteDocId = extractPathSegment(pathname, `/${Config.DeletePath}/`);
      if (deleteDocId) {
        return await deleteDocument(deleteDocId, env);
      }
      return createForbiddenResponse();
    }
    if (request.method === "GET") {
      if (pathname === "/") {
        return getHomePage();
      }
      const shareDocId = extractPathSegment(pathname, `/${Config.SharePath}/`);
      if (shareDocId) {
        return await getDocument(shareDocId, env);
      }
    }
    return createRedirectResponse();
  } catch (error) {
    console.error("Request handling error:", error);
    return createRedirectResponse();
  }
}
__name(handleRequest, "handleRequest");
var index_default = {
  async fetch(request, env, ctx) {
    return await handleRequest(request, env);
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
