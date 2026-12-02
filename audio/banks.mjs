import {
  existsSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
import { checkedFile, physical, readProject, validPath } from "./project.mjs";

const prefix = "Object.assign(window.lessonRecordings ??= {}, ";
const count = 8;
const bankName = (n) => "voices-" + n + ".js";
const help = `Usage: node audio/banks.mjs pack|unpack <recordings-directory> --course <course-root> [--lesson <id>] [--script <course-relative JSON>]
Pack the exact clips named by the script, or unpack and validate the eight offline banks. No npm install needed.`;

function groupFor(name) {
  if (!name.includes("/") || name.startsWith("audio/feedback/")) return 0;
  return (
    [...basename(name)].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % count
  );
}

function ordered(clips) {
  // Preserve the released bank format, including task/review pairs and bank 0's opening clips.
  const paths = new Set(clips.map((clip) => clip.path));
  const intro = ["welcome.ogg", "retry.ogg", "undo.ogg"].filter((name) => paths.has(name));
  const feedback = [...paths].filter((name) => name.startsWith("audio/feedback/")).sort();
  const names = new Set(
    [...paths]
      .filter((name) => name.startsWith("audio/") && !name.startsWith("audio/feedback/"))
      .map((name) => basename(name)),
  );
  return [
    ...intro,
    ...feedback,
    ...[...names]
      .sort()
      .flatMap((name) =>
        ["audio/tasks/" + name, "audio/" + name].filter((file) => paths.has(file)),
      ),
  ];
}

function assertOgg(bytes, path) {
  const packet = 27 + (bytes[26] || 0);
  if (
    bytes.length < packet + 30 ||
    bytes.toString("ascii", 0, 4) !== "OggS" ||
    bytes[4] !== 0 ||
    !(bytes[5] & 2) ||
    bytes[26] === 0 ||
    !bytes.subarray(packet, packet + 7).equals(Buffer.from("\x01vorbis", "latin1"))
  )
    throw Error("Expected Ogg Vorbis audio in " + path);
}

function packedPage(project) {
  const pageFile = checkedFile(project.lesson, project.course.start || "index.html");
  if (!existsSync(pageFile)) return;
  const page = readFileSync(pageFile, "utf8");
  const begin = "<!-- tutorial-audio-banks:begin -->";
  const end = "<!-- tutorial-audio-banks:end -->";
  if (!page.includes(begin) && !page.includes(end)) return;
  const from = page.indexOf(begin),
    to = page.indexOf(end);
  if (from < 0 || to < from || page.lastIndexOf(begin) !== from || page.lastIndexOf(end) !== to)
    throw Error(
      "Use one pair of tutorial-audio-banks markers before runtime/shell.js in " + pageFile,
    );
  const indent = page.slice(page.lastIndexOf("\n", from) + 1, from).match(/^[ \t]*/)[0];
  const newline = page.includes("\r\n") ? "\r\n" : "\n";
  const lines = Array.from({ length: count }, (_, i) => {
    const src = relative(dirname(pageFile), join(project.banks, bankName(i)))
      .split(/[/\\]/)
      .join("/");
    return indent + '<script defer src="' + src + '"></script>';
  });
  const result =
    page.slice(0, from + begin.length) +
    newline +
    lines.join(newline) +
    newline +
    indent +
    page.slice(to);
  if (result !== page) return [relative(project.root, pageFile), result];
}

function writeSet(output, files, lockDir) {
  mkdirSync(lockDir, { recursive: true });
  const lock = checkedFile(lockDir, ".narration-write.lock");
  const handle = openSync(lock, "wx");
  const staged = [],
    replaced = [];
  try {
    for (const [name, bytes] of files) {
      const file = checkedFile(output, name);
      mkdirSync(dirname(file), { recursive: true });
      const tmp = file + "." + process.pid + ".new";
      writeFileSync(tmp, bytes, { flag: "wx" });
      staged.push({ file, tmp, previous: existsSync(file) ? readFileSync(file) : null });
    }
    for (const entry of staged) {
      renameSync(entry.tmp, entry.file);
      replaced.push(entry);
    }
  } catch (error) {
    for (const { file, previous } of replaced.reverse()) {
      if (previous === null) unlinkSync(file);
      else writeFileSync(file, previous);
    }
    throw error;
  } finally {
    for (const { tmp } of staged) if (existsSync(tmp)) unlinkSync(tmp);
    closeSync(handle);
    unlinkSync(lock);
  }
}

export function pack(project, recordings, manifest) {
  const groups = Array.from({ length: count }, () => ({}));
  const manifestPath = checkedFile(dirname(project.scriptFile), "release-manifest.json");
  const hashes =
    manifest && new Map(JSON.parse(manifest).clips.map((clip) => [clip.path, clip.sha256]));
  const actual = new Map();
  for (const path of ordered(project.clips)) {
    const bytes = readFileSync(checkedFile(recordings, path));
    assertOgg(bytes, path);
    const digest = createHash("sha256").update(bytes).digest("hex");
    actual.set(path, digest);
    if (hashes && hashes.get(path) !== digest)
      throw Error("Recording changed during packaging: " + path);
    groups[groupFor(path)][path] = bytes.toString("base64");
  }
  const entries = groups.map((group, i) => [
    relative(project.root, join(project.banks, bankName(i))),
    prefix + JSON.stringify(group, null, 2) + ");\n",
  ]);
  if (!manifest) {
    const prior = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
    const scriptHash = createHash("sha256").update(readFileSync(project.scriptFile)).digest("hex");
    const sameRelease =
      prior?.provenance?.scriptSha256 === scriptHash &&
      prior.courseVersion === project.course.version &&
      prior.clips.length === actual.size &&
      prior.clips.every((c) => actual.get(c.path) === c.sha256);
    if (!sameRelease) {
      const clips = project.clips.map((c) => ({ ...c, sha256: actual.get(c.path) }));
      manifest =
        JSON.stringify(
          {
            courseId: project.course.id,
            courseVersion: project.course.version,
            provenance: {
              method: "Supplied Ogg Vorbis recordings",
              courseLicense: project.course.license,
              script: relative(project.root, project.scriptFile).split(/[/\\]/).join("/"),
              scriptSha256: scriptHash,
            },
            clips,
          },
          null,
          2,
        ) + "\n";
    }
  }
  if (manifest) entries.push([relative(project.root, manifestPath), manifest]);
  const page = packedPage(project);
  if (page) entries.push(page);
  writeSet(project.root, entries, project.banks);
}

export function unpack(project, recordings) {
  const files = new Map(),
    expected = new Set(project.clips.map((clip) => clip.path));
  for (let i = 0; i < count; i++) {
    const data = readFileSync(checkedFile(project.banks, bankName(i)), "utf8").trimEnd();
    if (!data.startsWith(prefix) || !data.endsWith(");")) throw Error("Invalid bank " + i);
    for (const [path, encoded] of Object.entries(JSON.parse(data.slice(prefix.length, -2)))) {
      if (
        !validPath(path) ||
        !expected.delete(path) ||
        groupFor(path) !== i ||
        typeof encoded !== "string"
      )
        throw Error("Unexpected bank entry: " + path);
      const bytes = Buffer.from(encoded, "base64");
      if (bytes.toString("base64") !== encoded) throw Error("Invalid audio encoding for " + path);
      assertOgg(bytes, path);
      files.set(path, bytes);
    }
  }
  if (expected.size) throw Error("Missing recording: " + [...expected].join(", "));
  writeSet(recordings, files, recordings);
}

export function runBanks(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      course: { type: "string" },
      lesson: { type: "string" },
      script: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(help);
    return;
  }
  const [action, directory] = positionals;
  if (positionals.length !== 2 || !["pack", "unpack"].includes(action)) throw Error(help);
  const project = readProject(values),
    recordings = physical(directory);
  (action === "pack" ? pack : unpack)(project, recordings);
  console.log(action + " verified " + project.clips.length + " clips.");
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  runBanks(process.argv.slice(2));
