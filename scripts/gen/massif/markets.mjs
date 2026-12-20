import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { generate } = await import(pathToFileURL(process.argv[2]));
const { trials: t, meta: m, monthly } = generate();
const years = t.years;
if (t.count !== 1000 || years !== 54 || m.startMonth !== "2026-10")
  throw Error("Expected the October 2026 example with 1,000 trajectories and 54 annual results");
const curves = Array.from({ length: t.count }, (_, i) => ({
  values: [
    Math.round(monthly[0]),
    ...Array.from(t.netWorth.slice(i * years, (i + 1) * years), Math.round),
  ],
  short: t.firstShortfall[i],
})).sort((a, b) => a.values[years] - b.values[years]);
console.log(
  m.startMonth,
  m.engineVersion,
  t.count,
  years,
  curves[0].short,
  curves.at(-1).short,
  curves[500].values[years]
);
const bin = new Int32Array(t.count * (years + 2));
curves.forEach(({ values, short }, i) => {
  bin.set(values, i * (years + 2));
  bin[i * (years + 2) + years + 1] = short;
});
writeFileSync("public/media/massif/futures.bin", bin);
