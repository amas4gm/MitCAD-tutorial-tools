import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {readGuide} from "./guide-state.mjs";
import {startDetectableGuide, waitForLearner} from "./wait-for-learner.mjs";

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

test("a model-only action is detected between messages on the intended occurrence", async () => {
  const guide = {id:owner.id, text:"Ground the base.", target:{browser:"Base:1"}};
  const samples = [false, false, true];
  const check = () => [{uid:"other",grounded:true},{uid:"base",grounded:samples.shift()}]
    .some(item => item.uid === "base" && item.grounded);
  const state = {...active, step:guide};
  const started = await startDetectableGuide({guide, check, start:() => state});
  assert.equal(started.action,"started");
  const result = await waitForLearner({owner,readState:() => state,check,pollMs:1});
  assert.equal(result.action,"verified");
  assert.equal(samples.length,0);
});

test("an unobservable, unreadable or already satisfied model action never reaches the learner", async () => {
  const args = {guide:{id:owner.id,target:{browser:"Base:1"}},start:() => assert.fail("guide shown")};
  await assert.rejects(startDetectableGuide(args),/native done condition/);
  await assert.rejects(startDetectableGuide({...args,check:() => undefined}),/boolean/);
  await assert.rejects(startDetectableGuide({...args,check:() => {throw Error("missing property")}}),/missing property/);
  assert.deepEqual(await startDetectableGuide({...args,check:() => true}),{action:"already-satisfied"});
});

test("held native actions verify once and a wrong model result needs review", async () => {
  const guide = {id:owner.id,done:{pick:"component"}};
  const held = {...active,active:false,holding:true,step:guide};
  const started = await startDetectableGuide({guide,start:step => {assert.equal(step.hold,true); return held;}});
  assert.equal(started.action,"started");
  assert.equal((await waitForLearner({owner,readState:() => held})).action,"verified");
  assert.equal((await waitForLearner({owner,readState:() => held,check:() => false})).action,"review");
});

test("a replaced guide or interrupted wait cannot pass a model check", async () => {
  const snapshots = [active,{...active, sequence:5}];
  assert.deepEqual(await waitForLearner({owner,readState:() => snapshots.shift(),check:() => true}),{action:"stop",reason:"replaced"});
  const control = new AbortController();
  const wait = waitForLearner({owner,readState:() => active,check:() => {control.abort();return true;},signal:control.signal});
  await assert.rejects(wait,{name:"AbortError"});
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
