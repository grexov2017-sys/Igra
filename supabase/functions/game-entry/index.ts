const PROJECT_URL = "https://imlhbhmnmitryhonbqhl.supabase.co";
const BUCKET = "game-assets";
const ENTRY = "Hello%20World.html";
const ASSET_ROOT = `${PROJECT_URL}/storage/v1/object/public/${BUCKET}/site/`;
const ENTRY_URL = ASSET_ROOT + ENTRY;

Deno.serve(async (request: Request) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { "Allow": "GET, HEAD" } });
  }
  try {
    const upstream = await fetch(ENTRY_URL, { headers: { "Cache-Control": "no-cache" } });
    if (!upstream.ok) {
      return new Response("Игра ещё не опубликована на сервере. Загрузите сборку в Storage bucket game-assets.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    let html = await upstream.text();
    if (!/<head(?:\\s[^>]*)?>/i.test(html)) {
      return new Response("Некорректная сборка: отсутствует секция head.", {
        status: 500, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    html = html.replace(/<head(?:\\s[^>]*)?>/i, match => match + `\\n<base href="${ASSET_ROOT}">`);
    const headers = new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
    });
    return new Response(request.method === "HEAD" ? null : html, { status: 200, headers });
  } catch (_error) {
    return new Response("Игровой сервер временно недоступен. Повторите попытку позже.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
});
