import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { pack, unpack } from "./banks.mjs";
import { physical, readProject } from "./project.mjs";

function setup(t, names) {
  const temp = physical(tmpdir()),
    root = mkdtempSync(join(temp, "mitcad-voice-test-"));
  t.after(() => {
    if (dirname(root) === temp) rmSync(root, { recursive: true, force: true });
  });
  function write(name, bytes) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  write("tutorial-tools.json", JSON.stringify({ id: "sample" }));
  write("tutorials/sample/tutorial.json", JSON.stringify({ id: "sample", version: "1.0" }));
  write(
    "tools/narration/script.json",
    JSON.stringify({
      clips: names.map((path) => ({ path, text: "Example", source: "Sample lesson" })),
    }),
  );
  return { root, write, read: () => readProject({ course: root }) };
}

// A first Ogg page with a Vorbis identification packet is sufficient for
// packing. The renderer separately uses FFmpeg to decode every full clip.
function header() {
  const b = Buffer.alloc(58);
  b.write("OggS");
  b[5] = 2;
  b[26] = 1;
  b[27] = 30;
  b.write("\x01vorbis", 28, "latin1");
  return b;
}

test("round trip a second course with optional reviews and a custom feedback cue", (t) => {
  const paths = [
    "welcome.ogg",
    "retry.ogg",
    "audio/tasks/zoom.ogg",
    "audio/tasks/pan.ogg",
    "audio/pan.ogg",
    "audio/feedback/retry-pan.ogg",
  ];
  const f = setup(t, paths),
    project = f.read();
  for (const path of paths) f.write("edited/" + path, header());
  pack(project, join(f.root, "edited"));
  assert.equal(readdirSync(project.banks).length, 8);
  unpack(project, join(f.root, "decoded"));
  for (const path of paths) assert.deepEqual(readFileSync(join(f.root, "decoded", path)), header());
});

for (const paths of [
  ["audio/tasks/test.ogg", "audio/tasks/test.ogg"],
  ["audio/tasks/../test.ogg"],
  ["C:\\clips\\test.ogg"],
]) {
  test("reject invalid script paths " + paths.join(", "), (t) => {
    assert.throws(() => setup(t, paths).read(), /Invalid or duplicate/);
  });
}

test("failed validation keeps earlier banks intact", (t) => {
  const f = setup(t, ["welcome.ogg"]),
    project = f.read(),
    src = join(f.root, "edited");
  f.write("edited/welcome.ogg", header());
  pack(project, src);
  const snapshot = () =>
    readdirSync(project.banks).map((name) => readFileSync(join(project.banks, name), "utf8"));
  const old = snapshot();
  f.write("edited/welcome.ogg", "OggS wrong format");
  assert.throws(() => pack(project, src), /Expected Ogg Vorbis/);
  assert.deepEqual(snapshot(), old);
});

test("manual packing connects a marked entry page and preserves explicit or custom pages", (t) => {
  const f = setup(t, ["welcome.ogg"]);
  const project = f.read(),
    src = join(f.root, "editable");
  f.write("editable/welcome.ogg", header());
  const page = join(project.lesson, "index.html");
  const shell = '<script defer src="runtime/shell.js"></script>';
  const begin = "<!-- tutorial-audio-banks:begin -->";
  const end = "<!-- tutorial-audio-banks:end -->";
  const empty = [begin, end, shell].join("\r\n");
  const bank = (i) => '<script defer src="audio/voices-' + i + '.js"></script>';
  writeFileSync(page, empty);
  pack(project, src);
  const expected = [begin, ...Array.from({ length: 8 }, (_, i) => bank(i)), end, shell].join(
    "\r\n",
  );
  assert.equal(readFileSync(page, "utf8"), expected);
  for (const html of [
    expected,
    [bank(2), bank(0), shell].join("\r\n"),
    "<html>Custom course</html>",
  ]) {
    writeFileSync(page, html);
    pack(project, src);
    assert.equal(readFileSync(page, "utf8"), html);
  }
  writeFileSync(page, begin + "\n" + shell);
  assert.throws(() => pack(project, src), /one pair/);
  assert.equal(readFileSync(page, "utf8"), begin + "\n" + shell);
});

test("manual edits replace stale speech-engine provenance with current supplied-clip hashes", (t) => {
  const f = setup(t, ["welcome.ogg"]),
    project = f.read(),
    src = join(f.root, "edited");
  const output = join(f.root, "tools/narration/release-manifest.json");
  f.write("edited/welcome.ogg", header());
  pack(project, src);
  const previous = JSON.parse(readFileSync(output, "utf8"));
  previous.engine = { voice: "prior voice" };
  writeFileSync(output, JSON.stringify(previous));
  pack(project, src);
  assert.deepEqual(JSON.parse(readFileSync(output, "utf8")), previous);
  const changed = header();
  changed[57] = 1;
  f.write("edited/welcome.ogg", changed);
  pack(project, src);
  const current = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(current.engine, undefined);
  assert.notEqual(current.clips[0].sha256, previous.clips[0].sha256);
});
