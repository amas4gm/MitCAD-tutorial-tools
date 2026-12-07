import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";

const source = fileURLToPath(new URL("../", import.meta.url));
const text = (file) => readFileSync(file, "utf8");
const json = (file) => JSON.parse(text(file));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

function snapshot(directory) {
  return Object.fromEntries(
    readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const path = join(entry.parentPath, entry.name);
        return [path, hash(readFileSync(path))];
      }),
  );
}

function fixture(t) {
  const temp = realpathSync(tmpdir()),
    root = mkdtempSync(join(temp, "mitcad-course-cli-"));
  t.after(() => {
    if (dirname(root) === temp) rmSync(root, { recursive: true, force: true });
  });
  const toolkit = join(root, "Toolkit checkout"),
    course = join(root, "My first lesson");
  mkdirSync(toolkit);
  for (const name of ["bin/tutorial.mjs", "runtime", "starter", "LICENSE"]) {
    const dest = join(toolkit, name);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(source, name), dest, { recursive: true });
  }
  const git = (...args) =>
    execFileSync("git", ["-C", toolkit, ...args], { encoding: "utf8" }).trim();
  function commit(message) {
    git("add", "--all");
    git(
      "-c",
      "user.name=CLI Test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--quiet",
      "-m",
      message,
    );
    return git("rev-parse", "HEAD");
  }
  git("init", "--quiet");
  git("config", "core.autocrlf", "false");
  writeFileSync(join(toolkit, "runtime", "retired.js"), "// First release only\n");
  const first = commit("Initial toolkit");
  const cli = (...args) =>
    spawnSync(process.execPath, [join(toolkit, "bin/tutorial.mjs"), ...args], {
      encoding: "utf8",
      cwd: root,
    });
  const lesson = join(course, "tutorials", "find-face"),
    pin = join(course, "tutorial-tools.json");
  function init(title = "Find a face") {
    const result = cli("init", course, "--id", "find-face", "--title", title);
    assert.equal(result.status, 0, result.stderr);
  }
  function action(command, ...args) {
    return cli(command, course, ...args);
  }
  function next() {
    rmSync(join(toolkit, "runtime", "retired.js"));
    writeFileSync(join(toolkit, "runtime", "replacement.js"), "// Added in second release\n");
    return commit("Update toolkit");
  }
  return { toolkit, course, lesson, pin, first, init, action, cli, next };
}

function rejects(result, reason) {
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, reason);
}

async function startGeneratedLesson(folder, page) {
  const controls = new Map(),
    guides = [];
  const element = () => ({ after() {}, pause() {}, replaceChildren() {}, focus() {}, setAttribute() {} });
  const document = {
    createElement: element,
    getElementById: (id) => controls.get(id),
    body: {
      insertAdjacentHTML(_where, markup) {
        for (const match of markup.matchAll(/\bid="([^"]+)"/g)) controls.set(match[1], element());
      },
    },
  };
  const mitcad = {
    on() {},
    async state() {
      return { mode: "idle" };
    },
    async place() {},
    async setProgress() {},
    async startStep(step) {
      guides.push(step);
    },
    async shortcut() {
      return { platform: "windows", shortcuts: [] };
    },
  };
  const browser = createContext({
    document,
    mitcad,
    console: { log() {} },
    TextEncoder,
    btoa,
    matchMedia: () => ({ matches: false }),
    setTimeout: () => 1,
    clearTimeout() {},
  });
  browser.window = browser;
  for (const tag of page.matchAll(/<script defer src="([^"]+)"/g)) {
    runInContext(text(join(folder, tag[1])), browser, { filename: tag[1] });
  }
  await controls.get("start-mouse").onclick();
  assert.equal(guides.at(-1)?.id, "viewport", controls.get("status").textContent);
  await controls.get("confirm").onclick();
  assert.equal(guides.at(-1)?.done?.command, "view.fit", controls.get("status").textContent);
  return browser.TutorialCourse;
}

test("init creates a standalone course with exact canonical assets and literal title punctuation", async (t) => {
  const f = fixture(t);
  const title = `A “face” & "edge" <part> $& $$ $` + "' " + "{{COURSE_ID}}";
  f.init(title);
  assert.equal(json(join(f.course, "mitcad-tutorials.json")).name, title);
  assert.equal(json(join(f.lesson, "tutorial.json")).title, title);
  const page = text(join(f.lesson, "index.html"));
  const expected = title
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  assert.ok(
    page.includes("<title>" + expected + "</title>"),
    "HTML retains every literal in the authored title",
  );
  const starter = await startGeneratedLesson(f.lesson, page);
  assert.equal(starter.title, title);
  assert.equal(starter.id, "find-face");
  const pin = json(f.pin);
  assert.equal(pin.revision, f.first);
  for (const [name, digest] of Object.entries(pin.assets)) {
    const bytes = readFileSync(join(f.lesson, "runtime", name));
    assert.deepEqual(bytes, readFileSync(join(f.toolkit, "runtime", name)));
    assert.equal(hash(bytes), digest);
  }
  assert.equal(
    Object.keys(pin.assets).length,
    Object.keys(snapshot(join(f.toolkit, "runtime"))).length,
  );
  assert.equal(f.action("check").status, 0);
});

test("init refuses to overwrite course content; check is read-only and sync repairs a managed edit", (t) => {
  const f = fixture(t);
  f.init();
  const note = join(f.lesson, "lesson-notes.txt"),
    managed = join(f.lesson, "runtime", "lesson.css");
  writeFileSync(note, "The author owns this explanation.");
  const authored = text(join(f.lesson, "course.js")) + "\n// custom exercises\n";
  writeFileSync(join(f.lesson, "course.js"), authored);
  const original = snapshot(f.course);
  rejects(f.action("init", "--id", "find-face", "--title", "A different lesson"), /new or empty/);
  assert.deepEqual(snapshot(f.course), original);
  writeFileSync(managed, "body { color: red }");
  const drifted = snapshot(f.course);
  rejects(f.action("check"), /differs from its pin/);
  assert.deepEqual(snapshot(f.course), drifted);
  assert.equal(f.action("sync").status, 0);
  assert.deepEqual(snapshot(f.course), original);
  assert.equal(f.action("check").status, 0);
});

test("dirty checkout and wrong revision refuse sync without changing the course", (t) => {
  const f = fixture(t);
  f.init();
  const original = snapshot(f.course);
  const extra = join(f.toolkit, "starter", "uncommitted.txt");
  writeFileSync(extra, "edited");
  rejects(f.action("sync"), /Commit changes/);
  rmSync(extra);
  f.next();
  for (const command of ["check", "sync"])
    rejects(f.action(command), /revision in tutorial-tools.json/);
  assert.deepEqual(snapshot(f.course), original);
});

test("update adopts new revision and deletes only unchanged, previously managed files", (t) => {
  const f = fixture(t);
  f.init();
  const note = join(f.lesson, "extra.js"),
    old = join(f.lesson, "runtime", "retired.js");
  writeFileSync(note, "// Authored validation");
  const original = text(old),
    next = f.next();
  writeFileSync(old, "// Author edited this retired file");
  const before = snapshot(f.course);
  rejects(f.action("sync", "--update"), /Unexpected file/);
  assert.deepEqual(snapshot(f.course), before);
  writeFileSync(old, original);
  const unknown = join(f.lesson, "runtime", "author-added.js");
  writeFileSync(unknown, "// No prior ownership receipt");
  rejects(f.action("sync", "--update"), /Unexpected file/);
  assert.ok(existsSync(unknown));
  assert.equal(text(old), original);
  rmSync(unknown);
  const update = f.action("sync", "--update");
  assert.equal(update.status, 0, update.stderr);
  assert.equal(existsSync(old), false);
  assert.equal(text(note), "// Authored validation");
  assert.equal(
    text(join(f.lesson, "runtime", "replacement.js")),
    text(join(f.toolkit, "runtime", "replacement.js")),
  );
  const pin = json(f.pin);
  assert.equal(pin.revision, next);
  assert.equal(pin.assets["retired.js"], undefined);
  assert.equal(f.action("check").status, 0);
});

test("an upgrade rejected by page validation leaves the prior course and pin usable", (t) => {
  const f = fixture(t);
  f.init();
  const page = join(f.lesson, "index.html");
  writeFileSync(
    page,
    text(page).replace("</head>", '<script defer src="runtime/retired.js"></script></head>'),
  );
  assert.equal(f.action("check").status, 0);
  const old = snapshot(f.course);
  f.next();
  rejects(f.action("sync", "--update"), /resource/);
  assert.deepEqual(snapshot(f.course), old);
});

test("check warns about course styling and transparent images but never fails on them", (t) => {
  const f = fixture(t);
  f.init();
  const clean = f.action("check");
  assert.equal(clean.status, 0, clean.stderr);
  assert.doesNotMatch(clean.stderr, /warning/);
  const page = join(f.lesson, "index.html");
  writeFileSync(
    page,
    text(page)
      .replace("</head>", '<link rel="stylesheet" href="course.css"><style>p { margin: 0 }</style></head>')
      .replace("<body>", '<body style="margin: 0">'),
  );
  writeFileSync(
    join(f.lesson, "course.css"),
    "/* white in a comment is fine */\n#keys kbd { color: var(--blue); white-space: nowrap; }\n.result-image { border: 1px solid #fff; background: white; }\n",
  );
  const png = Buffer.alloc(33);
  Buffer.from("\x89PNG\r\n\x1a\n", "latin1").copy(png);
  png[25] = 6; // RGBA colour type
  writeFileSync(join(f.lesson, "result.png"), png);
  const opaque = Buffer.from(png);
  opaque[25] = 2; // RGB
  writeFileSync(join(f.lesson, "opaque.png"), opaque);
  const result = f.action("check");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /warning: the page has a <style> block/);
  assert.match(result.stderr, /warning: the page has a style attribute/);
  assert.match(result.stderr, /warning: course adds 2 style rules in course\.css/);
  assert.match(result.stderr, /course\.css uses literal colours \(#fff, white\)/);
  assert.match(result.stderr, /warning: result\.png has transparency/);
  assert.doesNotMatch(result.stderr, /opaque\.png|--blue|nowrap/);
});
