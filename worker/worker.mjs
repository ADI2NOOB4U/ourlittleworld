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

  const feedbackPath = requestUrl.pathname.toLowerCase().replace(/\/+$/, "");
  if (request.method === "POST" && feedbackPath === "/api/feedback") {
    if (!env.FEEDBACK_RATE_LIMITER) {
      return new Response("Feedback protection is not configured.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const { success } = await env.FEEDBACK_RATE_LIMITER.limit({ key: ip });
    if (!success) {
      return new Response(JSON.stringify({
        error: "RATE_LIMITED",
        message: "Too many submissions. Please try again later.",
      }), {
        status: 429,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "60",
        },
      });
    }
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
