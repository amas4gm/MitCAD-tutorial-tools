// Run from a lesson's own checks, after merging step options. This accepts
// data the author has already loaded. It does not execute lesson files.
export function recoveryProblems(steps) {
  const ids = new Set(steps.map(step => step.id));
  const problems = [];
  for (const step of steps) {
    const fail = reason => problems.push(step.id + ": " + reason);
    if (step.panelSetup) {
      if (!step.undoOnFailure) fail("a wrong commit needs undoOnFailure");
      if (!step.test) fail("check the model after OK");
      if (step.target?.panel_button !== "ok" || step.done?.command !== step.panelSetup.command)
        fail("target OK and wait for the panel command to finish");
    }
    for (const key of ["toolStep","pointStep","cancelledStep"]) {
      const target = step.lostInput?.[key];
      if (target && !ids.has(target)) fail("unknown " + key + " " + target);
    }
    if (step.keepsSelection && !ids.has(step.keepsSelection))
      fail("unknown pick step " + step.keepsSelection);
    for (const key of ["undoOnFailure","undoUnexpected","cancelIfEmpty"]) {
      const rule = step[key];
      if (!rule) continue;
      if (!ids.has(rule.returnTo)) fail(key + " has no valid returnTo");
      if (!rule.instruction || !rule.id) fail(key + " needs a guide id and instruction");
      if (key !== "undoOnFailure" && typeof rule.detect !== "function") fail(key + " needs detect(api)");
    }
    if (step.done?.point && step.undoOnFailure && !step.cancelIfEmpty)
      fail("check for an unfinished point before suggesting Undo");
    if (step.repeatInput && typeof step.repeatInput.destination !== "function")
      fail("repeatInput needs destination(api)");
    if (step.requiresTool && (!step.requiresTool.command || !step.requiresTool.text))
      fail("requiresTool needs its command and instructions");
  }
  return problems;
}
