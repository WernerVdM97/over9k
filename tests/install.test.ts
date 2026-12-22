// install.sh against a local tarball and a temporary HOME.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { tempDir } from "./helpers.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const work = tempDir();
const tarball = join(work, "over9k.tar.gz");
execFileSync("tar", ["-czf", tarball, "--exclude", "node_modules", "--exclude", ".git", "-C", dirname(root), root.split("/").at(-1)!], {
  env: { ...process.env, COPYFILE_DISABLE: "1" },
});

function install(home: string, args: string[] = [], env: NodeJS.ProcessEnv = {}) {
  const r = spawnSync("bash", [join(root, "install.sh"), ...args], {
    encoding: "utf8", env: { PATH: process.env.PATH, HOME: home, TMPDIR: work, OVER9K_TARBALL: tarball, ...env },
  });
  return { code: r.status, out: r.stdout + r.stderr };
}

test("install, move to another ref, uninstall", () => {
  const home = tempDir();
  const data = join(home, ".local/share/over9k");
  const first = install(home, ["--ref", "dev"]);
  assert.equal(first.code, 0, first.out);
  assert.equal(readlinkSync(join(data, "current")), "dev");
  assert.ok(existsSync(join(data, "current/extensions/over9k.ts")));
  assert.match(first.out, new RegExp(`pi install ${data}/current`));
  assert.equal(existsSync(join(home, ".pi")), false);

  // Another tool's segments outlive an update and an uninstall
  mkdirSync(join(data, "segments"));
  writeFileSync(join(data, "segments/x.ts"), "");
  assert.equal(install(home, ["--ref=feature/x"]).code, 0);
  assert.deepEqual(readdirSync(data).sort(), ["current", "feature-x", "segments"]);
  assert.equal(install(home, ["--ref", "feature/x"]).code, 0);

  mkdirSync(join(home, ".pi/agent"), { recursive: true });
  writeFileSync(join(home, ".pi/agent/settings.json"), '{ "packages": ["../../.local/share/over9k/current"] }');
  const gone = install(home, ["--uninstall"]);
  assert.match(gone.out, /pi remove/);
  assert.deepEqual(readdirSync(data), ["segments"]);
});

test("without a ref the version comes from package.json", () => {
  const home = tempDir();
  assert.equal(install(home).code, 0);
  assert.match(readlinkSync(join(home, ".local/share/over9k/current")), /^\d+\.\d+\.\d+$/);
});

test("a bad download leaves the installed version alone", () => {
  const home = tempDir();
  install(home, ["--ref", "dev"]);
  const bad = join(work, "bad.tar.gz");
  execFileSync("tar", ["-czf", bad, "-C", root, "lib"]);
  for (const [args, env] of [[["--ref", "dev"], { OVER9K_TARBALL: bad }], [["--ref", "segments"], {}], [["--nope"], {}]] as const) {
    assert.notEqual(install(home, [...args], env).code, 0);
  }
  assert.ok(existsSync(join(home, ".local/share/over9k/current/extensions/over9k.ts")));
});
