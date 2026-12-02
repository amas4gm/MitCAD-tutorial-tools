import {setTimeout as delay} from "node:timers/promises";
import {readGuide} from "./guide-state.mjs";

async function matches(check, state) {
  const result = await check(state);
  if (typeof result !== "boolean") throw new TypeError("A live completion check must return a boolean.");
  return result;
}

// `start` sends the guide to the bound document. Supply a closure that reads that same document for `check`.
export async function startDetectableGuide({guide, check, start, signal}) {
  signal?.throwIfAborted();
  if (!guide.done) {
    if (typeof check !== "function") throw new Error("An action needs a native done condition or a read-only completion check.");
    const satisfied = await matches(check);
    signal?.throwIfAborted();
    if (satisfied) return {action: "already-satisfied"};
  }
  signal?.throwIfAborted();
  const state = await start(guide.done ? {...guide, hold: true} : guide);
  return {action: "started", state};
}

// Wait for one learner action. The caller owns the guide and decides what to teach next.
export async function waitForLearner({owner, readState, check, signal, pollMs = 400}) {
  if (!Number.isFinite(pollMs) || pollMs <= 0) throw new RangeError("Use a positive poll interval.");
  while (true) {
    signal?.throwIfAborted();
    const state = await readState(owner.document);
    signal?.throwIfAborted();
    const decision = readGuide(owner, state);
    if (decision.action === "stop") return decision;
    const held = decision.action === "verify";
    const observing = decision.action !== "reread" && state.active && !state.step.done;
    if (held && !check) return {action: "verified", state};
    if (held || observing) {
      if (!check) throw new Error("An observation step needs a read-only completion check.");
      const passed = await matches(check, state);
      signal?.throwIfAborted();
      if (passed || held) {
        const fresh = await readState(owner.document);
        signal?.throwIfAborted();
        const latest = readGuide(owner, fresh);
        if (latest.action === "stop") return latest;
        if (latest.action !== "reread") return {action: passed ? "verified" : "review", state: fresh};
      }
    }
    await delay(pollMs, undefined, {signal});
  }
}
