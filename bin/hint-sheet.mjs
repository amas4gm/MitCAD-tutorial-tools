#!/usr/bin/env node
// Render every input demonstration in runtime/hints.js to one SVG sheet, so a
// reviewer can look at the mouse, touchpad and key pictures without MITCAD.
// Usage: node bin/hint-sheet.mjs <out.svg>   (then open the SVG in a browser)
import {readFileSync, writeFileSync} from "node:fs";
import {createContext, runInContext} from "node:vm";

const out = process.argv[2];
if (!out) { console.error("Usage: node bin/hint-sheet.mjs <out.svg>"); process.exit(2); }
const page = createContext({TextEncoder, btoa, matchMedia: () => ({matches: false})});
page.window = page;
runInContext(readFileSync(new URL("../runtime/hints.js", import.meta.url), "utf8"), page);

// Windows defaults; the learner's own settings may differ.
const cad = {
  async shortcut(command) {
    return {command, platform: "windows", shortcuts: command === "view.fit" ? [{keys: [{key: "F6", modifiers: []}]}] : []};
  },
  async navigation() {
    return {platform: "windows",
      mouse: {orbit: [{input: "middle", modifiers: ["shift"]}], pan: [{input: "middle"}], zoom: [{input: "wheel"}]},
      trackpad: {orbit: [{input: "slide", fingers: 2}], pan: [{input: "slide", fingers: 2, modifiers: ["shift"]}],
        zoom: [{input: "pinch", fingers: 2}]}};
  }
};
const cases = [];
for (const device of ["mouse", "trackpad"]) {
  cases.push([device + " click", {text: "Click.", target: {command: "x"}}, device]);
  for (const navigate of ["orbit", "pan", "zoom"]) cases.push([device + " " + navigate, {text: navigate, navigate}, device]);
}
cases.push(["keys", {text: "Fit.", target: {command: "view.fit"}, hintKind: "keys"}, "mouse"]);
cases.push(["Esc", {text: "Press Esc.", keys: ["Esc"], target: {view: true}}, "mouse"]);

const escape = text => text.replace(/[<&]/g, c => c === "<" ? "&lt;" : "&amp;");
let rows = "", y = 0, width = 0;
for (const [name, step, device] of cases) {
  const {demo} = await page.LessonHints.prepare(cad, step, device);
  const frames = demo?.frames || [];
  rows += `<text x="6" y="${y + 52}" font-family="sans-serif" font-size="13">${escape(name)}</text>`;
  frames.forEach((frame, i) => {
    const x = 120 + i * 170;
    rows += `<rect x="${x}" y="${y}" width="160" height="98" fill="#888"/><image x="${x}" y="${y}" width="160" height="98" href="${frame.image}"/>`;
    width = Math.max(width, x + 166);
  });
  y += 104;
}
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${y}"><rect width="${width}" height="${y}" fill="#ddd"/>${rows}</svg>`);
console.log(`${cases.length} demonstrations written to ${out}`);
