// Connects the local n8n to the local Convex deployment, in one step:
//
//   1. Generates the two HMAC secrets (one per direction), unless Convex
//      already has them, and sets them in Convex with N8N_WEBHOOK_URL.
//   2. Stores the same secrets in n8n credentials, plus the Mailpit SMTP one.
//   3. Imports the workflows in n8n/workflows/ and publishes them.
//
// Secrets never touch a file in the repository: they go from memory to
// `npx convex env set` and to a temporary file inside the n8n container,
// which is deleted right after the import.
//
// Run it with n8n up (docker compose --env-file .env.docker up -d) and
// `npx convex dev` running:   npm run n8n:setup
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const WEBHOOK_URL = "http://localhost:5678/webhook/lendloop-events";
const CONTAINER_TMP = "/tmp/lendloop-credentials.json";
const isWindows = process.platform === "win32";

// Credential ids are fixed so the exported workflows point at them after import.
const CREDENTIALS = {
  fromConvex: { id: "lendloopFromCvx1", name: "LendLoop: Convex to n8n (HMAC)" },
  toConvex: { id: "lendloopToConvx1", name: "LendLoop: n8n to Convex (HMAC)" },
  smtp: { id: "lendloopMailpit1", name: "Mailpit (local SMTP)" },
};

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["pipe", "pipe", "inherit"], ...options });
}

// npx is a script on Windows and needs a shell; docker is an executable and
// must not get one, or the shell would read ">" in its arguments.
const npx = (args, options = {}) => run("npx", args, { shell: isWindows, ...options });

function convexEnv(name) {
  const result = spawnSync("npx", ["convex", "env", "get", name], { encoding: "utf8", shell: isWindows });
  const value = result.status === 0 ? result.stdout.trim() : "";
  return value && !value.includes("not found") ? value : null;
}

function compose(args, input) {
  return run("docker", ["compose", "--env-file", ".env.docker", ...args], input === undefined ? {} : { input });
}

// 1. Secrets in Convex
const secrets = {};
for (const name of ["CONVEX_TO_N8N_SECRET", "N8N_TO_CONVEX_SECRET"]) {
  secrets[name] = convexEnv(name) ?? randomBytes(32).toString("hex");
  npx(["convex", "env", "set", name, secrets[name]], { stdio: ["pipe", "ignore", "inherit"] });
}
npx(["convex", "env", "set", "N8N_WEBHOOK_URL", WEBHOOK_URL], { stdio: ["pipe", "ignore", "inherit"] });
console.log("Convex: secrets and N8N_WEBHOOK_URL set.");

// 2. Credentials in n8n
const credentials = [
  { ...CREDENTIALS.fromConvex, type: "crypto", data: { hmacSecret: secrets.CONVEX_TO_N8N_SECRET } },
  { ...CREDENTIALS.toConvex, type: "crypto", data: { hmacSecret: secrets.N8N_TO_CONVEX_SECRET } },
  // Mailpit accepts any login; this one holds no secret.
  { ...CREDENTIALS.smtp, type: "smtp", data: { host: "mailpit", port: 1025, secure: false, user: "", password: "" } },
];
compose(["exec", "-T", "n8n", "sh", "-c", `cat > ${CONTAINER_TMP}`], JSON.stringify(credentials));
try {
  compose(["exec", "-T", "n8n", "n8n", "import:credentials", `--input=${CONTAINER_TMP}`]);
} finally {
  compose(["exec", "-T", "n8n", "rm", "-f", CONTAINER_TMP]);
}
console.log("n8n: credentials imported.");

// 3. Workflows: the error handler first, so the others can name it.
const dir = join(process.cwd(), "n8n", "workflows");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .sort((a, b) => (a.startsWith("error") ? -1 : b.startsWith("error") ? 1 : a.localeCompare(b)));
for (const file of files) {
  const content = readFileSync(join(dir, file), "utf8");
  const { id } = JSON.parse(content);
  compose(["exec", "-T", "n8n", "sh", "-c", `cat > /tmp/${file}`], content);
  compose(["exec", "-T", "n8n", "n8n", "import:workflow", `--input=/tmp/${file}`]);
  compose(["exec", "-T", "n8n", "rm", "-f", `/tmp/${file}`]);
  compose(["exec", "-T", "n8n", "n8n", "publish:workflow", `--id=${id}`]);
  console.log(`n8n: imported and published ${file}.`);
}

// n8n loads published workflows at startup.
compose(["restart", "n8n"]);
console.log("Done. n8n restarted with the workflows active: http://localhost:5678");
