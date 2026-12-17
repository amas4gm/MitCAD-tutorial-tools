# Review a tutorial

Start with [When a learner gets stuck](failure-cases.md). For each action try at least two mistakes, follow only the cues the learner sees, then check the next action and the part. Flag any case where you needed CAD knowledge, a restart or a guess to proceed. Record the step number and a timestamp for each failure and retry. Repeat each modeling exercise from its checkpoint and compare the default selections.

Use this checklist when an AI agent hands you a tutorial to review (step 3 of [how a tutorial gets made](../README.md#how-a-tutorial-gets-made)). You don't need to read the rest of the toolkit. Play the tutorial in MITCAD from the start, then send the agent a list of what to change: the step, what you saw and what you expected.

Agents: go through this list yourself before you hand a tutorial over, and put the answers in your review notes.

## Before you start

- [ ] The agent's review notes say which MITCAD version and which devices (mouse, touchpad) it tested, which checks were real UI tests and which were automated fixtures, and what it could not test.
- [ ] `node bin/tutorial.mjs check` passes. Any warning it prints is either fixed or explained in the review notes.

## Content

- [ ] By the end, the learner has made what the request asked for, and the finished result matches the stated sizes or shape.
- [ ] Every instruction is accurate: the named tool, field, menu or key exists and is spelled as MITCAD shows it.
- [ ] Each step asks for one action. A step doesn't hide a second action, such as "select the edge and press Dimension".
- [ ] New words (profile, constraint, workspace) are explained the first time the learner needs them.
- [ ] The start page's glossary lists the CAD words the lesson uses. Point to a few dotted words in the lesson: each definition is right for this lesson, and no command name (such as Sketch Dimension) is marked as a word.
- [ ] The pacing suits a first-time CAD user: no step feels rushed, and no explanation runs long.

## Mistakes and recovery

- [ ] Try one wrong action on a few steps: the wrong edge, face or plane, an extra click, Esc, Cancel. The tutorial doesn't advance, and it tells you calmly what to do instead.
- [ ] Where a mistake changes the model, the tutorial explains what changed and how to undo it.
- [ ] Close the tutorial partway and reopen it. It resumes where you were, or explains why it can't.

## Hints and input

- [ ] Each "put down the tool" step completes with Esc and also with a right-click. Every step completes however MITCAD lets you reach its result.
- [ ] On each step that says "with … selected", click empty space first, then do the action. The lesson sends you back to select it again. On each "is selected" button, try it with nothing or the wrong thing selected: it doesn't accept it.
- [ ] Pressing Esc in the middle of drawing a shape leads back to a step whose instruction is true again.
- [ ] No step asks the learner to type into a drawing tool's floating value box. Exact sizes come from Sketch Dimension.

- [ ] Steps where you click, press a key or use a gesture show a **Show the input** button, and pressing it demonstrates the right input for your device.
- [ ] The keys and gestures shown match your MITCAD settings and your device.
- [ ] On a Browser step, and on a sketch or panel step, clicking a body's eye icon hides it and the lesson says to click the eye again; showing it clears the advice.
- [ ] Each sketched feature is located by dimensions from real references, and the checks verify its position, not only that the sketch is fully defined.
- [ ] Every 3D operation starts from an angled view; no extrude or cut is watched from a flat sketch view.
- [ ] Each command panel is set up in one `panelSetup` step: the checklist ticks as values are entered, OK is held with a message until all match, and the outline is on OK. Change a matching panel (Flip in Extrude): OK is held again. Commit a wrong feature (the direction): the lesson guides Undo and reopens the panel.
- [ ] With MITCAD's window at its smallest supported size, each panel step's field is scrolled into view by MITCAD, and the outline is on that field, not elsewhere.
- [ ] At the narrowest pane, the header stays on one row: the title, then the device switch, Replay and Sound on the right, each icon the same size and each showing a hint when you point to it.
- [ ] The mouse and touchpad icons in the header are recognizable (a mouse; a touchpad with its two buttons along the bottom) and show a hint when you point to them, switching works on any screen, and an action step's instruction and demonstration change with it.
- [ ] With a touchpad in a mouse navigation scheme, each navigation step either teaches a way that works (the orientation cube for orbit) or offers Skip only when nothing counts.
- [ ] On every value step, enter a wrong number, then add an extra dimension: the lesson names each problem, Undo and Delete work, and fixing it completes the step.
- [ ] Each click demonstration lands on the thing to click: on a circle's outline, not its middle.
- [ ] The input pictures read clearly: the hand looks natural, the thumb joins the palm, and no picture can be read as a rude gesture.

## Narration

- [ ] The spoken text says the same thing as the on-screen text.
- [ ] Tool names, axes, numbers and units are pronounced correctly.
- [ ] Sound can be turned off, and Replay repeats the current clip.

## Look and layout

- [ ] The tutorial uses the shared look. Any course styling is listed in the review notes with its reason (see [Visual style](style.md#visual-style)).
- [ ] The highlight and the callout don't cover what you need to see, in both a wide and a narrow MITCAD window.
- [ ] Images read well and have no transparent background.
- [ ] The tutorial looks right in both MITCAD themes: switch Preferences › Display › Theme and show the next step.
