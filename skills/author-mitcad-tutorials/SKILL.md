---
name: author-mitcad-tutorials
description: Author and test a shareable MITCAD course using the shared offline runtime, or teach an adaptive text-only CAD lesson through native guide steps when the learner asks to learn in the running application.
---

# Author MITCAD tutorials

Find the `MitCAD-tutorial-tools` checkout in the workspace, the `MITCAD_TUTORIAL_TOOLS` environment variable, or two directories above this skill’s resolved folder. Read `docs/style.md`. Identify what the learner wants to build, their starting document and the result they should be able to verify.

## Packaged course

1. Work in a dedicated course repository. For a new course, run `node bin/tutorial.mjs init <directory> --id <id> --title "<title>"` from the toolkit. For an existing course, bring it to the toolkit's current `main` with `node bin/tutorial.mjs sync <directory> --update` and commit the runtime and pin together. The toolkit is in rapid development, so don't keep an older pin unless the requester asks you to; check out the pinned commit only to reproduce a published build. Read `docs/runtime.md` for the step schema and supported hooks.
2. Plan observable learner actions around the result. Introduce unfamiliar UI and CAD terms first. Define completion, a plausible incorrect action, feedback and recovery for each action. Use one OK for a concept that only needs an explanation.
3. Edit the course definition and course-specific validation. Use semantic targets, preference-aware hints and the shared shell. Follow Visual style in `docs/style.md`: add course styling only for a case the shared stylesheet doesn't cover or a change the requester explicitly asked for. Whenever an input demonstration is available, the runtime shows a **Show the input** button that plays it. Give each action step what `LessonHints` needs to build one: a specific target (not the whole viewport or a plane), `keys` or `navigate`. Don't suppress a demonstration (`hintKind:"observe"`) on a step the learner has to act on, and don't add your own button for it. Add a model query or checkpoint when it is needed to distinguish the right action. Prefer a direct centered review; for a visible modeling result, choose whether a short progress-bar pause should hold the camera as well as edits.
4. For narration, read `docs/audio.md`. Edit the spoken script, render changed clips with the pinned local Kokoro runtime, pack the media, and check the release manifest. Listen for misread tool names, axes, numbers, units and configurable input.
5. Run the toolkit check on the course, then exercise it in MITCAD. Use `docs/testing.md`. Test a successful path, a wrong action, recovering, resuming and the actual placement of the active highlight. Press **Show the input** on each action step and switch between mouse and touchpad at least once mid-lesson. Follow "Test with an agent's computer access" in `docs/testing.md` for inputs an agent can't make. State exactly which actions and devices were tested, and which checks were real UI tests rather than fixtures. Resolve or justify every warning from `check`.
6. Before handing the course to a reviewer, go through `docs/review.md` yourself and list in the review notes anything a reviewer should look at: course styling, skipped checks, known limits.

## Live lesson

Read `live/README.md`. Establish the intended result, plan the milestones and show one native guide step in the learner’s practice document. The learner performs every modeling action, including creating components, selecting geometry and making joints. Use read-only queries to check what exists, what the learner changed and which component owns it. Answer questions at the current step before advancing. Live lessons use text and the native guide.

**Only generate actions the connected tutor can detect.** Before asking the learner to act, identify the exact native completion event or test a read-only predicate against this document and the intended entity. Arm a watcher for it. If the result already exists, explain it and move to the next teachable action. If detection is unavailable, rewrite the step around a verifiable outcome or explain the concept without assigning an action. Skip unverifiable menu openings, tool exits and visual acknowledgments. Never use a learner’s “done,” a delay or a generic click as proof. Advance automatically when the matching evidence arrives. Pause for a question, a mismatch that needs help, or a genuine choice.

For a closed transport, follow **Connect to the learner’s open desktop** in `live/README.md`. Keep the same document handle across reconnects. If a fresh guide initially reports a hidden target, recheck that guide after layout before redirecting the learner. Release your own guide on exit.
