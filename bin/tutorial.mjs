#!/usr/bin/env node
import {execFileSync} from "node:child_process";
import {createHash, randomUUID} from "node:crypto";
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from "node:fs";
import {basename, dirname, join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {parseArgs} from "node:util";

const toolkit = fileURLToPath(new URL("../", import.meta.url));
const repository = "https://github.com/amas4gm/MitCAD-tutorial-tools.git";
const safeId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const usage = `node bin/tutorial.mjs init <course-directory> --id <lesson-id> --title "<lesson title>"
node bin/tutorial.mjs sync <course-directory> [--update]
node bin/tutorial.mjs check <course-directory>

Run from a Git checkout of the toolkit. init creates a standalone course.
sync restores its bundled runtime from the pinned checkout. --update adopts
the current checkout. check reads the package and reports drift without writing.`;

function git(...args) {
  return execFileSync("git", ["-C",toolkit,...args], {encoding:"utf8",windowsHide:true}).trim();
}
function readJson(path) { return JSON.parse(readFileSync(path,"utf8")); }
function json(value) { return JSON.stringify(value,null,2)+"\n"; }
function write(path, data) {
  mkdirSync(dirname(path),{recursive:true});
  const temp = path+"."+randomUUID()+".tmp";
  try { writeFileSync(temp,data); renameSync(temp,path); }
  finally { if (existsSync(temp)) rmSync(temp); }
}
function listFiles(directory, prefix = "") {
  if (!existsSync(directory)) return [];
  if (!lstatSync(directory).isDirectory()) throw Error("Expected a directory: "+directory);
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry => {
    const name = prefix+entry.name;
    if (entry.isDirectory()) return listFiles(join(directory,entry.name),name+"/");
    if (!entry.isFile()) throw Error("Expected a regular file: "+name);
    return [name];
  }).sort();
}
function sourceAssets() {
  const directory = join(toolkit,"runtime");
  const assets = Object.fromEntries(listFiles(directory).map(name=>[
    name,execFileSync("git",["-C",toolkit,"show","HEAD:runtime/"+name],{windowsHide:true})
  ]));
  if (!assets["lesson.js"] || !assets["lesson.css"] || !assets["hints.js"]) throw Error("Incomplete toolkit runtime.");
  return assets;
}
function digest(bytes) { return createHash("sha256").update(bytes).digest("hex"); }
function checkFolder(root, id) {
  if (!safeId.test(id)) throw Error("Use a lower-case lesson id containing letters, digits and single hyphens.");
  const folder = join(root,"tutorials",id);
  for (const part of [root,join(root,"tutorials"),folder,join(folder,"runtime")]) {
    if (existsSync(part) && !lstatSync(part).isDirectory()) throw Error("Expected a course directory: "+part);
  }
  return folder;
}
function lessonPage(folder, id, assets) {
  const manifest = readJson(join(folder,"tutorial.json"));
  if (manifest.id !== id) throw Error("tutorial.json and tutorial-tools.json must identify the same lesson.");
  const entry = manifest.start || "index.html";
  if (!/^[\w.-]+\.html$/.test(entry)) throw Error("Expected a local HTML entry page in the tutorial directory.");
  const page = readFileSync(join(folder,entry),"utf8");
  const resources = [...page.matchAll(/(?:<script\b[^>]*?\bsrc|<link\b[^>]*?\bhref)\s*=\s*["']([^"']+)["']/gi)].map(m=>m[1]);
  for (const resource of resources) {
    const available = resource.startsWith("runtime/") ? Object.hasOwn(assets,resource.slice(8)) : existsSync(join(folder,resource));
    if (!/^[\w./-]+$/.test(resource) || resource.startsWith("/") || resource.split("/").includes("..") || !available) {
      throw Error("Missing or external tutorial resource: "+resource);
    }
  }
  for (const required of ["runtime/lesson.css","runtime/glossary.js","runtime/shell.js","runtime/hints.js","runtime/lesson.js"]) {
    if (!resources.includes(required)) throw Error("The page must load "+required);
  }
  return styleNotes(folder,page);
}
// Course styling is allowed (docs/style.md, Visual style), so these are
// warnings for the author and reviewer, never failures.
const namedColours = "aqua|beige|black|blue|brown|crimson|cyan|fuchsia|gold|gray|green|grey|indigo|ivory|lavender|lime|magenta|maroon|navy|olive|orange|pink|purple|red|salmon|silver|tan|teal|tomato|turquoise|violet|white|yellow";
function styleNotes(folder, page) {
  const notes = [];
  const markup = page.replace(/<!--[\s\S]*?-->/g,"");
  if (/<style\b/i.test(markup)) notes.push("the page has a <style> block: move course styling to course.css");
  if (/<[a-z][^<>]*\sstyle\s*=/i.test(markup)) notes.push("the page has a style attribute: move course styling to course.css");
  const sheets = [...markup.matchAll(/<link\b[^>]*?\bhref\s*=\s*["']([^"']+\.css)["']/gi)].map(m=>m[1]);
  for (const sheet of sheets.filter(name=>name!=="runtime/lesson.css")) {
    if (sheets.indexOf(sheet) < sheets.indexOf("runtime/lesson.css")) notes.push(sheet+" loads before runtime/lesson.css: load course styling after it");
    const css = readFileSync(join(folder,sheet),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
    const rules = (css.match(/\{/g) || []).length;
    notes.push("course adds "+rules+" style rule"+(rules===1?"":"s")+" in "+sheet+": list them in the review notes");
    const values = [...css.matchAll(/:([^;{}]+)/g)].map(m=>m[1].replace(/var\([^()]*\)/g,"")).join(";");
    const literal = values.match(new RegExp(String.raw`#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:`+namedColours+")\\b","gi"));
    if (literal) notes.push(sheet+" uses literal colours ("+[...new Set(literal.map(v=>v.toLowerCase()))].join(", ")+"): use the shared colour variables so the theme can change");
  }
  for (const name of listFiles(folder).filter(name=>!name.startsWith("runtime/") && /\.(png|webp)$/i.test(name))) {
    if (hasAlpha(readFileSync(join(folder,name)))) notes.push(name+" has transparency: use an opaque image that reads well on light and dark themes");
  }
  return notes;
}
function hasAlpha(bytes) {
  if (bytes.subarray(1,4).toString("latin1")==="PNG") {
    if ([4,6].includes(bytes[25])) return true;
    return bytes.includes(Buffer.from("tRNS","latin1"));
  }
  if (bytes.subarray(0,4).toString("latin1")==="RIFF" && bytes.subarray(12,16).toString("latin1")==="VP8X") return Boolean(bytes[20] & 0x10);
  return false;
}
function makeCourse(root,id,title) {
  if (!title?.trim() || !id) throw Error("init requires --id and --title.");
  const folder = checkFolder(root,id);
  if (existsSync(root) && readdirSync(root).some(name=>name!==".git")) throw Error("Choose a new or empty course directory.");
  mkdirSync(folder,{recursive:true});
  const manifest = {id,title,language:"en",version:"0.1.0",min_mitcad:"0.85.0",license:"CC0-1.0",level:"beginner",start:"index.html"};
  write(join(root,"mitcad-tutorials.json"),json({format:"mitcad-tutorials",version:1,name:title,description:"A guided MITCAD lesson."}));
  write(join(root,".gitattributes"),"tutorials/*/runtime/** text eol=lf\n");
  write(join(root,".gitignore"),".agents/skills/author-mitcad-tutorials\n");
  write(join(folder,"tutorial.json"),json(manifest));
  const legal = readFileSync(join(toolkit,"LICENSE"),"utf8").split("Creative Commons Legal Code").pop();
  write(join(root,"LICENSE"),"CC0 1.0 Universal\n\nCreative Commons Legal Code"+legal);
  for (const name of listFiles(join(toolkit,"starter"))) {
    const template = readFileSync(join(toolkit,"starter",name),"utf8");
    const escapeHtml = text=>text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
    const fields = {TITLE:title,ID:id};
    const filled = name.endsWith(".js")
      ? template.replace(/"\{\{COURSE_(TITLE|ID)\}\}"/g,(_,key)=>JSON.stringify(fields[key]))
      : template.replace(/\{\{COURSE_(TITLE|ID)\}\}/g,(_,key)=>escapeHtml(fields[key]));
    write(join(folder,name),filled);
  }
}
function run() {
  const {positionals:[command,directory,...extra],values} = parseArgs({allowPositionals:true,options:{
    id:{type:"string"},title:{type:"string"},update:{type:"boolean"},help:{type:"boolean",short:"h"}
  }});
  if (values.help || !command) { console.log(usage); return; }
  if (!["init","sync","check"].includes(command) || !directory || extra.length || (values.update && command!=="sync")) throw Error(usage);
  const root = resolve(directory), pinPath = join(root,"tutorial-tools.json");
  const revision = git("rev-parse","--verify","HEAD");
  const dirty = git("status","--porcelain","--untracked-files=all","--","runtime","starter");
  if (dirty) throw Error("Commit changes under runtime/ and starter/ before pinning or checking a course.");
  const assets = sourceAssets();
  const pin = command === "init" ? {id:values.id} : readJson(pinPath);
  if (command!=="init" && !values.update && (pin.toolkit!==repository || pin.revision!==revision)) {
    throw Error("Check out the toolkit revision in tutorial-tools.json ("+pin.revision+"), or run sync --update to adopt this checkout.");
  }
  if (typeof pin.id !== "string") throw Error("Missing lesson id.");
  const folder = checkFolder(root,pin.id);
  if (command === "init") makeCourse(root,pin.id,values.title);
  const notes = lessonPage(folder,pin.id,assets);
  const target = join(folder,"runtime");
  const old = listFiles(target);
  // Only remove a previously generated file when its original digest still matches.
  for (const name of old.filter(name=>!Object.hasOwn(assets,name))) {
    if (command === "check" || !values.update || digest(readFileSync(join(target,name)))!==pin.assets?.[name])
      throw Error("Unexpected file in generated runtime: "+name);
  }
  const hashes = Object.fromEntries(Object.entries(assets).map(([name,bytes])=>[name,digest(bytes)]));
  if (command === "check") {
    for (const [name,hash] of Object.entries(hashes)) {
      const path = join(target,name);
      if (!existsSync(path) || digest(readFileSync(path))!==hash || pin.assets?.[name]!==hash) throw Error("Runtime differs from its pin: "+name);
    }
    if (Object.keys(pin.assets).length!==Object.keys(hashes).length) throw Error("Stale runtime inventory in tutorial-tools.json.");
  } else {
    for (const name of old.filter(name=>!Object.hasOwn(assets,name))) rmSync(join(target,name));
    for (const [name,bytes] of Object.entries(assets)) write(join(target,name),bytes);
    write(pinPath,json({id:pin.id,toolkit:repository,revision,assets:hashes}));
  }
  console.log(basename(root)+": "+Object.keys(assets).length+" shared runtime files verified at "+revision+".");
  for (const note of notes) console.warn("warning: "+note);
}
try { run(); } catch (error) { console.error(error.message); process.exitCode=1; }
