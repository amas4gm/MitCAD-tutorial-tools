import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export function inside(parent, child) {
  const rel = relative(parent, child);
  return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}

export function physical(path) {
  path = resolve(path);
  if (existsSync(path)) return realpathSync(path);
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error("Broken link: " + path);
  if (dirname(path) === path) throw Error("Directory root is unavailable: " + path);
  return join(physical(dirname(path)), relative(dirname(path), path));
}

export function checkedFile(folder, name) {
  const file = join(folder, name);
  if (!inside(physical(folder), physical(file))) throw Error("Path leaves its directory: " + file);
  return file;
}

export function readProject(options) {
  const root = physical(options.course || ".");
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const id = options.lesson || read(join(root, "tutorial-tools.json")).id;
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id)) throw Error("Invalid lesson ID");
  const lesson = checkedFile(root, "tutorials/" + id);
  const course = read(checkedFile(lesson, "tutorial.json"));
  if (course.id !== id) throw Error("tutorial.json id differs from the configured lesson id");
  const scriptFile = checkedFile(root, options.script || "tools/narration/script.json");
  const script = read(scriptFile);
  if (!Array.isArray(script.clips) || !script.clips.length)
    throw Error("The recording script needs a nonempty clips array");
  const paths = new Set();
  for (const clip of script.clips) {
    if (
      !clip ||
      !validPath(clip.path) ||
      paths.has(clip.path) ||
      typeof clip.text !== "string" ||
      !clip.text.trim() ||
      typeof clip.source !== "string" ||
      !clip.source.trim()
    )
      throw Error("Invalid or duplicate narration entry: " + clip?.path);
    paths.add(clip.path);
  }
  return {
    root,
    lesson,
    course,
    scriptFile,
    clips: script.clips,
    banks: checkedFile(lesson, "audio"),
  };
}

export function validPath(name) {
  return (
    typeof name === "string" &&
    /^(?:(?:welcome|retry|undo)|audio\/(?:tasks\/|feedback\/)?[a-z0-9][a-z0-9-]*)\.ogg$/.test(name)
  );
}
