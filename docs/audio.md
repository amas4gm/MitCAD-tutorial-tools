# Narration for an offline lesson

Learners play the audio packaged in the tutorial. Authors need Node.js alone to pack existing Ogg Vorbis recordings. Install the optional speech dependencies on the authoring computer if you want to generate a voice from your script.

## Write the script

In the course repository, save `tools/narration/script.json`. Its `clips` array may contain one clip or a whole course. Give each recording a unique destination and identify the learner-facing text it follows. An instruction belongs under `audio/tasks/<step-id>.ogg`. Its optional review belongs under `audio/<step-id>.ogg`. Use lower-case letters, digits and hyphens for IDs. Use `welcome.ogg` for an introduction and `retry.ogg` or `undo.ogg` for shared feedback. A custom cue can use `audio/feedback/<id>.ogg`; the lesson must request that path to play it.

```json
{
  "clips": [
    {"path":"welcome.ogg","text":"You will learn how to identify a face on a part.","source":"Welcome transcript"},
    {"path":"audio/tasks/find-face.ogg","text":"Find the flat face on the front of the cube.","source":"find-face instruction"},
    {"path":"audio/find-face.ogg","text":"A face is one surface of a solid.","source":"find-face review"},
    {"path":"retry.ogg","text":"Look for the flat surface inside the outline.","source":"Incorrect selection feedback"}
  ]
}
```

Use the same button names, values and units the learner sees. Write a sentence an instructor could read while pointing at the control. Pause between the action and any explanation. These are common edits for speech:

| On screen | Spoken text to audition |
| --- | --- |
| MITCAD, XY, 3D | “M I T Cad”, “X Y”, “three D” |
| Ø10 mm, 30 mm | “a diameter of ten millimeters”, “thirty millimeters” |
| Esc, Fix/Unfix, × | “Escape”, “Fix or Unfix”, “the X beside Profiles” |
| Configurable shortcuts or trackpad gestures | “Use the controls shown in the lesson to orbit the cube.” |

Flag homographs such as “lead” and “close”. A phrase like “close the panel” gives the voice more context. Replace slashes, isolated symbols, dense parentheticals and abbreviations with spoken English. Listen to acronyms, emphasis, numbers and command names after synthesis. Send plain text to this recipe. IPA, SSML and pronunciation annotations require explicit support and an audible test for the chosen engine.

## Render on a Windows desktop

Use 64-bit Node.js 24, npm and an FFmpeg build that includes `libvorbis`. On the test machine, the locked npm dependencies used 405 MiB and the q8 model cache used 88 MiB. The prior 100-clip course workspace, including accumulated generated WAV chunks, used 58 MiB. Budget at least 1 GiB of free disk space for this scale, with extra room for package-manager caches, longer courses and retained edits. A cold one-clip render reached about 430 MiB peak working set for the Node process. Allow roughly 1–2 GiB of available RAM as a starting estimate. This CPU workflow needs no GPU.

The commands below assume sibling directories named `MitCAD-tutorial-tools` and `my-course`. Start in `my-course`. Its `tutorial-tools.json` identifies the lesson by `id`, and `tutorials/<id>/tutorial.json` contains the same ID, course version and license.

```powershell
node --version
npm.cmd ci --prefix ../MitCAD-tutorial-tools/audio
ffmpeg -hide_banner -encoders 2>&1 | Select-String libvorbis
node ../MitCAD-tutorial-tools/audio/render.mjs --course . --cache ../voice-cache --out ../my-course-render --download
```

`npm.cmd ci` installs the versions in the toolkit lockfile, including `kokoro-js@1.2.1`. For a clean installation without a lockfile, the corresponding direct dependencies are `npm.cmd install --save-exact kokoro-js@1.2.1 @huggingface/transformers@3.8.1` in the toolkit's `audio` directory. Optional `--ffmpeg "C:\path to\ffmpeg.exe"` supplies a specific FFmpeg executable. Keep the model cache and render directory outside both repositories. Use one render directory per lesson and reuse it for every render of that lesson: a new directory starts with no cached chunks.

The first render downloads the ONNX model and tokenizer and checks their digests against the toolkit's model lock. Later runs use the local cache. The renderer uses the CPU, stock `af_heart` voice, 8-bit `q8` weights, and speaking rate 1. A 13-word independent test produced 4.05 seconds of speech in 3.4–3.6 seconds of elapsed time, including model loading and Vorbis encoding. Throughput varies with CPU and text length.

Listen to the editable Ogg files in `../my-course-render/recordings` and compare them with the buttons, live shortcut hints and diagrams. Check the opening and closing syllables, silence between sentences, pronunciation of values, and that completion audio describes the result the learner just produced. A script edit invalidates the corresponding clip. Re-run the same command without `--download` to resume an interrupted batch or perform an offline rebuild. Add `--pack` to publish the verified clips into the local course checkout.

```powershell
node ../MitCAD-tutorial-tools/audio/render.mjs --course . --cache ../voice-cache --out ../my-course-render --pack
```

The render directory contains checksummed WAV chunks, encoded clips and `release-manifest.json`. Packing writes the same manifest alongside the course's narration script and generates eight `voices-*.js` banks in `tutorials/<id>/audio`. Each clip records its text, source, duration, SHA-256 and render key. The manifest also records the model and voice fingerprints, npm package version, tokenizer assets, FFmpeg version, script checksum and encoder settings. A clean repeat on the tested desktop produced byte-identical Ogg audio. Match tool versions and compare hashes when reproducing a release on another machine.

### Voice only what changed

A whole-course render takes many minutes and rewrites every clip, so never do one for a small script change. The renderer keeps each clip whose text is unchanged from the course's last commit: it copies the committed recording out of the committed banks instead of voicing it, and the manifest records the Node and FFmpeg versions that voiced it (`renderedWith`) where they differ from the run's own. Only new and edited clips are voiced, the run ends with `N clips voiced, M kept from the last commit`, and the Git diff of the banks and manifest names only those clips. This holds on any machine, even though another Node or FFmpeg version encodes the same speech to different bytes.

Before packing, check that summary line: the voiced count should equal the clips you added or edited. If it is far larger, stop and find out why (an uncommitted script reformatting, a changed voice or model, or `--rerender`). Commit the course's narration before rendering the next change, because only committed clips are kept. `--rerender` voices every clip again; use it only when the voice, model or encoding changes on purpose.

The starter page begins with an empty audio block, so a text-only lesson opens without requesting recordings. Both `render.mjs --pack` and `banks.mjs pack` fill this block with eight deferred script tags. The banks load before the shell builds the introduction and replay controls. Commit the updated entry page with the banks and manifest.

To give an existing custom entry page the same behavior, place these two comments on separate lines immediately before the deferred `runtime/shell.js` tag. Keep hand-authored content outside the block.

```html
<!-- tutorial-audio-banks:begin -->
<!-- tutorial-audio-banks:end -->
<script defer src="runtime/shell.js"></script>
```

For a page that manages its own scripts, include one local `<script defer src="audio/voices-0.js"></script>` tag for each bank numbered 0 through 7, before the shell. The paths are relative to the lesson's entry page. Packing preserves pages that omit the markers, including their existing script order.

## Use recordings you already have

These commands use only Node.js. Pack from a directory that mirrors the paths in the script, or unpack an existing set of banks. Repacking the same script and recordings preserves its release manifest. Replacing a clip creates a manifest for the supplied recordings with updated hashes. When adding human recordings, document their contributors, source and licenses with the release.

```powershell
node ../MitCAD-tutorial-tools/audio/banks.mjs unpack ../editable-recordings --course .
node ../MitCAD-tutorial-tools/audio/banks.mjs pack ../editable-recordings --course .
```

Both tools support `--help`, `--lesson <id>` to select a lesson explicitly, and `--script <course-relative-path>` to select another narration script.

To verify the installed authoring environment, run these checks in the toolkit checkout. The integration test creates a temporary one-instruction lesson, generates its audio offline, repeats the render to exercise the cache, unpacks its bank and decodes the result.

```powershell
$env:MITCAD_AUDIO_CACHE = (Resolve-Path ../voice-cache).Path
node --test audio/banks.test.mjs audio/render.test.mjs
```

Set `MITCAD_AUDIO_FFMPEG` to the full executable path if FFmpeg is outside the search path.

## Model and recording provenance

The renderer synthesizes the author's words locally with published Kokoro weights and the stock voice file. Authors can dedicate the rights they control in their scripts and rendered recordings to CC0 and permit reuse, including AI training. The model publisher labels its weights Apache-2.0 and describes public-domain, permissively licensed and synthetic audio in its training set. The voice table identifies the stock voice. Its individual training sources and any additional voice-specific rights remain unverified. Keep these distinctions in the course's provenance record. Model weights, voice data and third-party software stay in the authoring environment and are distributed under their own terms. [Kokoro model card](https://huggingface.co/hexgrad/Kokoro-82M) · [ONNX conversion](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [Stock voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) · [Per-voice provenance question](https://github.com/hexgrad/kokoro/issues/376) · [CC0 legal terms](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en)
