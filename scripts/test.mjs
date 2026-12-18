// VS Code on Windows can open the folder as "c:\". Vitest then loads itself
// twice, as "c:\" and "C:\", and finds no tests. Starting it from the native
// real path gives every module the same drive letter.
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = realpathSync.native(process.cwd());
process.chdir(root);
await import(pathToFileURL(join(root, "node_modules/vitest/vitest.mjs")).href);
