// Decap CMS 後台登入第二步：用 GitHub 回傳的 code 換權杖，再交給後台頁面。
// 安全重點：
// 1. 比對 state cookie，確認這次登入是從我們自己的 /api/auth 發起的。
// 2. 權杖只傳給 ALLOWED_ORIGIN（官網本身）。以前是傳給「任何開啟這個視窗的網頁」，
//    惡意網站可以偷偷開登入視窗把權杖拿走。
const ALLOWED_ORIGIN = 'https://www.lumifarm.org';

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
};

function fail(message, status) {
  return new Response(message, {
    status,
    headers: {
      'content-type': 'text/plain;charset=UTF-8',
      // 失敗時也清掉 state，避免被重複使用
      'Set-Cookie': 'lf_oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
      ...SECURITY_HEADERS,
    },
  });
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = readCookie(context.request, 'lf_oauth_state');

  if (!code || !state || !expectedState || state !== expectedState) {
    return fail('登入驗證失敗，請回到後台重新登入。', 400);
  }

  let token;
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'Cloudflare-Pages',
      },
      body: JSON.stringify({
        client_id: context.env.GITHUB_CLIENT_ID,
        client_secret: context.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const data = await response.json();
    token = data.access_token;
  } catch (error) {
    return fail('系統連線錯誤。', 500);
  }

  if (!token) {
    return fail('無法取得 GitHub 授權碼，請重新登入。', 400);
  }

  // JSON.stringify 兩次：第一次組出 Decap 要的訊息內容，第二次變成可安全嵌入 <script> 的字串字面值
  const message = 'authorization:github:success:' + JSON.stringify({ token, provider: 'github' });
  const payload = JSON.stringify(message).replace(/</g, '\\u003c');
  const origin = JSON.stringify(ALLOWED_ORIGIN);

  const script = `
  <script>
    (function () {
      var ORIGIN = ${origin};
      if (!window.opener) { document.body.textContent = '請從後台頁面重新登入。'; return; }
      function receiveMessage(e) {
        // 只回應官網本身的後台頁面
        if (e.origin !== ORIGIN || e.source !== window.opener || e.data !== 'authorizing:github') return;
        window.removeEventListener('message', receiveMessage);
        window.opener.postMessage(${payload}, ORIGIN);
        setTimeout(function () { window.close(); }, 100);
      }
      window.addEventListener('message', receiveMessage, false);
      // 通知後台頁面「登入視窗回來了」；目標限定官網，其他網站收不到
      window.opener.postMessage('authorizing:github', ORIGIN);
    })();
  </script>`;

  return new Response(`<!DOCTYPE html><html><body>${script}</body></html>`, {
    headers: {
      'content-type': 'text/html;charset=UTF-8',
      'Set-Cookie': 'lf_oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
      ...SECURITY_HEADERS,
    },
  });
}
