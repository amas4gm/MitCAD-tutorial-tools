import { test } from "node:test";
import assert from "node:assert/strict";
import { recoveryProblems } from "../bin/check-recovery.mjs";

test("check every input recovery destination on the final step array", () => {
  for (const key of ["pointStep","toolStep","cancelledStep"]) {
    assert.match(recoveryProblems([{id:"plane",lostInput:{[key]:"missing"}}])[0],new RegExp(key));
  }
});

test("validate the resulting panel step after all option objects are merged", () => {
  const open = {id:"open"};
  const panel = {id:"commit",panelSetup:{command:"solid.extrude"},target:{panel_button:"ok"},
    done:{command:"solid.extrude"},test:"volume"};
  const options = {commitsPanel:true,undoOnFailure:{id:"unwind",returnTo:"open",instruction:"Click Undo."}};
  assert.deepEqual(recoveryProblems([open,{...panel,...options}]),[]);
  assert.match(recoveryProblems([open,{...panel,commitsPanel:true}])[0],/undoOnFailure/);
  assert.match(recoveryProblems([{...panel,...options}])[0],/returnTo/);
});

test("a point guard with Undo must first distinguish a pending point", () => {
  const step = {id:"rim",done:{point:"grid"},undoOnFailure:{id:"undo",returnTo:"rim",instruction:"Undo."}};
  assert.match(recoveryProblems([step])[0],/unfinished point/);
  assert.deepEqual(recoveryProblems([{...step,cancelIfEmpty:{id:"stop",returnTo:"rim",
    instruction:"Press Esc.",detect:async () => true}}]),[]);
});
