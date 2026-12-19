import { readFile } from "node:fs/promises";
import { normalize, type Dataset } from "./usage";
let cache: Dataset | undefined;
export async function load() {
  if (!cache)
    cache = normalize(
      JSON.parse(await readFile("data/service-usage.json", "utf8")),
    );
  return cache;
}
