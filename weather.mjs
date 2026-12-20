// Same-origin edge adapter. A fixed station and a fresh upstream request keep
// the visitor's headers, address, query string and location out of the DWD call.
const station = "https://opendata.dwd.de/weather/weather_reports/poi/10865-BEOB.csv";
export function observation(csv, now = Date.now()) {
  const [header, units, , ...rows] = csv.trim().split(/\r?\n/);
  if (!units?.startsWith("10865;")) return null;
  const fields = header.split(";");
  for (const row of rows) {
    const parts = row.split(";");
    if (!/^\d\d\.\d\d\.\d\d$/.test(parts[0]) || !/^\d\d:\d\d$/.test(parts[1])) continue;
    const [day, month, year] = parts[0].split(".").map(Number);
    const [hour, minute] = parts[1].split(":").map(Number);
    const at = Date.UTC(2000 + year, month - 1, day, hour, minute);
    if (now - at > 3 * 3600000 || at > now + 5 * 60000) continue;
    function number(key, min, max) {
      const value = parts[fields.indexOf(key)]?.trim();
      if (!value) return null;
      const n = Number(value.replace(",", "."));
      return Number.isFinite(n) && n >= min && n <= max ? n : null;
    }
    const temperature = number("dry_bulb_temperature_at_2_meter_above_ground", -60, 55);
    if (temperature === null) continue;
    return {
      at,
      temperature,
      clouds: number("cloud_cover_total", 0, 100),
      rain: number("precipitation_amount_last_hour", 0, 150),
      visibility: number("horizontal_visibility", 0, 500),
      humidity: number("relative_humidity", 0, 100),
      wind: number("mean_wind_speed_during last_10_min_at_10_meters_above_ground", 0, 250),
      direction: number("mean_wind_direction_during_last_10 min_at_10_meters_above_ground", 0, 360),
      snow: number("total_snow_depth", 0, 500),
    };
  }
  return null;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/munich.json") return env.ASSETS.fetch(request);
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    // Share at the edge for at most ten minutes, even under a longer zone TTL.
    const bucket = Math.floor(Date.now() / 600000);
    const key = new Request(url.origin + url.pathname + "?window=" + bucket);
    const cache = caches.default;
    let response = await cache.match(key);
    if (!response) {
      let data = null;
      try {
        const upstream = await fetch(station, {
          signal: AbortSignal.timeout(4200),
          redirect: "manual",
        });
        if (upstream.ok) data = observation(await upstream.text());
      } catch {
        /* The local solar model continues during station outages. */
      }
      response = Response.json(data, {
        headers: {
          "Cache-Control": "public, max-age=" + (data ? 600 : 90),
          "X-Content-Type-Options": "nosniff",
          "X-Robots-Tag": "noindex",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          "Strict-Transport-Security": "max-age=63072000",
        },
      });
      ctx.waitUntil(cache.put(key, response.clone()));
    }
    // The site's minimum browser TTL outlasts the station report. Keep it
    // out of the browser cache while retaining the shared edge copy.
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    return new Response(request.method === "HEAD" ? null : response.body, { headers });
  },
};
