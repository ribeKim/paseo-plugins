import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";

// Keep the same file selection as npm, with a separate install directory for each plugin.
mkdirSync("dist", { recursive: true });
for (const entry of readdirSync("plugins", { withFileTypes: true })) {
  if (!entry.isDirectory() || !existsSync(`plugins/${entry.name}/package.json`)) continue;
  const id = entry.name;
  const packArgs = [
    process.env.npm_execpath,
    "pack",
    "--workspace",
    `./plugins/${id}`,
    "--dry-run",
    "--ignore-scripts",
    "--json",
  ];
  const [{ files }] = JSON.parse(
    execFileSync(process.execPath, packArgs, { encoding: "utf8" }),
  );
  // Paseo uses the local tsconfig when compiling the plugin, including strict mode.
  for (const required of ["paseo-plugin.json", "tsconfig.json"]) {
    if (!files.some(({ path }) => path === required)) {
      throw new Error(`Missing ${required} in the ${id} package`);
    }
  }

  const paths = files.map(({ path }) => `${id}/${path}`);
  const [command, ...args] = process.platform === "win32"
    ? ["tar.exe", "--format=zip", "-cf", "-"]
    : ["zip", "-q", "-X", "-"];
  // Start a fresh archive so deleted files cannot survive a second build.
  const archive = execFileSync(command, [...args, ...paths], {
    cwd: "plugins",
    maxBuffer: 64 * 1024 * 1024,
  });
  writeFileSync(`dist/${id}.zip`, archive);
  console.log(`dist/${id}.zip (${paths.length} files)`);
}
