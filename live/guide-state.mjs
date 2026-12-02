// Input to this helper is the structured result of ui_guide(state) called
// with the session's explicit document handle. It never calls the app.
export function readGuide(owner, state) {
  if (!owner?.document || !owner.id || !Number.isSafeInteger(owner.sequence)) {
    throw new TypeError("A live guide needs a document, step ID and sequence.");
  }
  if (!state || state.document !== owner.document || !Number.isSafeInteger(state.sequence)) {
    return {action: "reread"};
  }
  if (state.sequence < owner.sequence) return {action: "reread"};
  if (state.sequence !== owner.sequence || state.step?.id !== owner.id) {
    return {action: "stop", reason: "replaced"};
  }
  if (typeof state.active !== "boolean" || typeof state.holding !== "boolean" || (state.active && state.holding)) {
    return {action: "reread"};
  }

  const last = state.last_event;
  const event = last?.step === owner.id && last.sequence === owner.sequence ? last : null;
  if (!state.active && !state.holding) {
    return {action: "stop", reason: event?.event === "step_left" ? event.reason : "released"};
  }
  if (state.holding) {
    // A later refusal during the hold can overwrite last_event. MITCAD sets
    // holding only after the owner step completes. Verify its model result.
    return {action: "verify", evidence: event?.event === "step_done" ? event.done : null};
  }
  if (event && ["refused", "held", "mismatch"].includes(event.event)) {
    return {action: "hint", event};
  }
  if (state.target_shown === false) return {action: "locate"};
  return {action: "wait"};
}
