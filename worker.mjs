function getApiOrigin(value) {
  try {
    const origin = new URL(value);
    if (
      origin.protocol !== "https:"
      || !origin.hostname
      || origin.username
      || origin.password
      || origin.pathname !== "/"
      || origin.search
      || origin.hash
    ) {
      return null;
    }
    return origin;
  } catch {
    return null;
  }
}

export async function handleRequest(request, env) {
  const requestUrl = new URL(request.url);
  if (requestUrl.pathname !== "/api" && !requestUrl.pathname.startsWith("/api/")) {
    return env.ASSETS.fetch(request);
  }

  const apiOrigin = getApiOrigin(env.API_ORIGIN);
  if (!apiOrigin) {
    return new Response("The API service is not configured.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const targetUrl = new URL(`${requestUrl.pathname}${requestUrl.search}`, apiOrigin);
  return fetch(new Request(targetUrl, request));
}

export default { fetch: handleRequest };
