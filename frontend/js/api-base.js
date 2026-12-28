const PRIVATE_LAN_RE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

export function getApiBase() {
  if (typeof window !== "undefined") {
    const { protocol, hostname, port } = window.location;
    if (
      protocol === "http:"
      && port === "8765"
      && (hostname === "127.0.0.1" || hostname === "localhost" || PRIVATE_LAN_RE.test(hostname))
    ) {
      return `http://${hostname}:3001`;
    }
  }
  if (typeof document === "undefined") return "";
  return document.querySelector('meta[name="api-base"]')?.content?.trim().replace(/\/$/, "") || "";
}
