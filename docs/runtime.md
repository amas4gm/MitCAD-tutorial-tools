# Author an embedded tutorial

Use MITCAD **0.85.0 or later** for courses built with this runtime: panel setup steps, the held OK, the OK target, the theme and the Pan button fallback need it (an older MITCAD refuses a `holdCommit` step). The rest runs on 0.78.0. Edit the course's `course.js` and keep its HTML entry point and local `runtime/` assets together. The starter runs offline and requires no narration, build framework or custom UI. See the [starter course](../starter/course.js), [page entry point](../starter/index.html) and [versioned MITCAD tutorial API](https://github.com/mitcad/Mitcad/blob/v0.78.0/docs/tutorials.md).

## Author one action

Set `window.TutorialCourse` to an object with `title` and an ordered, nonempty `steps` array. Give every step a unique `id`, a `chapter`, a `title`, plain-language `text` and a native `target`. A reading screen omits `review`. It holds the current design and shows an OK button. An action screen adds a `review` explaining what the learner just accomplished.

```js
window.TutorialCourse = {
  title: "Inspect a part",
  intro: {lead: "Find the viewport and frame the whole part."},
  finish: {title: "The whole part is in view", text: "Use Fit to return to this view."},
  steps: [
    {
      id: "viewport", chapter: "Navigate", title: "Find the viewport",
      text: "The viewport is the large area where you see the part.",
      target: {view:true}, button: "OK"
    },
    {
      id: "fit", chapter: "Navigate", title: "Frame the part",
      text: "Choose the highlighted Fit command.",
      target: {command:"view.fit"}, done: {command:"view.fit"},
      review: "Fit brings the entire part into view.",
      reviewPause: {duration:3000, navigation:true}
    }
  ]
};
```

| Step field | Learner experience |
| --- | --- |
| `target`, `done` | MITCAD highlights the semantic target and reports the completion condition. Use the host's exact command, input, workspace or geometry identifiers. Without `done`, the learner acknowledges an observation with `button`. |
| `place` | Defaults to `"left"`. Use `"right"` when the learner needs the Browser. Intro and completion reviews use `"centre"`. |
| `allow`, `navigation` | Extra allowed native command IDs and the native camera permission for the action. Every guide requests a hold when completed. |
| `reviewPause` | Optional `{duration:3000, navigation:false}` keeps the result visible for three foreground seconds, with the camera locked. Set `navigation:true` to allow inspection. A `navigate` step gets `{duration:4000, navigation:true}` by default, because it completes on the first bit of camera motion; give it its own `reviewPause` to change that. This setting applies from the start of the guide through its hold. Omit the object for an immediate review. |
| `confirmBefore`, `verifyText` | In a step with `done`, the learner first locates the control and presses the named button. The runtime then arms the native condition and optionally displays the verification instruction. Useful for a tab which may already be active. |
| `confirmAfter` | After the native condition fires, ask the learner to acknowledge the recognized value with this button label. |
| `demoAt` | `[x, y]` in the target's rectangle, as parts of its width and height, where the click demonstration aims. MITCAD centres it otherwise, which for a circle is inside the disk; `[0.854, 0.146]` is on a circle's outline at the upper right. |
| `command`, `keys`, `navigate` | A command or `target.command` looks up the active shortcut. `keys:["Esc"]` teaches a literal tool input. A navigation action such as `"orbit"` reads live bindings for the device the learner identified at startup. An orbit with no gesture for the device (a touchpad in a mouse scheme) is taught as a drag on the orientation cube, which MITCAD counts as an orbit. Any other unbound gesture has a visible Skip button. |
| `hintKind` | `"keys"` favors a key demonstration for a bound command. `"observe"` suppresses a click demonstration on an observation step. |
| `test` | Calls the course's validator with the named test before granting completion. `pollTest:true` also watches for a value becoming valid while the step is active, completes at once if the value is already right when it starts (typed while the step before showed the box), shows the check's message as soon as it differs from the one the step had before the box opened (noted when the step before it starts) (a wrong number entered, an extra dimension), and leaves Undo, Redo and the sketch's Delete (`edit.undo`, `edit.redo`, `sketch.delete`, each only if this MITCAD has it: a step that allows an unknown command is refused whole) free during the step; `allowEdits:false` withholds them. |
| `confirmIfActive`, `alreadyValidText` | `{label,target}` offers an acknowledgement if the required mode or panel is already active. `alreadyValidText` replaces the action prompt when the named model check already passes. |
| `panel`, `fieldLabel`, `revealText` | A step whose target is a panel field (`{input}`) is watched automatically: while MITCAD reports the field out of view, the lesson says "Scroll down in the Extrude panel to show Operation." Name the panel with `panel` and override the words with `fieldLabel` or `revealText`. Since MITCAD 0.85 the guide scrolls the panel once to bring the field into view and hides the outline while the learner scrolls it away (mitcad#1314), so the instruction needn't mention scrolling; the advice covers a learner who scrolls it away again. |
| `panelSetup` | One step for a whole command panel (MITCAD 0.85): `{command:"solid.extrude", inputs:[{key, value, label, shows}], test, readyText}`. The lesson shows a checklist under the instruction ("Distance: 30 mm") and ticks each item as `mitcad.state().panel` takes the value (lengths compare as numbers, `"30.000 mm"` is `"30 mm"`; a choice by its id such as `new_body`; `shows` is the label the learner sees). The step holds OK (`holdCommit`); a click on OK before everything matches says what is still to do. Once every item matches and the course's optional `test` passes, the lesson releases OK and says "Everything is set. Click OK." MITCAD keeps a released OK released, and it changes some inputs by itself (in Extrude, Flip out of the body turns Cut into Join), so if the panel stops matching after the release the lesson starts the step again, which holds OK again, and says "OK waits again. Still to do: …". Give it `target:{panel_button:"ok"}` and `done:{command:<id>}`; no demonstration is shown. An input the panel hides (Distance under Extent All) is absent from `panel`, so don't list it. The checklist only covers listed inputs, and a quick OK can still land between two checks: give the step `undoOnFailure` returning to the step that opens the panel, so a wrong feature is undone instead of leaving the learner stuck. |
| `watchBrowser`, `timelineObservation` | With a named Browser target, `watchBrowser:true` explains how to reveal a hidden body row, and, if a body was hidden, says to click the eye again and then the name. For a read-only timeline exercise in idle mode, `timelineObservation:true` puts the hold on the viewport so the callout leaves feature icons visible. |
| `workspaceFallback` | Instruction to display for manual workspace identification when the native selector target is unavailable. |

Use `shortTitle` for the narrow header. The optional `intro` fields are `title`, `lead`, `sections:[{heading,text}]`, `image:{src,alt,width,height}`, `narration` (transcript) and `resumeNote`. The optional `finish` fields are `title`, `text` and `note`.

## State, recovery and geometry

Course hooks receive an `api` with `cad` (the page bridge), `query(request)` (retries a busy recompute), `check(test)`, `pause(ms)`, `steps` and `indexOf(id)`. The validator itself receives only `{cad,query,pause}`.

| Optional course hook | Return value or purpose |
| --- | --- |
| `check(test,{cad,query,pause})` | Return an empty string for a verified model or a short correction the learner can act on. May be asynchronous. |
| `prepareStep(step,api)` | Return the action step, optionally with a resolved target or an alternative confirmation. For example, query the body name before highlighting a Browser row. Reading screens do not call this hook. |
| `resume(state,api)` | Return a zero-based step index after checking the saved model. The default resumes the saved step if the step count matches. |
| `restart.prompt(index,api)` and `restart.open(index,api)` | Supply the restart confirmation text, then reopen and verify a practice copy. Return the zero-based index from `open`. The restart control appears only when this hook is provided. |
| `panelRecovery` | Use `TutorialRecovery.panels(groups)` to detect a closed modeling panel. Its `inspectPanel` and `watchPanel` methods distinguish a canceled operation, a verified early commit, and a model that needs correction. |

For a panel group supply `steps` (the affected step IDs), `open` and `commit` (step IDs), `title` and `openTitle` (button wording), `command`, `sourceFeature`, `resultFeature`, `test` and `verifiedText`. Mark the commit step `commitsPanel:true` so its own validator can certify a normal commit. `TutorialRecovery.openCheckpoint(file,verify,api)` opens a packaged design and waits for its actual copy to become active before accepting a truthy verification.

A page can't run commands, Undo included: the bridge makes no model edits. To take something back, point a step at Undo (`edit.undo`) and let the learner press it; MITCAD sends `target_found` when an undo brings a step's entity back. `mitcad.openDesign` can reopen one of the tutorial's own starting designs as a reset, after MITCAD's unsaved-changes question.

Check selections for exactly what the step asked for. A native exact pick (`done:{pick:ref}`) completes even when other entities are selected as well, so a course check should also confirm the entity is the only one selected (`mitcad.state().selection`) and ask the learner to clear the rest. When a command panel opens with its only possible input already selected (Extrude pre-selects a sketch's only profile), don't ask for a fresh native pick, which would make the learner pick it again: confirm with a button and verify `state().selection` against the expected profile instead.

For a sketch tool that keeps drawing after placing geometry, an `exitSketchTool:true` step puts the tool down. It completes on MITCAD's own tool state (`done:{tool_entered:"selection"}`), so Esc, a right-click, or the tool already being off all complete it; the instruction names Esc, and **Show the input** demonstrates it. Never complete a step on one key when MITCAD offers other ways to reach the same state: a learner who right-clicked was left stuck when only Esc counted. A subsequent `guardPick` step can use a deliberate native point guard and a real change in selection to verify `done.pick`. Choose the guard for the specific model and test it in MITCAD. A drawing tool's value box (`target:{field}`, `done:{field,value}`) follows the pointer and takes typed keys; it can't be clicked, because a click places the point. **Don't build a step on it in MITCAD 0.83:** after any click in the lesson pane the pane keeps the keyboard, and the digits run the standard-view shortcuts instead of filling the box (see [upstream](../live/upstream.md)). Draw the shape with clicks at a rough size, then size it with Sketch Dimension, whose box opens where the learner clicks and takes the keyboard: Meet MITCAD's circle is drawn center then edge, selected, and given a 10 mm diameter that way. If a later MITCAD fixes the focus, write "Without clicking, type 10"; the hints library already demonstrates a field step's value keys being typed rather than a click. `mismatchText` replaces the generic retry cue when MITCAD holds an input back, so the learner hears what went wrong ("Don't click yet: type 10 first").

Esc inside a drawing tool takes back its point in progress, and a second Esc ends the tool. A page can't block Esc, so a step that depends on that point declares `lostInput:{tool,toolStep,pointStep,toolText,pointText,pointButton}`. While the step runs, the runtime watches `mitcad.state()`: if `tool` is no longer the named tool it shows `toolStep` with `toolText`; if the step's target (the value box) stays hidden for about a second it offers `pointButton`, which shows `pointStep` again. Give the point step a `lostInput` with only `tool` and `toolStep`.

## Recover at the action that failed

The progress row offers **More ↓** when the task extends below the pane. Each click scrolls three quarters of a page so the learner keeps some context. At the bottom **Top ↑** returns to the start. A measurement retry goes next to the task heading. Keep its label short enough to fit beside “Your task”.

Read [the failure cases](failure-cases.md) and run `recoveryProblems(lesson.steps)` on the result of merging all options. Place `tip` on the step for a short cue shown before the task, for example where to scroll or an alternative label position. The cue supplements the task. It does not replace its narration.

* **Plane picker.** Use `lostInput:{cancelledStep:"start-square"}` on a plane pick. Two idle samples return to the step opening Create Sketch if Esc closed the picker. Check the resulting sketch orientation separately.
* **Clicks with no value box.** After Esc the second click can start another shape. The hold can block further clicks. Check for an existing edit before Undo. On a failed test, `cancelIfEmpty:{id,returnTo,reason,instruction,detect}` runs before `undoOnFailure`. Return true from `detect(api)` only if the sketch has no new geometry. Guide Esc until the tool reports selection, then return to the tool step. Keep `lostInput.toolStep` for an exit before the click. For later shapes compare against a baseline.
* **One more shape.** `undoUnexpected.detect(api)` returns a message for an extra edit. The runtime checks during the step and again before accepting completion. Each Undo should remove just one extra edit. Return to the exit step and count again.
* **Missing editor.** Add `repeatInput:{label,destination,view}` to both label and value steps. Have `destination(api)` check the model and return the step to repeat if the measurement is absent. Return null if a number already exists so the learner can edit it. The runtime guides Esc, optionally guides `view:{command:"view.top",text:"Run Top View."}` to recover from view shortcuts, then returns to the pick. A step needing Dimension already on can declare `requiresTool:{command:"sketch.dimension",text:"Choose Sketch Dimension."}` to restore it before asking for picks.
* **Panel results.** Keep `commitsPanel` and `undoOnFailure` on the same object. Test both the native completion and the panel watcher. For a profile count without region identity use a label such as “1 selected” and `panelSetup.readyText` to ask for a visual check. Validate the committed part. The same profile count can leave a cube with a hole or a cylinder.

Every action step also watches `mitcad.query({query:"bodies"})` for a body whose `visible` is false. The eye icon on a Browser row hides a body. Since MITCAD 0.85 a Browser-row pick step holds a click on that row's eye (mitcad#1315), but other rows' eyes, and every eye while a sketch or command panel is open on other steps, still work. The status line then names the body and says to click the eye again; it clears once the body shows. A step that hides a body on purpose sets `allowHiddenBodies:true`.

A step that acts on an earlier pick ("with the line selected, choose Sketch Dimension", "with only the center selected, choose Fix") declares `keepsSelection:"<pick step id>"` and a `selectionLostText`. The runtime remembers the exact entity that pick step asked for (`done.pick`). Until the step's tool starts, it watches `mitcad.state().selection`: when that entity is no longer the only selection, it shows the pick step again with the text. Without this, a learner who clicks away first starts the tool on nothing and leaves the lesson's path. A confirm button that stands for a selection ("One profile is selected") needs a `test` that reads the selection too; don't take the learner's word for it.

`undoOnFailure:{id,returnTo,instruction}` guides a single Undo for a failed model check. `undoUnexpected` adds a learner-facing `hint` and `detect(api)` which returns a correction when a premature edit occurred.

## Glossary

`runtime/glossary.js` holds a shared list of CAD words with plain definitions (sketch, plane, profile, constraint, driving dimension, degrees of freedom, extrude, body, face, orbit and more). The page loads it after `course.js` and before `runtime/shell.js`. The welcome screen lists, in a collapsed **Glossary** section, every entry the lesson's intro, steps and finish text use. The runtime marks the first use of each word in a block of text (the welcome lead and sections, the step text, the task, the review and the finish text) with a dotted underline. Hovering, keyboard focus or a tap shows the definition in one shared tooltip (`#glossary-tip`, `role="tooltip"`); a click or Enter pins it, and Esc or a click elsewhere closes it. Headings, buttons and status messages are not marked.

A course adds or replaces entries with `glossary:[{term,definition,forms}]` and drops shared ones with `glossaryOmit:["term"]` in its `TutorialCourse`. `forms` are the spellings to mark, matched case-sensitively as written. A lower-case form also matches with a capital at the start of a sentence, unless the next word is also capitalized: that keeps command names such as "Sketch Dimension" and "Create Sketch" unmarked. Add a capitalized form only for a name that is itself the term (`Browser`, `Timeline`, `Extrude`). `LessonGlossary.parts(text)` shows what a text will mark, for checking a course.

## Hints, placement and audio

`window.LessonHints.prepare(cad,step,device)` returns a promise for `{instruction,keys,demo}` and sets `unavailable:true` for an unbound gesture other than orbit (orbit falls back to the orientation cube). Device values are `"mouse"` and `"trackpad"`. Each call resolves the host's current shortcuts or navigation preferences. The runtime sends `demo` to `cad.demonstrate` after a mismatch or eight seconds of inactivity when a meaningful demonstration exists. Whenever a step has a `demo`, the shared shell also shows a **Show the input** button that plays it on demand; it is hidden on reading screens, reviews and steps without a demonstration. `exitSketchTool` steps offer it too, for their Esc key. Reduced-motion settings produce a still frame (the last one: the press, ripple, trail or open pinch).

The learner picks a device on the welcome screen. From then on the header shows a mouse and touchpad icon switch (labelled Mouse and Touchpad for screen readers and tooltips) (`#use-mouse`, `#use-trackpad`, with `aria-pressed`). Switching during an action step shows the step again, so its instruction, keys, demonstration and native guide all follow the new device; on reading screens and reviews it only changes what the next action step shows. Each icon shows a hover and focus hint ("Show the steps for a mouse"). The whole header is icons of one size so it stays on one line in a narrow pane. The title is on the left; on the right come the device switch, then the audio pair: Replay (a circular arrow; its label and hint name what it replays, such as "Replay explanation") and Sound (a speaker, crossed out when off, over a hidden checkbox that keeps keyboard and screen-reader use). The course's short title is cut with an ellipsis rather than wrapping. Any icon-only control can do the same with `data-hint="…"`: the glossary's shared tooltip shows it, because a native `title` tooltip may not appear inside MITCAD's lesson pane. To look at every demonstration frame without MITCAD, run `node bin/hint-sheet.mjs <out.svg>` and open the SVG in a browser.

A viewport target identifies the whole drawing area. It cannot anchor a hint to an arbitrary point on a particular face. Browser rows must be visible to have a highlight rectangle. A panel field highlights that field, even when the task's commit button is elsewhere. Give a textual landmark or verify a model query for these cases. The runtime suppresses click animation for whole-viewport and plane targets, timeline observation, and field-targeted command commits.

The page loads optional local narration banks before `runtime/shell.js` and `runtime/lesson.js`. `window.lessonRecordings` maps clip paths to base64 Ogg data. The shared controls play available clips, replay the current instruction or review, and honor mute. For diagnostics, `window.TutorialRuntime.state()` returns a snapshot containing `phase`, zero-based `index` and current audio `clip`. See [local narration](audio.md).

Run `node --test` from the toolkit root (or `node --test tests/runtime.test.mjs`) for the portable bridge tests. Also play the course inside MITCAD to verify its actual toolbar, geometry picks, command panels and learner-visible results.
