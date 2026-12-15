// Vercel serves at /, while GitHub Pages serves at /<repository>/.
export function siteUrl(path: string) {
  return import.meta.env.BASE_URL + path.replace(/^\//, "");
}

export function currentRoute() {
  const base = import.meta.env.BASE_URL;
  const path = location.pathname;
  const relative = path.startsWith(base) ? path.slice(base.length) : path;
  return "/" + relative.replace(/^\/|\/$/g, "");
}
