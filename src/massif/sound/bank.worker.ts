import { recipes } from "./bank";

// Building the instruments is CPU work, so it happens here, in the order they'll be needed. A name stands
// for a family: "felt" is every piano note, "page" every page.
self.onmessage = ({ data }: { data: string[] }) => {
  const names = Object.keys(recipes);
  const done = new Set<string>();
  for (const family of data)
    for (const name of names) {
      if (done.has(name) || !new RegExp(`^${family}(\\d+|Low|High)?$`).test(name)) continue;
      done.add(name);
      const take = recipes[name]();
      self.postMessage({ name, take }, { transfer: take.channels.map((c) => c.buffer) });
    }
  self.close();
};
