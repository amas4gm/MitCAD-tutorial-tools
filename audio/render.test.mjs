import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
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
import test from "node:test";

const cache = process.env.MITCAD_AUDIO_CACHE;
const ffmpeg = process.env.MITCAD_AUDIO_FFMPEG || "ffmpeg";
const here = fileURLToPath(new URL(".", import.meta.url));

test(
  "render a new lesson offline, resume, and recover the same Ogg from its banks",
  {
    skip:
      !cache && "Set MITCAD_AUDIO_CACHE to a populated model cache to run the CPU integration test",
  },
  (t) => {
    const temp = realpathSync(tmpdir());
    const work = mkdtempSync(join(temp, "mitcad-narration-"));
    t.after(() => {
      if (dirname(work) === temp) rmSync(work, { recursive: true, force: true });
    });
    const course = join(work, "course"),
      id = "flat-faces",
      name = "audio/tasks/find-face.ogg";
    function json(file, data) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(data));
    }
    json(join(course, "tutorial-tools.json"), { id });
    json(join(course, "tutorials", id, "tutorial.json"), {
      id,
      version: "1.0.0",
      license: "CC0-1.0",
    });
    json(join(course, "tools/narration/script.json"), {
      clips: [
        {
          path: name,
          text: "Find a flat face on the part. Follow its edge with your eyes.",
          source: "Find face instruction",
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
    const file = join(render, "recordings", name),
      modified = statSync(file).mtimeMs;
    const manifest = JSON.parse(readFileSync(join(render, "release-manifest.json"), "utf8"));
    assert.equal(manifest.clips.length, 1);
    assert.ok(manifest.clips[0].seconds > 0.5);
    execFileSync(process.execPath, args);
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
