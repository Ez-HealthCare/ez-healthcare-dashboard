import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const testsDir = path.resolve("tests");
const testFiles = readdirSync(testsDir)
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => path.posix.join("tests", name));

if (testFiles.length === 0) {
  console.error("No unit test files found in tests/*.test.mjs");
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ["--import", "./tests/register-next-aliases.mjs", "--test", ...testFiles],
  { stdio: "inherit" }
);

process.exit(result.status ?? 1);
