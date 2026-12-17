// npm test                      builds the app and runs every suite
// npm test -- payroll fuel      runs these suites only, and prints every check
// npm test -- --no-build        uses the last build
//
// Each suite gets its own app and its own demo database, in a temporary folder. data/anis.db is never opened.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");
const SUITES = ["payments", "fleet", "schedule", "code-class", "payroll", "students", "access", "fuel", "team", "progress", "ecole"];
const AT_ONCE = 3;
// A Thursday, 10:30 in Tunis. In the future on purpose: the browser drops cookies whose date has passed.
const NOW = "2037-12-17T09:30:00.000Z";

const args = process.argv.slice(2);
const names = args.filter((a) => !a.startsWith("--"));
const unknown = names.filter((n) => !SUITES.includes(n));
if (unknown.length) {
  console.error(`Suite inconnue : ${unknown.join(", ")}. Suites : ${SUITES.join(", ")}.`);
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "anis-tests-"));
const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer().on("error", reject);
    server.listen(0, "localhost", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

async function waitForApp(base, app) {
  for (let i = 0; i < 120; i++) {
    if (app.exitCode !== null) throw new Error("L'application s'est arrêtée au démarrage.");
    try {
      // Any session cookie, even a wrong one, makes the app open its database: it is created and filled here.
      await fetch(`${base}/gerant`, { headers: { cookie: "aea_session=none" }, redirect: "manual" });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("L'application ne répond pas.");
}

async function runSuite(name) {
  const base = `http://localhost:${await freePort()}`;
  const env = {
    ...process.env,
    BASE_URL: base,
    DATABASE_PATH: path.join(tmp, `${name}.db`),
    TEST_CLOCK_OFFSET: String(Date.parse(NOW) - Date.now()),
    NODE_OPTIONS: `--import ${pathToFileURL(path.join(here, "clock.mjs"))} --disable-warning=ExperimentalWarning`,
  };
  const app = spawn(process.execPath, [next, "start", "-H", "localhost", "-p", new URL(base).port], { cwd: root, env, stdio: ["ignore", "ignore", "inherit"] });
  try {
    await waitForApp(base, app);
    const suite = spawn(process.execPath, [path.join(here, `${name}.mjs`)], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    for (const stream of [suite.stdout, suite.stderr]) {
      stream.setEncoding("utf8").on("data", (text) => {
        output += text;
        if (names.length) process.stdout.write(text);
      });
    }
    const code = await new Promise((resolve) => suite.on("close", resolve));
    const [, passed, failed] = /(\d+) passed, (\d+) failed\s*$/m.exec(output) ?? [null, 0, 0];
    if (code && !names.length) console.log(output.split("\n").filter((line) => !line.startsWith("PASS")).join("\n"));
    return { name, ok: code === 0, passed: Number(passed), failed: Number(failed) };
  } finally {
    const closed = new Promise((resolve) => app.on("close", resolve));
    if (app.kill()) await closed;
  }
}

let ok = true;
try {
  if (!args.includes("--no-build")) {
    const build = spawnSync(process.execPath, [next, "build"], { cwd: root, env: { ...process.env, DATABASE_PATH: path.join(tmp, "build.db") }, stdio: "inherit" });
    if (build.status) throw new Error("La compilation a échoué.");
  }
  const results = [];
  const queue = [...(names.length ? names : SUITES)];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const r = await runSuite(name);
      results.push(r);
      console.log(`${r.ok ? "ok    " : "ÉCHEC "} ${name.padEnd(12)} ${r.passed} passed, ${r.failed} failed`);
    }
  };
  // Named suites print every check, so they run one after the other.
  await Promise.all(Array.from({ length: names.length ? 1 : AT_ONCE }, worker));
  const total = (key) => results.reduce((sum, r) => sum + r[key], 0);
  console.log(`\n${total("passed")} passed, ${total("failed")} failed, ${results.filter((r) => r.ok).length}/${results.length} suites ok`);
  ok = results.every((r) => r.ok);
} catch (error) {
  ok = false;
  console.error(error.message);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(ok ? 0 : 1);
