import { LOCALE, say } from "./words";
const currency = new Intl.NumberFormat(say("en-IE", "de-DE"), {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
export const graphHTML = `
<figure id="outcomes">
 <div class="summary"><div><div class="mono">${say("Net worth", "Vermögen")} · <span id="year">2080</span></div><strong id="value">${say("€5,972,367", "5.972.367 €")}</strong></div>
 <div class="choices"><button data-rank="0">${say("Lowest", "Schlechtester")}</button><button data-rank="100">P10</button><button data-rank="500" aria-pressed="true">Median</button><button data-rank="900">P90</button></div></div>
 <canvas id="paths" aria-label="${say("All one thousand simulated paths, sorted by final net worth. Use the controls below to inspect a path.", "Alle tausend simulierten Verläufe, sortiert nach dem Endvermögen. Mit den Reglern darunter lässt sich jeder Verlauf ansehen.")}"></canvas>
 <div class="sweep"><label for="pathRank">${say("Final rank", "Rang am Ende")} <output id="rank" for="pathRank"></output></label><input id="pathRank" type="range" min="0" max="999" value="500">
 <label for="pathYear">${say("Year", "Jahr")} <output id="date" for="pathYear"></output></label><input id="pathYear" type="range" min="0" max="54" value="54"></div>
 <figcaption class="footnote"><span id="event" aria-live="polite"></span> ${say("Net worth uses a compressed scale. Figures come from the Beckers’ example plan in Zenarios.", "Das Vermögen ist gestaucht skaliert. Die Zahlen stammen aus dem Beispielplan der Beckers in Zenarios.")}</figcaption>
</figure>`;
export function inspect(container: HTMLElement, curves: Int32Array) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) =>
    container.querySelector<T>("#" + s)!;
  const slider = get<HTMLInputElement>("pathRank"),
    year = get<HTMLInputElement>("pathYear");
  const layer = get<HTMLCanvasElement>("paths"),
    c = layer.getContext("2d")!;
  const backing = document.createElement("canvas"),
    b = backing.getContext("2d")!;
  let W = 1,
    H = 1;
  const x = (j: number) => 14 + ((W - 30) * j) / 54;
  const y = (v: number) => H * 0.82 - Math.asinh(v / 120000) * H * 0.102;
  function line(ctx: CanvasRenderingContext2D, i: number) {
    ctx.beginPath();
    for (let j = 0; j <= 54; j++) ctx.lineTo(x(j), y(curves[i * 56 + j]));
    ctx.stroke();
  }
  function paint() {
    const i = +slider.value,
      t = +year.value,
      v = curves[i * 56 + t],
      age = curves[i * 56 + 55];
    const ink = age < 0 ? "#ffe6b4" : "#ff623e";
    c.clearRect(0, 0, W, H);
    c.drawImage(backing, 0, 0, W, H);
    c.strokeStyle = ink;
    c.lineWidth = 1.9;
    line(c, i);
    c.strokeStyle = "#fffc";
    c.lineWidth = 0.85;
    c.setLineDash([2, 4]);
    c.beginPath();
    c.moveTo(x(t), 0);
    c.lineTo(x(t), H - 25);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(x(t), y(v), 5.6, 0, 2 * Math.PI);
    c.fillStyle = "#ff5825";
    c.fill();
    c.strokeStyle = "white";
    c.lineWidth = 1.75;
    c.stroke();
    get("year").textContent = get("date").textContent = String(2026 + t);
    get("value").textContent = currency.format(v);
    get("rank").textContent = (i + 1).toLocaleString(LOCALE) + say(" / 1,000", " / 1.000");
    get("event").textContent =
      age < 0
        ? say("No shortfall through 2080.", "Bis 2080 reicht das Geld.")
        : say("First shortfall in ", "Das Geld reicht zuerst nicht mehr im Jahr ") +
          (2026 + Math.floor((9 + age) / 12)) +
          ".";
    slider.setAttribute("aria-valuetext", get("rank").textContent!);
    year.setAttribute("aria-valuetext", get("date").textContent!);
    for (const a of container.querySelectorAll<HTMLButtonElement>("[data-rank]"))
      a.setAttribute("aria-pressed", String(i === Number(a.dataset.rank)));
  }
  function resize() {
    W = layer.clientWidth;
    H = layer.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio);
    layer.width = backing.width = W * dpr;
    layer.height = backing.height = H * dpr;
    c.scale(dpr, dpr);
    b.scale(dpr, dpr);
    b.setLineDash([3, 5]);
    b.strokeStyle = "#ffffff30";
    for (let j = 0; j <= 54; j += 9) {
      b.beginPath();
      b.moveTo(x(j), 4);
      b.lineTo(x(j), H - 25);
      b.stroke();
    }
    b.setLineDash([]);
    b.font = "11px Mono,monospace";
    b.fillStyle = "#bbb";
    for (let j = 0; j <= 54; j += W < 600 ? 27 : 9) {
      b.textAlign = "center";
      b.fillText(String(j + 2026), x(j), H - 3);
    }
    b.strokeStyle = "#eee4";
    b.beginPath();
    b.moveTo(x(0), y(0));
    b.lineTo(x(54), y(0));
    b.stroke();
    b.lineWidth = 0.83;
    for (let i = 999; i >= 0; i--) {
      b.strokeStyle = curves[i * 56 + 55] < 0 ? "#fd533663" : "#ff965311";
      line(b, i);
    }
    paint();
  }
  slider.oninput = year.oninput = paint;
  for (const a of container.querySelectorAll<HTMLButtonElement>("[data-rank]"))
    a.onclick = () => {
      slider.value = a.dataset.rank!;
      paint();
    };
  function select(e: PointerEvent) {
    const r = layer.getBoundingClientRect(),
      at = e.clientY - r.top;
    const j = Math.round(54 * Math.min(1, Math.max(0, (e.clientX - r.left - 14) / (W - 30))));
    let delta = Infinity,
      id = 0;
    for (let i = 0; i < 1000; i++) {
      const d = Math.abs(y(curves[i * 56 + j]) - at);
      if (d < delta) {
        delta = d;
        id = i;
      }
    }
    year.value = String(j);
    slider.value = String(id);
    paint();
  }
  layer.onpointerdown = (e) => {
    layer.setPointerCapture(e.pointerId);
    select(e);
  };
  layer.onpointermove = (e) => {
    if (layer.hasPointerCapture(e.pointerId)) select(e);
  };
  const watch = new ResizeObserver(() => {
    if (!layer.isConnected) watch.disconnect();
    else resize();
  });
  watch.observe(layer);
  resize();
}
