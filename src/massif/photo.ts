// A photograph of the page: what is on it right now, drawn into a canvas letter by letter, so that it can hang
// on the monitor in Munich and look no different from the page it was a moment ago. Knows what this page is
// made of (text, pills, outlined circles and the icons of the sprite), not all of CSS.
const px = (v: string) => parseFloat(v) || 0;
const seen = (color: string) => !/, 0\)$|transparent|\/ 0\)$/.test(color);

export function photograph(parts: Element[], shade: boolean) {
  const w = innerWidth,
    h = innerHeight,
    scale = Math.min(devicePixelRatio, 2, 2560 / w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  if (shade) {
    // #shade in style.css.
    const up = c.createLinearGradient(0, h, 0, 0),
      down = c.createLinearGradient(0, 0, 0, h);
    up.addColorStop(0, "rgba(6,9,13,.83)");
    up.addColorStop(0.26, "rgba(7,11,18,.28)");
    up.addColorStop(0.5, "rgba(7,11,18,0)");
    down.addColorStop(0, "rgba(2,7,12,.51)");
    down.addColorStop(0.2, "rgba(2,7,12,0)");
    for (const g of [up, down]) {
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  }
  function box(el: Element, css: CSSStyleDeclaration) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const round = css.borderTopLeftRadius.endsWith("%")
      ? Math.min(r.width, r.height) / 2
      : Math.min(px(css.borderTopLeftRadius), r.width / 2, r.height / 2);
    if (seen(css.backgroundColor)) {
      c.fillStyle = css.backgroundColor;
      c.beginPath();
      c.roundRect(r.left, r.top, r.width, r.height, round);
      c.fill();
    }
    const line = px(css.borderTopWidth);
    if (
      line &&
      css.borderTopStyle === "solid" &&
      px(css.borderLeftWidth) &&
      seen(css.borderTopColor)
    ) {
      c.strokeStyle = css.borderTopColor;
      c.lineWidth = line;
      c.beginPath();
      c.roundRect(r.left + line / 2, r.top + line / 2, r.width - line, r.height - line, round);
      c.stroke();
    }
  }
  function drawing(svg: SVGSVGElement, css: CSSStyleDeclaration) {
    const r = svg.getBoundingClientRect(),
      ref = svg.querySelector("use")?.getAttribute("href"),
      source = ref ? (document.querySelector(ref) as SVGSymbolElement | null) : svg;
    const view = source?.viewBox.baseVal;
    if (!source || !view?.width || !r.width) return;
    const k = Math.min(r.width / view.width, r.height / view.height);
    const { a, b, c: skew, d } = new DOMMatrix(css.transform === "none" ? "" : css.transform);
    c.save();
    c.translate(r.left + r.width / 2, r.top + r.height / 2);
    c.transform(a, b, skew, d, 0, 0);
    c.scale(k, k);
    c.translate(-view.x - view.width / 2, -view.y - view.height / 2);
    c.lineWidth = px(css.strokeWidth);
    c.strokeStyle = c.fillStyle = css.color;
    source.querySelectorAll("path,circle").forEach((el) => {
      const path = new Path2D(el.getAttribute("d") ?? undefined);
      if (el.tagName === "circle")
        path.arc(+el.getAttribute("cx")!, +el.getAttribute("cy")!, +el.getAttribute("r")!, 0, 7);
      const fill = el.getAttribute("fill");
      if (fill && fill !== "none") c.fill(path);
      if (el.getAttribute("stroke") !== "none") c.stroke(path);
    });
    c.restore();
  }
  function text(node: Text, css: CSSStyleDeclaration) {
    c.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    c.fillStyle = css.color;
    const m = c.measureText("x"),
      range = document.createRange();
    Array.from(node.data).reduce((at, letter) => {
      if (letter.trim()) {
        range.setStart(node, at);
        range.setEnd(node, at + letter.length);
        const r = range.getBoundingClientRect(),
          own = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
        if (r.width)
          c.fillText(
            css.textTransform === "uppercase" ? letter.toUpperCase() : letter,
            r.left,
            r.top + (r.height - own) / 2 + m.fontBoundingBoxAscent
          );
      }
      return at + letter.length;
    }, 0);
  }
  function walk(el: Element, alpha: number) {
    const css = getComputedStyle(el);
    if (css.display === "none" || css.visibility === "hidden" || css.clipPath === "inset(50%)")
      return;
    alpha *= +css.opacity;
    if (alpha < 0.01) return;
    c.globalAlpha = alpha;
    if (el instanceof SVGSVGElement) return drawing(el, css);
    if (css.display !== "contents") box(el, css);
    for (const child of el.childNodes) {
      if (child instanceof Text) {
        c.globalAlpha = alpha;
        text(child, css);
      } else if (child instanceof Element) walk(child, alpha);
    }
  }
  parts.forEach((el) => walk(el, 1));
  return canvas;
}
