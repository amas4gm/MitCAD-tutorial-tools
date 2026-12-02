---
name: author-mitcad-tutorials
description: Author and test a shareable MITCAD course using the shared offline runtime, or teach an adaptive text-only CAD lesson through native guide steps when the learner asks to learn in the running application.
---

# Author MITCAD tutorials

Find the `MitCAD-tutorial-tools` checkout in the workspace, the `MITCAD_TUTORIAL_TOOLS` environment variable, or two directories above this skill’s resolved folder. Read `docs/style.md`. Identify what the learner wants to build, their starting document and the result they should be able to verify.

## Packaged course

1. Work in a dedicated course repository. For a new course, run `node bin/tutorial.mjs init <directory> --id <id> --title "<title>"` from the toolkit. For an existing course, read its `tutorial-tools.json` and use that toolkit commit. Read `docs/runtime.md` for the step schema and supported hooks.
2. Plan observable learner actions around the result. Introduce unfamiliar UI and CAD terms first. Define completion, a plausible incorrect action, feedback and recovery for each action. Use one OK for a concept that only needs an explanation.
3. Edit the course definition and course-specific validation. Use semantic targets, preference-aware hints and the shared shell. Add a model query or checkpoint when it is needed to distinguish the right action. Prefer a direct centered review; for a visible modeling result, choose whether a short progress-bar pause should hold the camera as well as edits.
4. For narration, read `docs/audio.md`. Edit the spoken script, render changed clips with the pinned local Kokoro runtime, pack the media, and check the release manifest. Listen for misread tool names, axes, numbers, units and configurable input.
5. Run the toolkit check on the course, then exercise it in MITCAD. Use `docs/testing.md`. Test a successful path, a wrong action, recovering, resuming and the actual placement of the active highlight. State exactly which actions and devices were tested.

## Live lesson

Read `live/README.md`. Establish the intended result with the learner, plan the milestones, then generate just the current native guide step. Bind it to the practice document. Let the learner make the change. Check its event and geometry before offering the next step. Use the active conversation for questions and adapt its plan. Live lessons use text and the host’s own guide; no audio or custom page is needed. If the bridge is unavailable, help reconnect it before describing an action as verified. Free the guide on exit.
