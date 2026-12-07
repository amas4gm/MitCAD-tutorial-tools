import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { inside, physical, readProject, checkedFile } from "./project.mjs";
import { pack } from "./banks.mjs";

const help = `Usage: node audio/render.mjs --course <course-root> --cache <external-model-cache> --out <external-work-directory>
  [--lesson <id>] [--script <course-relative JSON>] [--ffmpeg <executable>] [--download] [--pack] [--rerender]
Read tutorial-tools.json for the lesson id; read tools/narration/script.json for utterances.
The first model fetch needs --download. Without it, use cached models offline. Add --pack after listening
to update the lesson's eight audio banks and the release manifest beside its narration script.
A clip whose text is unchanged keeps the committed recording from the course's last commit, so only new or
edited text is voiced and the Git diff names only those clips, on any machine. --rerender voices every clip.`;
const { values } = parseArgs({
  options: {
    course: { type: "string" },
    lesson: { type: "string" },
    script: { type: "string" },
    cache: { type: "string" },
    out: { type: "string" },
    ffmpeg: { type: "string", default: "ffmpeg" },
    download: { type: "boolean", default: false },
    pack: { type: "boolean", default: false },
    rerender: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help) {
  console.log(help);
  process.exit(0);
}
if (!values.cache || !values.out) throw Error(help);

const project = readProject(values);
const cache = physical(values.cache),
  work = physical(values.out);
const toolkit = physical(fileURLToPath(new URL("../", import.meta.url)));
if (
  [project.root, toolkit].some((root) =>
    [cache, work].some((dir) => inside(root, dir) || inside(dir, root)),
  ) ||
  inside(work, cache) ||
  inside(cache, work)
)
  throw Error("Choose separate cache and render directories outside the toolkit and course.");
mkdirSync(work, { recursive: true });
const { env } = await import("@huggingface/transformers");
const { KokoroTTS } = await import("kokoro-js");
env.cacheDir = cache;
env.localModelPath = cache;
env.allowRemoteModels = values.download;
const modelRevision = "1939ad2a8e416c0acfeecc08a694d14ef25f2231";
env.remotePathTemplate = "{model}/resolve/" + modelRevision + "/";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hashFile = (file) => sha(readFileSync(file));
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

function writeAtomic(file, bytes) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = file + "." + process.pid + ".tmp";
  writeFileSync(temp, bytes);
  renameSync(temp, file);
}

function execute(command, args, cwd) {
  const run = spawnSync(command, args, { cwd, encoding: "utf8", windowsHide: true });
  if (run.error) throw run.error;
  if (run.status !== 0) throw Error(command + " failed: " + run.stderr);
  return run.stdout;
}

const ffmpegVersion = execute(values.ffmpeg, ["-version"]).split(/\r?\n/)[0];
const rules = {
  maxChars: 240,
  chunking: "sentence groups, then words",
  rate: 24000,
  channels: 1,
  codec: "libvorbis",
  quality: 2,
  bitexact: true,
  version: 2,
};
const { scriptFile, clips: script } = project;
const scriptChecksum = hashFile(scriptFile);

function splitText(text) {
  const groups = [];
  let current = "";
  function append(piece) {
    if (piece.length > rules.maxChars)
      throw Error("A single pronunciation token is too long. Split it into spoken words.");
    if (current && current.length + 1 + piece.length > rules.maxChars) {
      groups.push(current);
      current = "";
    }
    current += (current ? " " : "") + piece;
  }
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)) {
    const sentence = segment.trim();
    if (sentence.length <= rules.maxChars) append(sentence);
    else sentence.split(/\s+/).forEach(append);
  }
  if (current) groups.push(current);
  return groups;
}

const model = "onnx-community/Kokoro-82M-v1.0-ONNX",
  voice = "af_heart",
  dtype = "q8",
  speed = 1;
console.log("Loading " + model + " on CPU");
const tts = await KokoroTTS.from_pretrained(model, { dtype, device: "cpu" });
const packageRoot = resolve(dirname(fileURLToPath(import.meta.resolve("kokoro-js"))), "..");
const modelRoot = join(cache, model);
const assets = Object.fromEntries(
  ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"].map(
    (name) => [name, hashFile(join(modelRoot, name))],
  ),
);
assets["af_heart.bin"] = hashFile(join(packageRoot, "voices", "af_heart.bin"));
const locked = json(new URL("./model-lock.json", import.meta.url));
for (const [file, hash] of Object.entries(locked)) {
  if (assets[file] !== hash)
    throw Error(
      "Unexpected model asset checksum for " +
        file +
        ". Restore the pinned files before rendering.",
    );
}
const engine = {
  package: "kokoro-js",
  version: json(join(packageRoot, "package.json")).version,
  packageLockSha256: hashFile(new URL("./package-lock.json", import.meta.url)),
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  model,
  modelRevision,
  voice,
  dtype,
  device: "cpu",
  speed,
  assets,
};
// The released clips: the course's committed manifest and banks. Reusing them
// keeps unchanged narration byte-for-byte, however this machine's Node or
// FFmpeg differ from the machine that voiced the release.
function released() {
  if (values.rerender) return new Map();
  const git = (...args) => spawnSync("git", ["-C", project.root, ...args], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 30 });
  const show = (file) => {
    const run = git("show", "HEAD:" + relative(project.root, file).split(/[/\\]/).join("/"));
    return run.status === 0 ? run.stdout : null;
  };
  const prior = show(join(dirname(scriptFile), "release-manifest.json"));
  if (!prior) return new Map();
  const manifest = JSON.parse(prior);
  const voiceKeys = ["package", "version", "model", "modelRevision", "voice", "dtype", "speed"];
  if (!manifest.engine || voiceKeys.some((key) => manifest.engine[key] !== engine[key]) ||
      JSON.stringify(manifest.engine.assets) !== JSON.stringify(engine.assets) ||
      manifest.encoding?.codec !== rules.codec || manifest.encoding?.quality !== rules.quality ||
      manifest.encoding?.rate !== rules.rate) {
    console.log("The committed narration used another voice or encoding; voicing every clip.");
    return new Map();
  }
  const bytes = new Map();
  for (let i = 0; i < 8; i++) {
    const bank = show(join(project.banks, "voices-" + i + ".js"))?.trimEnd();
    const start = "Object.assign(window.lessonRecordings ??= {}, ";
    if (!bank?.startsWith(start) || !bank.endsWith(");")) continue;
    for (const [path, data] of Object.entries(JSON.parse(bank.slice(start.length, -2)))) bytes.set(path, Buffer.from(data, "base64"));
  }
  const kept = new Map();
  for (const clip of manifest.clips) {
    const audio = bytes.get(clip.path);
    if (audio && sha(audio) === clip.sha256) kept.set(clip.path, { clip, audio,
      renderedWith: clip.renderedWith || { node: manifest.engine.node, ffmpegVersion: manifest.encoding.ffmpegVersion } });
  }
  return kept;
}
const keep = released();
let voiced = 0;
const recordings = join(work, "recordings");
const result = [];
for (const [i, clip] of script.entries()) {
  const chunks = splitText(clip.text);
  const previous = keep.get(clip.path);
  if (previous && previous.clip.text === clip.text) {
    writeAtomic(checkedFile(recordings, clip.path), previous.audio);
    const { sha256, seconds, chunks: count, renderKey } = previous.clip;
    // Name the Node and FFmpeg that voiced a kept clip only where they
    // differ from this run's, so the manifest doesn't churn between renders.
    const same = previous.renderedWith.node === engine.node && previous.renderedWith.ffmpegVersion === ffmpegVersion;
    result.push({ ...clip, sha256, seconds, chunks: count, renderKey, ...(same ? {} : { renderedWith: previous.renderedWith }) });
    console.log(i + 1 + "/" + script.length + " " + clip.path + " kept from the last commit");
    continue;
  }
  voiced++;
  const key = sha(JSON.stringify({ text: clip.text, chunks, engine, rules, ffmpegVersion }));
  const folder = checkedFile(work, join("chunks", clip.path.slice(0, -4), key));
  const receipt = join(folder, "encoded.json"),
    output = checkedFile(recordings, clip.path);
  let entry = existsSync(receipt) ? json(receipt) : null;
  if (!entry || !existsSync(output) || hashFile(output) !== entry.sha256) {
    mkdirSync(folder, { recursive: true });
    let samples = 0;
    const names = [];
    for (const [j, text] of chunks.entries()) {
      const name = String(j + 1).padStart(3, "0") + ".wav";
      const file = join(folder, name),
        infoPath = file + ".json";
      let info = existsSync(infoPath) ? json(infoPath) : null;
      if (!info || !existsSync(file) || hashFile(file) !== info.sha256) {
        const audio = await tts.generate(text, { voice, speed });
        if (audio.sampling_rate !== rules.rate || !audio.audio.length)
          throw Error("Unexpected Kokoro output for " + clip.path);
        const tempWav = file + "." + process.pid + ".wav";
        await audio.save(tempWav);
        info = { samples: audio.audio.length, sha256: hashFile(tempWav) };
        renameSync(tempWav, file);
        writeAtomic(infoPath, JSON.stringify(info));
      }
      names.push(name);
      samples += info.samples;
    }
    const list = join(folder, "concat.txt");
    writeAtomic(list, names.map((name) => "file '" + name + "'").join("\n") + "\n");
    mkdirSync(dirname(output), { recursive: true });
    const temp = output + "." + process.pid + ".tmp";
    execute(
      values.ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "concat",
        "-safe",
        "1",
        "-i",
        "concat.txt",
        "-map",
        "0:a:0",
        "-fflags",
        "+bitexact",
        "-flags:a",
        "+bitexact",
        "-map_metadata",
        "-1",
        "-ac",
        "1",
        "-ar",
        "24000",
        "-c:a",
        "libvorbis",
        "-q:a",
        "2",
        "-f",
        "ogg",
        temp,
      ],
      folder,
    );
    execute(values.ffmpeg, ["-v", "error", "-xerror", "-i", temp, "-f", "null", "-"]);
    renameSync(temp, output);
    entry = {
      sha256: hashFile(output),
      seconds: Number((samples / rules.rate).toFixed(4)),
      chunks: names.length,
    };
    writeAtomic(receipt, JSON.stringify(entry));
  }
  result.push({ ...clip, ...entry, renderKey: key });
  console.log(i + 1 + "/" + script.length + " " + clip.path + " " + entry.seconds + "s");
}
const manifest = {
  courseId: project.course.id,
  courseVersion: project.course.version,
  engine,
  encoding: { ...rules, ffmpegVersion },
  provenance: {
    script: relative(project.root, scriptFile).split(/[/\\]/).join("/"),
    scriptSha256: scriptChecksum,
    modelPage: "https://huggingface.co/" + model + "/tree/" + modelRevision,
    originalModel: "https://huggingface.co/hexgrad/Kokoro-82M",
    voiceAsset: "https://unpkg.com/kokoro-js@1.2.1/voices/af_heart.bin",
    voiceSha256: assets["af_heart.bin"],
    voiceTable: "https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md",
    courseLicense: project.course.license,
    voiceProvenance:
      "Published stock af_heart voice asset supplied by kokoro-js 1.2.1. Local CPU synthesis.",
  },
  clips: result,
};
const data = JSON.stringify(manifest, null, 2) + "\n";
writeAtomic(join(work, "release-manifest.json"), data);
if (values.pack) {
  if (hashFile(scriptFile) !== scriptChecksum)
    throw Error("Script changed during rendering; rerun to build the edited clips.");
  pack(project, recordings, data);
}
console.log(voiced + " clips voiced, " + (result.length - voiced) + " kept from the last commit.");
console.log(
  "Verified " + result.length + " recordings" + (values.pack ? " and packed the lesson." : "."),
);
