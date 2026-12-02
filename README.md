# MitCAD tutorial tools

Use this toolkit to teach someone inside MITCAD. For a published course, write the steps and their checks. The shared runtime draws the lesson, uses MITCAD’s own highlights, plays narration and handles progress and recovery. For a live lesson, an agent can teach through native guide steps with text only. **Intro to CAD: Meet MITCAD** is the first course built with this toolkit. [Meet MITCAD source](https://github.com/amas4gm/MITCAD_tutorials_Intro_to_CAD_Meet_MITCAD)

## Set up an authoring agent

Install Git and 64-bit Node.js 24 on the authoring computer. Install MITCAD with its tutorial browser component for in-app testing. Git and Node are enough to build a text-only course. In a folder where you keep projects, run:

```powershell
git clone https://github.com/amas4gm/MitCAD-tutorial-tools.git
cd MitCAD-tutorial-tools
node bin/tutorial.mjs init ../my-first-sketch --id my-first-sketch --title "My first sketch"
node bin/tutorial.mjs check ../my-first-sketch
```

Open the toolkit and the new course as folders in your coding agent’s workspace. Point the agent at the skill with this prompt:

> Read `skills/author-mitcad-tutorials/SKILL.md` in the toolkit. Use it to teach first-time CAD users to draw a circle centered on the origin. Work in the my-first-sketch repository. Give learners one action per step and verify the circle in MITCAD.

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

In **View → Chat**, a learner can ask “Teach me how to draw a circle in sketch mode.” The agent plans the lesson, shows one native guide, waits for the learner and adapts using the result. A question such as “Teach me how to make an airplane” should first establish the intended shape and the learner’s experience. The toolkit includes a circle and a small airplane silhouette that can become a desk token. Live lessons use text and native controls. An external agent can take follow-up questions in its own conversation. [Live tutor instructions and examples](live/README.md) · [Remaining API requests](live/upstream.md)

## Maintain the shared source

The source of truth for the shell, blue theme, hints, audio playback and timing is `runtime/` here. Each course records the exact toolkit commit and file checksums in `tutorial-tools.json`. Keep lesson text, model-specific checks and checkpoints in the course. To adopt a toolkit fix, check out the desired toolkit commit, run `node bin/tutorial.mjs sync ../my-first-sketch --update`, run the checks, and commit the changed runtime and pin together. To reproduce an existing build, check out its pinned revision first and use `sync` without the update flag.

AMAS4GM maintains the toolkit. It is available for transfer to MITCAD maintainers if they wish to take it on. Original toolkit code, guidance and examples are dedicated under CC0. [License](LICENSE)
