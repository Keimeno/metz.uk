export function asset(path: string) {
  return "/media/massif" + path;
}
export function localMedia(html: string) {
  return html.replace(
    /(src|poster)="(\/(?:work|stills)\/[^"]+)"/g,
    (_, attr, path) => attr + '="' + asset(path) + '"'
  );
}
