# Teach a live lesson

MITCAD can outline a real control, wait for the learner to use it and report what happened to a connected assistant. Start with the six-step circle. The airplane lesson turns a four-line sketch into a desk token, with an option to finish at the flat outline.

MITCAD draws the native outline and the plain-text callout, which supports up to 400 characters. This live format uses the chat for instruction, review and questions. Packaged tutorial pages own their theme, audio, centered presentations and animated input demonstrations. The live guide has no published controls for those page features. [Guide API and page bridge](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/tutorials.md#the-bridge)

| Lesson | Learner's result |
| --- | --- |
| [Sketch a circle](circle.json) | A circle centered at the origin, with a measured radius |
| [Airplane desk token](airplane.json) | A closed airplane silhouette or a 3 mm thick solid |

### Start in MITCAD

Open a new empty design, then **View › Chat**. Select a configured assistant. Paste the prompt below followed by the complete contents of one lesson JSON file in the same message. The in-app agent has access to the design and the MITCAD tools. Pasting the recipe gives it the teaching material directly. You can also use the prompt and recipe in the chat of an external assistant connected to MITCAD.

```text
Teach me the attached lesson interactively. I do the modeling. Start by asking about my goal, input device and experience. Explain what we will make in one sentence. Use plain text and one small action per guide. Adapt the plan to my answers.

Read the current document and guide. Use only the chosen document and leave any existing guide alone. Before you give me an action, make sure you can observe its exact result and can keep watching for it. Use a native done event or a tested read-only check on the intended entity. Rewrite an action you cannot detect. Treat an already satisfied condition as a starting fact. Start one native guide with a unique ID and record the document and returned sequence.

Watch while I work and show the next instruction as soon as you verify my action. Include a short explanation of what my last action accomplished. If I miss the target, give one concrete hint and keep the step active. If I ask a question, answer it at the current step. Check the geometry I created with read-only queries. Finish with what I actually made.

For all model and UI actions, point me to the named control and wait. Never run a command, select geometry, type, click, move the camera or create a shape for me. Confirm my input device before giving gesture advice. If my settings are unknown, use the named control and ask what I see. On Stop, Leave Tutorial, replacement of the guide or loss of the document, stop teaching. Release only your own active guide or hold with ui_guide(action="end"). If the connection drops, tell me where Leave Tutorial is.
```

Keep the conversation available for questions such as “Why this plane?” A live client watches the practice document between chat turns. With a turn-based host, attach an attended desktop watcher before starting the lesson. If the host cannot monitor between turns, explain that limitation before offering a live session. [MITCAD chat messages](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/ai-chat.md#messages)

### Connect to the learner’s open desktop

If an external assistant reports `Transport closed`, its MCP client can attach to the running desktop through the CLI bundled with MITCAD. Run `mitcad-cli mcp --list-instances` on the learner’s machine. Match the instance to the intended window, then use `mitcad-cli mcp --connect --instance <id>` as the client’s stdio server. On Windows, use `mitcad-cli.exe` from the installation’s `bin` directory. `--workspace` opens a headless session. The learner sees guides in the connected desktop window. [MITCAD desktop connections](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/mcp.md)

Once connected, use `document_list` to identify the design. If the learner asked for a new design, call `document_new` once and keep its returned handle. On reconnect, match the instance and handle before reading the current guide. A document name alone can match multiple tabs.

### Drive a guide from an agent

1. Use `document_list` and bind an explicit document handle. Read `ui_state` and pending model comments. If the document differs from the recipe's starting conditions, explain what is open and let the learner choose a fresh document or adapt the lesson. Check `ui_guide({"action":"state","document":…})` before starting. An existing active guide or hold belongs to its current session.
2. Give each action a detector on the connected build. Use a native `done` with `hold:true`, or test a read-only predicate on the specific occurrence, geometry or input. For example, read the intended occurrence’s `grounded` flag before asking for Ground, and advance when it changes to `true`. A menu-opening instruction can be part of that edit. It only merits its own step when the menu opening itself is detectable. Skip an action that is already satisfied or teach it through a different observable action.
3. Start just the current `guide` and record its document, session-prefixed ID and returned sequence. Subscribe to `mitcad://ui-guide` for native changes when supported. A model edit can leave an active guide without a new event. Use the [live watcher](wait-for-learner.mjs) to check that edit while the learner works. A resource notification or polling tick triggers a read. Completion comes from the evidence in that read.
4. Match the document, ID and sequence on every read, including after a reconnect. Ignore an older sequence. Stop on replacement or a released guide. The optional [state helper](guide-state.mjs) implements these decisions. For the same step, `holding:true` establishes completion even if a second click has replaced `last_event` with a refusal. A released hold can leave an old `step_done` in the state. Process completion at most once per generation.
5. Inspect the model while the hold protects it. For a new sketch, look up its UID from the current state or the before/after timeline. Query `model_query({"document":…,"query":{"query":"sketch","uid":…}})`; read the solved curve geometry, regions and warnings. Use `model_reference` for the shape of queries on the connected build. For the solid, query the extrusion and the resulting body. A guide action can succeed while the intended geometry still needs work. For a row without `done`, the guide stays active. Verify its stated condition while active and explicitly replace it when ready.
6. When a check succeeds, recheck ownership and show the next guide promptly. Fold the reason for the previous result into its text. When a drawing tool’s exit is unobservable, guide the learner to **Finish Sketch** and verify that the sketch closed with the intended geometry. A question or choice can pause the lesson at the current step.
7. Read ownership again before ending, and call `end` only for the current document and owned generation. End the final hold and verify `active:false, holding:false`. On `step_left`, inactive/released state, a replaced guide, invalid document or loss of permission, stop. If connection fails while input is held, tell the learner to use **Help › Leave Tutorial**. On reconnect, reread the state and ask before resuming. The API has no atomic “end if sequence still matches”, so coordinate a single guide owner per document.

The native MCP step uses exactly this shape. Replace the example document handle with the actual one.

```json
{"action":"start","document":"<document handle>","step":{"id":"lesson-37-center","text":"Select the origin, where the two sketch axes cross.","target":{"view":true},"done":{"point":"origin"},"hold":true}}
```

For a model-only action, use `startDetectableGuide({guide, check, start, signal})`. Bind `start` and `check` to the practice document. `check` returns a boolean from a fresh query on the intended entity. The helper rejects a missing detector before showing the instruction and skips an already satisfied model check. For a started guide, pass its `{document, id, sequence}` and the same check to `waitForLearner({owner, readState, check, signal})`. The watcher reads every 400 ms by default. On `verified`, issue the next guide after checking ownership. On `review`, inspect the mismatch. On `stop`, stop the session. Abort the wait when pausing for a learner question.

### Adapt the teaching

| Learner situation | Response |
| --- | --- |
| “Why the origin?” | Explain that a fixed reference makes the circle's center easy to locate again. Return to the current prompt. |
| The learner chooses XZ during the XY step | Use the reported `mismatch.got.plane`. Explain which axis labels to look for. Leave the same step active. |
| The learner clicks the origin again for the rim | Even the origin lies on the X axis. Read the sketch for a positive radius and one region. If empty, inspect the current sketch and offer to retry placing the rim or re-arm Circle and guide the center again. |
| The learner wants to change an airplane dimension | Ask which dimension should change. Update future coordinates, the callout text, area and volume checks together. Explain what an already drawn edge would need. Guide a learner-performed edit or Undo with a fresh step before continuing. |
| The airplane's exact coordinate is hard to hit | Explain the coordinate relative to the origin. Offer a wider view or a different grid spacing using the visible controls. If the learner prefers a freehand outline, agree on the changed goal, guide one point at a time and verify closure and one positive-area region. Adjust the solid's expected volume to its measured profile area times its thickness. |
| `start` returns `target_shown:false` | The first layout of a new tab can still be in progress. Read `ui_guide(state)` again for the same document, step ID and sequence after the window draws. A visible target has `target_shown:true` and a rectangle. Keep the same guide if it appears. If the guide already completed, check its completion. |
| The target stays hidden or a different control appears | Inspect `ui_state`, the current command and the window. Ask what the learner sees if the cause is unclear. Offer a prerequisite step when the target is genuinely unavailable. |
| An assembly lesson starts in a new design | Read `ui_state.active_component` and `model_query` with `{"query":"components"}`. A new design can already contain an active, empty `Component1` and its first occurrence, `Component1:1`. Explain which part the learner is about to edit. When creating a sibling, check the active parent first. [Components and assemblies](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/user-guide.md#components-and-assemblies) |
| The learner says “undo that” or draws an extra shape | Ask which change they want removed. Compare current sketch geometry with the last verified checkpoint. If one Undo will remove only that change, target the named Undo command. Verify its effect before retrying. If earlier work would also be removed, explain that and ask how they want to proceed. |

Use the word **select** for a named control. For a touchpad learner, use touchpad terms when they describe their binding. A direct guide can verify `navigate:"orbit"`, `"pan"` or `"zoom"` across input devices. Its success does not identify the physical device or exact gesture. The embedded tutorial-page bridge exposes effective shortcuts and separate mouse/trackpad mappings, including an empty list when a device has no gesture for that action. The listed live MCP tools expose no equivalent lookup. Use named controls, or ask the learner to read their configured binding before describing it. [Navigation and current bindings](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/tutorials.md#the-users-keys-and-gestures)

### Verification

Run `node --test live/guide-state.test.mjs` for the guide-state cases and recipe structure. The [native circle smoke](native-circle-smoke.mitcad-ui) exercises wrong and right input, an extra click held after completion, circle creation, sketch completion and Leave. It is input for MITCAD's UI test driver in an isolated empty design. Replace `SCRATCH_SKETCH` with a writable test path. For a live MCP transport check, upstream's `check_ui_guide` verifies subscription, refusal, completion and end through an isolated GUI process. [Native MCP guide test](https://github.com/mitcad/Mitcad/blob/v0.79.0/tools/ui-mcp-live.py) · [Guide state and resource](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/mcp.md#guided-tutorials)
