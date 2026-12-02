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

Read the current document and guide. Use only the chosen document. Leave any existing guide alone. Send the guide object of one recipe row with ui_guide(action="start", document=the chosen handle, step=the guide). Give the step a unique session-prefixed ID. Remember its returned sequence. End your chat turn after showing the step so I can ask a question or say “ready.” Use resource updates if your host can deliver them. Read the fresh guide state after each reply. Only consider the current document, ID and sequence.

If I miss the target, describe the reported mismatch and give one concrete hint. Never advance on a wrong action, elapsed time or a chat acknowledgment alone when a native or model check is available. If I ask a question, answer it and return to the same action. Check the learner-created geometry with read-only queries. Teach the reason for the result before showing the next step. For a row without a done condition, read the stated check and ask me to confirm the observation. Finish with what I actually made.

For all model and UI actions, point me to the named control and wait. Never run a command, select geometry, type, click, move the camera or create a shape for me. Confirm my input device before giving gesture advice. If my settings are unknown, use the named control and ask what I see. On Stop, Leave Tutorial, replacement of the guide or loss of the document, stop teaching. Release only your own active guide or hold with ui_guide(action="end"). If the connection drops, tell me where Leave Tutorial is.
```

In the native chat, the learner's next message can be “Why this plane?”, “I see a different tool”, or “ready”. Messages sent during an agent turn wait until that turn finishes. A client that receives resource notifications can respond to a completed guide autonomously. In a turn-based chat, end the turn promptly after setting the step and invite a reply. A connected external agent uses its own conversation for those replies. [MITCAD chat messages](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/ai-chat.md#messages)

### Drive a guide from an agent

1. Use `document_list` and bind an explicit document handle. Read `ui_state` and pending model comments. If the document differs from the recipe's starting conditions, explain what is open and let the learner choose a fresh document or adapt the lesson. Check `ui_guide({"action":"state","document":…})` before starting. An existing active guide or hold belongs to its current session.
2. Start one row. Only the row's `guide` object belongs in `step`. Prefix its ID with your session ID, and record the returned document, step ID and sequence. A held step can already be complete when `start` replies. For a plan adapted to someone’s workspace, a `mode`, `activated` or `chosen` condition can already be true. Ask an observation question when recognition is the teaching goal.
3. Subscribe to `mitcad://ui-guide` when the client supports MCP resource subscriptions. Treat the notification as a cue to read the state for your document. With tools-only clients, read `ui_guide(state)` after learner replies or at bounded intervals during an attended session. The resource exposes its **latest** event. Multiple events can share one sequence number. That number identifies a step generation.
4. Match the document, ID and sequence on every read, including after a reconnect. Ignore an older sequence. Stop on replacement or a released guide. The optional [state helper](guide-state.mjs) implements these decisions. For the same step, `holding:true` establishes completion even if a second click has replaced `last_event` with a refusal. A released hold can leave an old `step_done` in the state. Process completion at most once per generation.
5. Inspect the model while the hold protects it. For a new sketch, look up its UID from the current state or the before/after timeline. Query `model_query({"document":…,"query":{"query":"sketch","uid":…}})`; read the solved curve geometry, regions and warnings. Use `model_reference` for the shape of queries on the connected build. For the solid, query the extrusion and the resulting body. A guide action can succeed while the intended geometry still needs work. For a row without `done`, the guide stays active. Verify its stated condition while active and explicitly replace it when ready.
6. When a check succeeds, explain the result in chat. For a `whileHeld` instruction such as putting down a drawing tool, let the learner use Escape in the sketch with the existing hold intact. On builds that cannot report the active drawing tool, ask the learner what the pointer is doing. There is no verified tool-exit event in these examples. Show one next guide after the review, or invite a question. Starting the next guide replaces the hold.
7. Read ownership again before ending, and call `end` only for the current document and owned generation. End the final hold and verify `active:false, holding:false`. On `step_left`, inactive/released state, a replaced guide, invalid document or loss of permission, stop. If connection fails while input is held, tell the learner to use **Help › Leave Tutorial**. On reconnect, reread the state and ask before resuming. The API has no atomic “end if sequence still matches”, so coordinate a single guide owner per document.

The native MCP step uses exactly this shape. Replace the example document handle with the actual one.

```json
{"action":"start","document":"<document handle>","step":{"id":"lesson-37-center","text":"Select the origin, where the two sketch axes cross.","target":{"view":true},"done":{"point":"origin"},"hold":true}}
```

### Adapt the teaching

| Learner situation | Response |
| --- | --- |
| “Why the origin?” | Explain that a fixed reference makes the circle's center easy to locate again. Return to the current prompt. |
| The learner chooses XZ during the XY step | Use the reported `mismatch.got.plane`. Explain which axis labels to look for. Leave the same step active. |
| The learner clicks the origin again for the rim | Even the origin lies on the X axis. Read the sketch for a positive radius and one region. If empty, inspect the current sketch and offer to retry placing the rim or re-arm Circle and guide the center again. |
| The learner wants to change an airplane dimension | Ask which dimension should change. Update future coordinates, the callout text, area and volume checks together. Explain what an already drawn edge would need. Guide a learner-performed edit or Undo with a fresh step before continuing. |
| The airplane's exact coordinate is hard to hit | Explain the coordinate relative to the origin. Offer a wider view or a different grid spacing using the visible controls. If the learner prefers a freehand outline, agree on the changed goal, guide one point at a time and verify closure and one positive-area region. Adjust the solid's expected volume to its measured profile area times its thickness. |
| A different control appears, or the target is hidden | Read `ui_state`, `target_shown`, and the current command or workspace. Ask what the learner sees. Offer a smaller prerequisite step with its own sequence. A filtered action only proves what its completion condition checks. |
| The learner says “undo that” or draws an extra shape | Ask which change they want removed. Compare current sketch geometry with the last verified checkpoint. If one Undo will remove only that change, target the named Undo command. Verify its effect before retrying. If earlier work would also be removed, explain that and ask how they want to proceed. |

Use the word **select** for a named control. For a touchpad learner, use touchpad terms when they describe their binding. A direct guide can verify `navigate:"orbit"`, `"pan"` or `"zoom"` across input devices. Its success does not identify the physical device or exact gesture. The embedded tutorial-page bridge exposes effective shortcuts and separate mouse/trackpad mappings, including an empty list when a device has no gesture for that action. The listed live MCP tools expose no equivalent lookup. Use named controls, or ask the learner to read their configured binding before describing it. [Navigation and current bindings](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/tutorials.md#the-users-keys-and-gestures)

### Verification

Run `node --test live/guide-state.test.mjs` for the guide-state cases and recipe structure. The [native circle smoke](native-circle-smoke.mitcad-ui) exercises wrong and right input, an extra click held after completion, circle creation, sketch completion and Leave. It is input for MITCAD's UI test driver in an isolated empty design. Replace `SCRATCH_SKETCH` with a writable test path. For a live MCP transport check, upstream's `check_ui_guide` verifies subscription, refusal, completion and end through an isolated GUI process. [Native MCP guide test](https://github.com/mitcad/Mitcad/blob/v0.79.0/tools/ui-mcp-live.py) · [Guide state and resource](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/mcp.md#guided-tutorials)
