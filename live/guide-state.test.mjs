import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {readGuide} from "./guide-state.mjs";

const owner = {document:"example-tab", id:"circle-center", sequence:4};
const active = {document:owner.document, step:{id:owner.id}, sequence:4, active:true, holding:false};
const event = (name, extra={}) => ({event:name, step:owner.id, sequence:4, ...extra});
const observe = patch => readGuide(owner, {...active, ...patch});

test("scope, stale events, replacements and disappearing holds", () => {
  assert.equal(observe({document:"other-tab"}).action, "reread");
  assert.equal(observe({sequence:3}).action, "reread");
  assert.equal(observe({active:false,holding:undefined}).action, "reread");
  assert.equal(observe({sequence:5}).action, "stop");
  assert.equal(observe({step:{id:"other-guide"}}).action, "stop");
  assert.equal(observe({last_event:event("step_done",{sequence:3})}).action, "wait");
  assert.deepEqual(observe({active:false,last_event:event("step_left",{reason:"escape"})}), {action:"stop",reason:"escape"});
  assert.equal(observe({active:false,last_event:event("step_done")}).reason, "released");
});

test("verification survives a missed event during hold; wrong input stays active", () => {
  assert.equal(observe({last_event:event("mismatch",{got:{point:"grid"}})}).action, "hint");
  assert.equal(observe({target_shown:false}).action, "locate");
  assert.deepEqual(observe({active:false,holding:true,last_event:event("refused")}), {action:"verify",evidence:null});
  assert.deepEqual(observe({active:false,holding:true,last_event:event("step_done",{done:{point:"origin"}})}),
    {action:"verify",evidence:{point:"origin"}});
});

for (const name of ["circle","airplane"]) {
  test(`${name} contains text-only native guide steps`, () => {
    const plan = JSON.parse(readFileSync(new URL(`./${name}.json`,import.meta.url),"utf8"));
    const ids = new Set();
    for (const {guide, check, review} of plan.steps) {
      assert(guide.id && !ids.has(guide.id));
      ids.add(guide.id);
      assert(guide.text.length > 0 && guide.text.length <= 400 && review);
      assert.equal(Object.keys(guide.target).length,1);
      assert.equal(guide.hold,true);
      assert(guide.done || check, "An observation needs an explicit check");
    }
  });
}
