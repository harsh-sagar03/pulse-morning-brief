import { existsSync } from "node:fs";
import { writeFile, rename, mkdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
const file = "data/service-usage.json";
if (!existsSync(file)) {
  const response = await fetch(
    "https://hiring.id8devhub.com/datasets/service-usage.json",
    { signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok)
    throw new Error("Dataset download failed. Place your copy at " + file);
  const body = await response.text();
  if (!Array.isArray(JSON.parse(body)))
    throw new Error("Expected a JSON array");
  await mkdir("data", { recursive: true });
  await writeFile(file + ".tmp", body);
  await rename(file + ".tmp", file);
}
const lock = await readFile("package-lock.json", "utf8");
const stamp = "node_modules/.pulse-lock";
if (!existsSync(stamp) || (await readFile(stamp, "utf8")) !== lock) {
  const install = spawnSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["ci"],
    { stdio: "inherit", shell: process.platform === "win32" },
  );
  if (install.status !== 0) process.exit(install.status ?? 1);
  await writeFile(stamp, lock);
}
const server = spawnSync(
  process.execPath,
  [
    path.resolve("node_modules/next/dist/bin/next"),
    "dev",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
process.exit(server.status ?? 1);
