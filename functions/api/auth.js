// Decap CMS 後台登入第一步：導向 GitHub 授權頁。
// - scope 用 public_repo：官網 repo 是公開的，這樣就夠用；萬一權杖外洩，也碰不到私人 repo。
// - state：隨機值存在 HttpOnly cookie，callback 時比對，防止別人偽造登入請求（OAuth CSRF）。
export async function onRequest(context) {
  const clientId = context.env.GITHUB_CLIENT_ID;
  const url = new URL(context.request.url);
  const redirectUri = new URL('/api/callback', url.origin).href;

  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const state = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('scope', 'public_repo');
  authorize.searchParams.set('redirect_uri', redirectUri);
  authorize.searchParams.set('state', state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorize.href,
      'Set-Cookie': `lf_oauth_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      'Cache-Control': 'no-store',
    },
  });
}
