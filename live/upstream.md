# Live guide API follow-ups

MITCAD 0.79 already supports a text-only adaptive lesson. A native agent can take questions in **View › Chat**, show the next guide, read the model and change its teaching plan. An external agent can use its originating conversation. These drafts cover two optional improvements for an external agent teaching inside the design window. They are ready to paste if those improvements are wanted.

## Let an external live MCP guide ask and receive one learner question in the design window

We use `ui_guide` to show a learner one CAD action at a time. Sometimes the next action depends on a learner's answer, such as whether they want a flat airplane sketch or a solid. Sometimes the learner wants to ask what the highlighted control does.

View › Chat already handles this for a conversation started with that panel's own agent. An assistant connected through Help › Connect AI Assistant can start the same guide, but currently has to ask the learner to switch back to the external conversation.

Please let the external guide owner present a short text question with optional choices and accept a typed reply in the design window. Return the response only to the originating session, tied to the document and guide step generation. Let the learner ask a follow-up or dismiss the question. Leave, guide replacement and document closure should cancel outstanding prompts. Answering a question should preserve the current step or hold until the guide owner explicitly advances it.

Acceptance example: From an external agent, show the question “Do you want an outline or a solid?” while a guide holds. The learner answers “a solid” in MITCAD. The originating agent receives that answer for the correct document and step, then starts its Extrude instruction. Another assistant connected to the same app does not receive the text.

Related existing interfaces: [native chat](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/ai-chat.md#messages), [MCP guided tutorials](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/mcp.md#guided-tutorials).

## Expose current shortcut and per-device navigation bindings to live MCP guides

Embedded lessons can already call `mitcad.shortcut(command)` and `mitcad.navigation()`. The latter reports separate mouse and trackpad bindings, including gestures, modifiers and actions left unbound. We want a native text-only lesson driven through `ui_guide` to give the same instruction after the learner tells us which device they have.

Please expose read-only live MCP access to these existing resolved values. Include the platform, key sequence, modifiers and gesture details already available to tutorial pages. Return fresh values after a settings change and preserve empty mappings. A learner using a touchpad should then receive the swipe, pinch or other binding they can actually use.

Acceptance example: Change an orbit gesture in Preferences, tell the external tutor the learner has a touchpad, and ask it how to orbit. It can read the updated trackpad binding and explain the exact gesture in text. The existing `done.navigate` step independently verifies that the learner orbited.

The original shortcut issue was closed as shipped for **tutorial pages** in 0.74.0. The requested addition is the read-only **live MCP** surface. [Original issue and maintainer reply](https://github.com/mitcad/Mitcad/issues/627#issuecomment-7190798122) · [Existing page bindings](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/tutorials.md#the-users-keys-and-gestures)

### Related work checked on 2 December 2026

The public tracker search covered tutorial, guide, chat, learner questions, MCP gestures and elicitation, including closed issues. The results contained the existing page-binding work and the guide engine. No matching external-guide question or live-binding issue surfaced. The tool-exit and exact-entity selection requests already have issues. [Initial tutorial request](https://github.com/mitcad/Mitcad/issues/404) · [Active tool](https://github.com/mitcad/Mitcad/issues/940) · [Specific entity](https://github.com/mitcad/Mitcad/issues/941)

## Tutorial page requests


### Shipped in MITCAD 0.85.0

These are all closed as released in 0.85.0, and the toolkit uses them: the theme ([mitcad#1306](https://github.com/mitcad/Mitcad/issues/1306), `state().theme`), the Pan and Zoom buttons beside the orientation cube ([mitcad#1307](https://github.com/mitcad/Mitcad/issues/1307)), a panel field scrolled into view and no outline on the timeline ([mitcad#1314](https://github.com/mitcad/Mitcad/issues/1314)), the eye held on a Browser-row step ([mitcad#1315](https://github.com/mitcad/Mitcad/issues/1315)), and the open panel's values, the held OK and the OK target ([mitcad#1316](https://github.com/mitcad/Mitcad/issues/1316)). Touchpad pan in the default scheme on Windows and Linux came with #1307; [mitcad#1312](https://github.com/mitcad/Mitcad/issues/1312) is still open.

### Filed on 7 December 2026 (now shipped)

- **A scrolled-away panel field is outlined at the timeline:** [mitcad#1314](https://github.com/mitcad/Mitcad/issues/1314). In 0.83.0, a step whose target is `{input:"operation"}` while Operation is scrolled out of the Extrude panel logs `Guide: step base-op target at 174,750 1076x34` (the timeline strip) and outlines the timeline; after scrolling it logs the field's own rectangle. The docs say a target that is not shown hides the outline and demonstration.
- **The eye icon on a Browser-row target is not held:** [mitcad#1315](https://github.com/mitcad/Mitcad/issues/1315). In 0.83.0, during a step whose target is `{browser:"Body1"}` and whose done is a pick of that body, a click on the row's eye icon runs (`Eye click Root/Component1:1/Bodies/Body1 (press)`, then `Bodies shown: none`) and hides the body instead of selecting it. The step targets the row's selection, so the eye could be held like other off-target clicks. The toolkit now detects a hidden body and advises.
- **Read the open panel's values and hold its OK:** [mitcad#1316](https://github.com/mitcad/Mitcad/issues/1316). In 0.83.0 `mitcad.state()` has no panel input values (only `ui_state` over live MCP lists the inputs), and the open panel's OK stays free during a step. A page therefore can't give all of a panel's values in one instruction and check them before OK: it checks each field with its own `done:{input,value}` step or a button, or checks the feature after OK. Requested: the open panel's input values in `state()` (for example `panel:{command, inputs:{distance:"30 mm", operation:"cut"}}`) and a step option that holds OK until a page check passes.
- **No guide target for a command panel's OK button:** raised in [mitcad#1316](https://github.com/mitcad/Mitcad/issues/1316). In 0.83.0 a step that should end with the panel's OK can only target a panel input (`{input:…}`), the toolbar command or the view. Targeting the nearest field outlines that field and places the callout over OK. A target such as `{panel_button:"ok"}` (and `"cancel"`) would let the guide point at the control the learner must click.
- **Touchpad pan and on-screen pan and zoom controls:** [mitcad#1312](https://github.com/mitcad/Mitcad/issues/1312) and [mitcad#1307](https://github.com/mitcad/Mitcad/issues/1307). Until then a touchpad in a mouse navigation scheme has no pan, and the toolkit teaches orbit with the orientation cube.

### Not filed yet

- **The UI freezes (one core at 100 %) in the Intel OpenGL driver during a repaint (0.85.0, Windows, Iris Xe).** Twice on 2026-12-09 in Intro to CAD 01, after Front View (orthographic, looking at a 30 mm cube's front face): once during the review pause, and once with Sketch waiting for a face, as the pointer moved onto the front face to pick it. The hang watchdog logs `UI not responding` (last action `view.front`, then `sketch.create`) and nothing more; no hang report is written. The same steps passed in another session minutes earlier, so it is intermittent. A dump shows the main thread inside Intel's OpenGL driver (igxelpicd64, Iris Xe 32.0.101.7085) in `glTexSubImage2D`, under Qt's RHI backing-store flush (`QPlatformBackingStore::rhiFlush`), right after the tutorial pane was resized. The laptop's NVIDIA GPU was unused. Workaround: Windows Graphics settings › MitCad › High performance. Not yet filed; report text drafted.

- **A guide target for the orientation cube and its Pan and Zoom buttons.** In 0.85.0 a navigation step can only target the view, so a demonstration of "drag the orientation cube" is drawn mid-view, where the same drag over the model makes a selection box. The toolkit places it by a measured offset from the view's corner, which drifts with Cube Size and the layout. A target such as `{view_control:"orientation_cube"}` (`"pan"`, `"zoom"`) would outline the control and place the demonstration on it.

- **Undo for the learner.** A page can't run Undo, so a "take that back for me" button isn't possible; the learner must press Undo. Worth requesting if courses need it.
- **Let a step keep Esc from discarding a drawing tool's point.** Pages can only recover after the fact (`lostInput`). A step option to hold Esc while the point is needed would be simpler for beginners.
- **Typed values go to view shortcuts while the lesson pane has the keyboard.** In 0.83.0, while a drawing tool shows its value box (a `field` step), digits typed after a click in the lesson pane run the standard-view shortcuts 1–7 instead of filling the box, and the sketch turns edge-on. The value box should take digits while it shows, or a page should be able to hand the keyboard back to the view. Until then, a course can't rely on typing into a drawing tool's value box.
- **A wheel zoom counts as a pan.** In 0.83.0, zooming toward the pointer moves the view and completes a `pan` step (`Guide: step pan done: the view panned`).
- **Stale callout after a canceled panel.** In 0.83.0, after the learner cancels a command panel, the native callout can keep the panel step's old text (for example "Find Profiles…") until the next step starts. Minor; check again on a newer MITCAD before filing.
