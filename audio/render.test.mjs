import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";
import test from "node:test";

const cache = process.env.MITCAD_AUDIO_CACHE;
const ffmpeg = process.env.MITCAD_AUDIO_FFMPEG || "ffmpeg";
const here = fileURLToPath(new URL(".", import.meta.url));

function initScaffold(work, course, id) {
  const toolkit = join(work, "toolkit");
  for (const name of ["bin/tutorial.mjs", "LICENSE", "runtime", "starter"]) {
    const dest = join(toolkit, name);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(here, "..", name), dest, { recursive: true });
  }
  const git = (...args) => execFileSync("git", ["-C", toolkit, ...args]);
  git("init", "--quiet");
  git("config", "core.autocrlf", "false");
  git("add", ".");
  git(
    "-c",
    "user.name=Course test",
    "-c",
    "user.email=course@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--quiet",
    "-m",
    "Test toolkit",
  );
  execFileSync(process.execPath, [
    join(toolkit, "bin/tutorial.mjs"),
    "init",
    course,
    "--id",
    id,
    "--title",
    "Find the viewport",
  ]);
}

async function openScaffold(lesson, expectedBanks) {
  const page = readFileSync(join(lesson, "index.html"), "utf8");
  const scripts = [...page.matchAll(/<script defer src="([^"]+)"/g)].map((match) => match[1]);
  const banks = scripts.filter((src) => src.startsWith("audio/"));
  assert.deepEqual(banks, expectedBanks);
  for (const bank of banks) assert.ok(scripts.indexOf(bank) < scripts.indexOf("runtime/shell.js"));
  const controls = new Map();
  let plays = 0;
  const element = () => ({
    after() {},
    focus() {},
    replaceChildren() {},
    pause() {},
    load() {},
    async play() {
      plays++;
    },
  });
  const browser = createContext({
    document: {
      createElement: element,
      getElementById: (id) => controls.get(id),
      body: {
        insertAdjacentHTML(_, html) {
          for (const tag of html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)) {
            controls.set(tag[1], {
              ...element(),
              checked: /\bchecked\b/.test(tag[0]),
              hidden: /\bhidden\b/.test(tag[0]),
            });
          }
        },
      },
    },
    mitcad: {
      on() {},
      async state() {
        return { mode: "idle" };
      },
      async place() {},
      async setProgress() {},
      async startStep() {},
      async shortcut() {
        return { platform: "windows", shortcuts: [] };
      },
    },
    console: { log() {} },
    TextEncoder,
    btoa,
    matchMedia: () => ({ matches: false }),
    setTimeout: () => 1,
    clearTimeout() {},
  });
  browser.window = browser;
  for (const script of scripts)
    runInContext(readFileSync(join(lesson, script), "utf8"), browser, { filename: script });
  await controls.get("start-mouse").onclick();
  assert.equal(controls.get("playback").hidden, banks.length === 0);
  if (banks.length) {
    assert.match(controls.get("narration").src, /^data:audio\/ogg;base64,T2dnUw/);
    assert.match(controls.get("replay").textContent, /^Replay/);
    assert.equal(plays, 1);
    await controls.get("replay").onclick();
    assert.equal(plays, 2);
  }
  return page;
}

test(
  "render a new lesson offline, resume, and recover the same Ogg from its banks",
  {
    skip:
      !cache && "Set MITCAD_AUDIO_CACHE to a populated model cache to run the CPU integration test",
  },
  async (t) => {
    const temp = realpathSync(tmpdir());
    const work = mkdtempSync(join(temp, "mitcad-narration-"));
    t.after(() => {
      if (dirname(work) === temp) rmSync(work, { recursive: true, force: true });
    });
    const course = join(work, "course"),
      id = "flat-faces",
      name = "audio/tasks/viewport.ogg";
    function json(file, data) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(data));
    }
    initScaffold(work, course, id);
    const lesson = join(course, "tutorials", id);
    await openScaffold(lesson, []);
    json(join(course, "tools/narration/script.json"), {
      clips: [
        {
          path: name,
          text: "Find the viewport. This is where you see the part.",
          source: "Viewport instruction",
        },
      ],
    });
    const render = join(work, "render");
    const args = [
      join(here, "render.mjs"),
      "--course",
      course,
      "--cache",
      cache,
      "--out",
      render,
      "--ffmpeg",
      ffmpeg,
      "--pack",
    ];
    execFileSync(process.execPath, args);
    const banks = Array.from({ length: 8 }, (_, i) => "audio/voices-" + i + ".js");
    const packed = await openScaffold(lesson, banks);
    const file = join(render, "recordings", name),
      modified = statSync(file).mtimeMs;
    const manifest = JSON.parse(readFileSync(join(render, "release-manifest.json"), "utf8"));
    assert.equal(manifest.clips.length, 1);
    assert.ok(manifest.clips[0].seconds > 0.5);
    execFileSync(process.execPath, args);
    assert.equal(readFileSync(join(lesson, "index.html"), "utf8"), packed);
    assert.equal(statSync(file).mtimeMs, modified);
    const decoded = join(work, "editable");
    execFileSync(process.execPath, [
      join(here, "banks.mjs"),
      "unpack",
      decoded,
      "--course",
      course,
    ]);
    assert.deepEqual(readFileSync(join(decoded, name)), readFileSync(file));
    execFileSync(ffmpeg, ["-v", "error", "-xerror", "-i", join(decoded, name), "-f", "null", "-"]);
  },
);
