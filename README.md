# MitCAD tutorial tools

> **Work in progress.** The standards and APIs here are still changing.

Before writing or reviewing a lesson, read [When a learner gets stuck](docs/failure-cases.md). It gives reproduction steps, recovery patterns and checks from Meet MITCAD. Run the [recovery checker](bin/check-recovery.mjs) against the assembled lesson and try the mistakes in MITCAD.

This repository sets the standard for how MITCAD tutorials are written. AI agents use it as their reference when they write tutorials; people use it to request tutorials and review them.

It contains the rules (writing style, how a step must be verified, how mistakes are handled), the shared runtime every tutorial uses, and the tools that build and check a course. Following it gives every MITCAD tutorial the same look, voice and quality bar, whoever asks for it and whichever agent writes it.

## How a tutorial gets made

1. **A person requests a tutorial.** Say what the learner should be able to build or do by the end, for example "draw a circle centered on the origin."
2. **An AI agent writes it** with this toolkit, following the [authoring skill](skills/author-mitcad-tutorials/SKILL.md) and the [style guide](docs/style.md). The agent creates the course, writes and verifies each step, and adds narration if needed.
3. **A person reviews the content.** Work through the tutorial in MITCAD. Check that the instructions are accurate and clear and that the pacing suits a beginner. [Reviewer checklist](docs/review.md)
4. **The AI agent makes the requested changes** and runs the toolkit's checks again. Steps 3 and 4 repeat until the reviewer is satisfied.
5. **The tutorial is published** in its own repository, pinned to the toolkit version it was built with.

## For people: requesting a tutorial

Open this toolkit in your coding agent's workspace and give it a request like:

> Read `skills/author-mitcad-tutorials/SKILL.md` in the MitCAD tutorial tools. Use it to write a tutorial that teaches first-time CAD users to draw a circle centered on the origin.

You don't need to read the rest of this repository. When the draft is ready, review it with the [reviewer checklist](docs/review.md) and send your changes back to the agent.

## For AI agents: start here

Read [`skills/author-mitcad-tutorials/SKILL.md`](skills/author-mitcad-tutorials/SKILL.md) first. It tells you which documents to read, in what order, and what you must verify before a tutorial can be submitted for review. Don't write a tutorial from general CAD knowledge alone: every step must follow this toolkit's rules and pass `node bin/tutorial.mjs check`.

## What a tutorial can be

- **Published course:** a finished, offline tutorial with lesson pages, MITCAD highlights, a **Show the input** demonstration for the learner's mouse or touchpad (switchable at any point), a glossary of CAD words (listed on the start page, shown on hover in the lesson), narration and saved progress. This is what the request-and-review workflow produces.
- **Live lesson:** an AI tutor teaches one learner in real time through MITCAD's chat, using a short recipe. [Live lesson guide](live/README.md)

**Intro to CAD: Meet MITCAD** is the first course built to this standard. [See its source](https://github.com/amas4gm/MITCAD_tutorials_Intro_to_CAD_Meet_MITCAD)

## Set up the authoring computer

Install Git and 64-bit Node.js 24 on the authoring computer. Install MITCAD with its tutorial browser component for in-app testing. Git and Node are enough to build a text-only course. In a folder where you keep projects, run:

```powershell
git clone https://github.com/amas4gm/MitCAD-tutorial-tools.git
cd MitCAD-tutorial-tools
node bin/tutorial.mjs init ../my-first-sketch --id my-first-sketch --title "My first sketch"
node bin/tutorial.mjs check ../my-first-sketch
```

Open the toolkit and the new course as folders in your coding agent’s workspace, then give the agent a request as shown above.

To make the skill discoverable automatically in a Codex course workspace on Windows, run the following from the toolkit checkout, then start a new agent session in the course. The junction keeps the skill in the same checkout as the runtime and writing guide. Other agents can open the skill file directly. [Authoring skill](skills/author-mitcad-tutorials/SKILL.md)

```powershell
$skills = New-Item -ItemType Directory -Force ../my-first-sketch/.agents/skills
New-Item -ItemType Junction -Path (Join-Path $skills.FullName 'author-mitcad-tutorials') -Target (Resolve-Path skills/author-mitcad-tutorials)
```

Keep this local junction out of your course commit. To give a connected agent access to the running application, use **Help → Connect AI Assistant** in MITCAD and follow the instructions for your client. Start with an empty practice document. [MITCAD’s MCP setup](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/mcp.md)

## Publish a course

1. Edit `tutorials/<id>/course.js` in the generated course. Give each action a stable ID, a learner instruction, a native target, evidence of completion and a short explanation. Keep the shared page shell and CSS. [Writing and interaction style](docs/style.md) · [Step API and hooks](docs/runtime.md)
2. Choose which actions need model checks, wrong-action feedback and a recoverable checkpoint. Meet MITCAD demonstrates detecting an extra rectangle, rejecting the wrong quadrant, checking a constrained sketch and measuring the final solid. [Course implementation](https://github.com/amas4gm/MITCAD_tutorials_Intro_to_CAD_Meet_MITCAD/tree/main/tutorials/meet-mitcad)
3. Generate speech if the lesson uses narration. Then run `node bin/tutorial.mjs check ../my-first-sketch`, test in MITCAD, and commit the whole course to its own repository. The learner receives an offline copy of the pinned runtime and any audio banks. [In-app author testing](docs/testing.md)

## Generate audio locally

We chose **Kokoro 82M**, the **af_heart** stock voice and CPU inference so authors can distribute their own scripts and generated audio under **CC0**, with a reproducible local toolchain and no hosted speech-service agreement. Dedicate the rights you hold and record the origin of the script and voice. Model and voice files stay on the authoring computer. The release manifest identifies them and records each clip’s spoken text and checksum. [Model card](https://huggingface.co/hexgrad/Kokoro-82M) · [Voice and provenance details](docs/audio.md#model-and-recording-provenance)

The tested Windows desktop used 64-bit Node.js 24, npm, and FFmpeg with Vorbis support. The q8 model cache took 88 MiB and npm dependencies about 405 MiB. Budget around 1 GiB of disk and 1–2 GiB of available RAM for a small course. A CPU test produced 14.9 seconds of speech in 7.3 seconds. The first render needs internet access. Later renders can use the cache offline. Install the locked runtime with `npm.cmd ci --prefix audio`; the audio guide includes the FFmpeg setup, model download, offline commands and pronunciation examples. [Audio setup and scriptwriting](docs/audio.md)

## Teach live

In **View → Chat**, a learner can ask “Teach me how to draw a circle in sketch mode.” The tutor assigns one action it can detect and advances when MITCAD reports the result. For instance, it can watch the grounded flag on the exact base a learner is fixing in an assembly. A connected watcher keeps the lesson moving between chat messages. Learners can interrupt to ask questions. The toolkit includes a circle and a small airplane silhouette that can become a desk token. [Live tutor instructions and examples](live/README.md) · [Remaining API requests](live/upstream.md)

## Maintain the shared source

The source of truth for the shell, theme, hints, audio playback and timing is `runtime/` here. The page follows MITCAD’s light or dark theme (`mitcad.state().theme`, MITCAD 0.85), at load and at each step; an older MITCAD gets the light theme. [Dark theme plan](https://github.com/amas4gm/MitCAD-tutorial-tools/issues/1) · [Upstream request](https://github.com/mitcad/Mitcad/issues/1306) Each course records the exact toolkit commit and file checksums in `tutorial-tools.json`. Keep lesson text, model-specific checks and checkpoints in the course. While the toolkit is in rapid development, keep courses on the latest toolkit `main`: check it out, run `node bin/tutorial.mjs sync ../my-first-sketch --update`, run the checks, and commit the changed runtime and pin together. To reproduce an existing build, check out its pinned revision first and use `sync` without the update flag.

AMAS4GM maintains the toolkit. It is available for transfer to MITCAD maintainers if they wish to take it on. Original toolkit code, guidance and examples are dedicated under CC0. [License](LICENSE)
