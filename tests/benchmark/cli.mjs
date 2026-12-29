import path from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

// Starts main.ts outside Vitest: the same modules the app uses, with the aliases of vitest.config.ts.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

try {
  const { module } = await runnerImport(path.join(root, "tests/benchmark/main.ts"), {
    root,
    configFile: false,
    // No .env file is read here: which key a run uses is decided by whoever starts it.
    envDir: false,
    logLevel: "error",
    resolve: { alias: { "@": path.join(root, "src"), "server-only": path.join(root, "node_modules/server-only/empty.js") } },
  });
  await module.main(process.argv.slice(2), (line) => console.log(line));
} catch (err) {
  console.error(err instanceof Error ? err.message : "The benchmark failed.");
  process.exitCode = 1;
}
