import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
// Serve the built assets under the same policy the Cloudflare Worker applies.
export async function serveDist(DIST) {
  const TYPES = {
    ".mp4": "video/mp4",
    ".bin": "application/octet-stream",
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".json": "application/json",
    ".xml": "application/xml",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".webmanifest": "application/manifest+json",
  };
  /** The headers of the `/*` rule in _headers, minus the HTTPS upgrade (this server is plain HTTP). */
  const siteHeaders = (() => {
    const file = join(DIST, "_headers");
    if (!existsSync(file)) return {};
    const block =
      readFileSync(file, "utf8")
        .split(/^\/\*\s*$/m)[1]
        ?.split(/^\S/m)[0] ?? "";
    return Object.fromEntries(
      [...block.matchAll(/^\s+([\w-]+):\s*(.+)$/gm)].map(([, k, v]) => [
        k,
        k === "Content-Security-Policy" ? v.replace(/;\s*upgrade-insecure-requests/, "") : v,
      ])
    );
  })();
  const isFile = (p) => existsSync(p) && statSync(p).isFile();
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = decodeURIComponent(url.pathname);
    let file = join(DIST, path);
    if (!file.startsWith(DIST)) return res.writeHead(400).end();
    if (!path.endsWith("/") && !extname(path) && isFile(join(file, "index.html"))) {
      return res.writeHead(308, { location: `${path}/${url.search}` }).end();
    }
    if (path.endsWith("/")) file = join(file, "index.html");
    let status = 200;
    if (!isFile(file)) {
      status = 404;
      file = path.startsWith("/de/") ? join(DIST, "de/404.html") : join(DIST, "404.html");
    }
    if (status === 200 && extname(file) === ".mp4") {
      const size = statSync(file).size;
      const match = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      if (match) {
        const start = Number(match[1]),
          end = Math.min(size - 1, Number(match[2] || size - 1));
        if (start > end) return res.writeHead(416).end();
        res.writeHead(206, {
          ...siteHeaders,
          "content-type": "video/mp4",
          "accept-ranges": "bytes",
          "content-length": end - start + 1,
          "content-range": "bytes " + start + "-" + end + "/" + size,
        });
        return createReadStream(file, { start, end }).pipe(res);
      }
    }
    res.writeHead(status, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      ...siteHeaders,
    });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const ORIGIN = `http://127.0.0.1:${server.address().port}`;

  return { server, ORIGIN };
}
