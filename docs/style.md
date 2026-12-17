# Teaching and interaction style

Write for someone learning to use a computer as well as a 3D view. Name the thing they will make, what they can already see, and what will change after their next action.

Before drafting, work through [the failure cases](failure-cases.md). Show where to point, which button to hold, when to release it and what moves. Distinguish pressing the wheel from rolling it. Say which pane to point into before scrolling. Keep a way to start above the fold. Tell the learner what to look for before typing and what to do if the box is missing. Explain how to get back when the part disappears. Pair color with location or shape, for example “inside the circle”. A confirmation alone cannot tell you what the learner did.

## Introduce, act, review

At each transition ask what changed in the model. When the task teaches a reference, test the reference itself. A circle can already be halfway across a face before the learner adds any dimensions. A single selected profile can be the region outside the circle. Show what the learner can verify on screen and check the resulting feature.

- Introduce a concept where the learner first needs it. “The 3D viewport is where you build and view your part.” A single **OK** is enough for this kind of explanation. A workspace groups tools for a kind of work; explain that before asking someone to choose Design.
- Give each instruction one observable action. Selecting Rectangle, placing its first corner, placing the opposite corner and ending the tool are separate actions. Use the exact visible tool or field name. Include the expected result when it helps the learner tell that the action worked.
- In a live lesson, write the detector before the instruction. A step such as “Ground this base” can watch that occurrence’s `grounded` flag. If a menu opening or a tool exit has no detectable event or state, include it as navigation toward a detectable outcome or omit it. A live watcher advances immediately on verified evidence. Learners can ask questions at any point.
- Verify the action with native UI state or geometry. A highlighted kind of edge still includes many edges. If correctness depends on which edge, prove it from the design or the resulting constraint before advancing. A tool already selected or a tab already active may satisfy a state check immediately. When discovery matters, let the learner locate the control before checking it.
- Credit success as soon as it is verified. Start the spoken explanation on completion. Center ordinary reviews immediately. Use a short, visible countdown only when there is a changed result worth looking at. Hold commands, picking and navigation during a locked pause. Allow camera controls for a deliberate inspection. A navigation step (zoom, pan, orbit) completes on the first movement, so the shared runtime gives the learner a few seconds with the camera free to see what the gesture does before the review. Keep **Leave Tutorial** available.
- In a review, explain what the action did to the model. “The square encloses a flat region. Extrude gives that region depth.” Give the learner **Continue**. In a live lesson, give the same short explanation in the conversation and wait for the learner’s next action.

## Native guidance and recovery

- Use the smallest supported semantic target. Dock the lesson on the right for Browser or left-side Timeline features and on the left for ordinary modeling. Check where the actual callout lands in a narrow window. When a callout masks the object and finer targeting is unavailable, put the observation in the lesson pane. [Native targeting and limits](runtime.md)
- Use the shared hints library to read current shortcuts and navigation bindings for the learner’s device. Display real keycaps, modifiers and the corresponding mouse or touchpad motion. Keep narration neutral when the actual binding can vary.
- Set up a command panel in one step. List every value in one instruction and a checklist, let the learner fill them in any order, and hold OK until they all match (`panelSetup`). A wrong choice is caught before it makes a feature. Point at OK itself (`{panel_button:"ok"}`); never outline a field for a step whose action is OK.
- Order a panel's instruction the way MITCAD reacts. A button that changes other inputs comes before them: in Extrude, Flip comes before Operation, because flipping out of the body switches Cut to Join. Write the setup as short ordered parts ("Profiles: … Extent: All. If the preview points away from the cube, click Flip. Operation: Cut, last, because Flip can change it."), and say that OK stays locked until the checklist is complete.
- Plan for a wrong feature anyway. A checklist covers only what it lists (not a direction), so give every panel step `undoOnFailure`: the lesson guides Undo and returns to the step that opens the panel. Never let a committed but wrong feature end in "Check again" with no way forward.
- Point to a field the learner can actually see. MITCAD scrolls a panel to a target field once; if the learner scrolls it away, the runtime says how to bring it back.
- Keep a selection the next step depends on. When a step says "with the line selected, choose…", the learner can still click away first. Guard it (`keepsSelection`) so that losing the selection sends them back to select it, and check a selection the learner confirms with a button.
- Expect the eye icon. A Browser row has an eye beside the name that hides the body, and a beginner aiming for the row can click it. Say to click the name, and let the runtime notice a hidden body and say how to show it again.
- Give every icon-only control a hover and focus hint in words (`data-hint`), as well as its screen-reader label. Keep the header to one row of same-sized icons: the lesson pane is narrow, and text buttons there wrap and push each other out of line.
- Complete a step on the state MITCAD reaches, never on one particular input. A tool can be put down with Esc or a right-click, a panel closed with OK or Enter, a view changed by mouse, touchpad or view cube: accept them all. Waiting for one key leaves a learner who used another way stuck. Name the common ways in the instruction too: "press Esc once, or right-click, to end the tool".
- Let the learner switch between mouse and touchpad at any point. The welcome screen asks which device they are using, because MITCAD cannot tell; after that the shared header keeps a mouse and touchpad icon switch on every screen (icons, so it fits a narrow pane; each has a text label for screen readers). Switching on an action step shows that step again with the other device's instruction, keys and demonstration. Don't hide the switch or lock a course to one device.
- Put the demonstration where the input goes. A drag drawn mid-view over the model teaches a selection box, not an orbit: the runtime draws the orientation-cube and Pan-button fallbacks at those controls.
- When a review says a sketch is fully defined, name the constraints the learner added ("with the three constraints we added, the diameter and the two distances") and say how to see it in MITCAD: the curves are no longer blue, and the sketch status says Fully constrained.
- Offer another way before skipping. When the learner's device has no gesture for an action, use a control MITCAD counts as that action (the orientation cube's drag orbits) and skip only when there is none.
- Draw inputs so they read at a glance and can't be misread. The shared touchpad pictures show a solid right hand tilted in from the lower right, with the touching fingers extended, the other fingers visibly curled and the thumb joined to the palm. A single raised finger on a fist reads as a rude gesture and two raised fingers as a peace sign, so never draw those. A tap is shown as the hand raised over a faint landing mark, then pressing, then a ripple; a pinch opens the thumb and index finger into a V; a slide leaves a faint trail. Keep new pictures original: use common conventions from icon sets as inspiration only, never copy their shapes.
- Aim the demonstration at what the learner must click. MITCAD centres it on the target's rectangle, which misses an outline (a circle's middle is inside the disk): give the step `demoAt`.
- Show the input whenever it can be shown. The shared runtime adds a **Show the input** button to every step for which `LessonHints` returns a demonstration; pressing it plays the demonstration on demand, in addition to the automatic one after a mismatch or eight seconds of inactivity. Don't hide it, rename it or replace it with a course-made button. Give action steps a specific target, `keys` or `navigate` so a demonstration exists. Whole-viewport, plane, Timeline and panel-commit targets have none, by design: there, describe the input in the instruction.
- Start with a prompt. If the learner waits or uses the wrong input, demonstrate the requested action toward its target. On an incorrect harmless input, give one calm retry cue. If the model changed, explain what changed and guide Undo. Verify the repair before proceeding. When a restart is necessary, use a known checkpoint and honor MITCAD’s save prompt.
- Expect Esc. A page can't stop the learner pressing it, and inside a drawing tool it takes back the point in progress. Every step after a placed point and before the shape is accepted must notice the loss and send the learner back with an instruction that is true again (`lostInput`). Never leave an instruction on screen that the model no longer matches. A test can stand in for the watcher: when a second click finds no shape, say that Esc took back the first point and ask for one more click.
- Plan for the wrong number. Enter closes a dimension's value box, so a typo leaves a placed dimension the instruction no longer matches, and the still-active tool can add more. The check names what went wrong and how to fix it ("The diameter is 20 mm. Press Esc to put down Sketch Dimension, then double-click the 20 mm value…"; "press Undo until only the dimensions the lesson asked for are left"), and the step leaves Undo and Delete free.
- Size shapes with Sketch Dimension. Have the learner draw at a rough size by clicking, then select the curve and type the exact value into the dimension box, which opens where they click. Don't ask them to type into a drawing tool's floating value box: in MITCAD 0.83 the lesson pane keeps the keyboard, so the digits change the view instead.
- Teach the real way to place a feature. Locate a hole or other feature with dimensions from the edges it is measured from (15 mm from two edges puts a hole in the middle of a 30 mm face), not with Fix wherever it was clicked, and not with a shortcut that skips the idea. Check the position numerically.
- Show 3D operations in 3D. A sketch on a face opens looking straight at it, and the view stays there after Finish Sketch. Before an Extrude, a cut or anything else whose result is depth, have the learner turn the view to an angle (Home view), so they watch it happen.
- Validate boundaries a beginner can cross. Try the wrong plane, side or quadrant, an extra shape, a stale selection, Esc while a tool is active, an early OK or Cancel, and reopening the lesson. Verify geometry numerically when the lesson promises a size, orientation, hole or fully constrained sketch.

## Text, voice and layout

Number a lesson that belongs to a series: title it "Series NN: Lesson name" ("Intro to CAD 01: Meet MITCAD") in `tutorial.json`, in `course.js` (with `shortTitle` "Series NN") and in the page title, and set `tutorial.json`'s `order` to the same number so MITCAD lists the series in order.

Use short, concrete sentences. Use “select” for a choice, “click” when the action is specifically a click, and “press” for a key. Explain words such as profile and constraint when their effects are visible. The shared glossary backs this up: the start page lists the CAD words a lesson uses, and the lesson text marks each word's first use in a block with a dotted underline that shows the definition on hover, focus or tap. Still explain a word in the text where it matters; the glossary is for a learner who missed it or forgot. Write course text so the glossary words read naturally, and add a course entry for a word the shared list lacks. Keep hints specific and neutral. State an observable result or the next corrective action. A learner who has simply arrived at an information card can read it and press OK.

The spoken script is an edited reading of the on-screen instruction. Write “thirty millimeters” for `30 mm`, “X Y plane” for `XY`, and “Escape” for `Esc`. Listen to changed clips while performing the step. Adjust the words in that clip if the voice runs words together or reads a symbol literally. Use the same pronunciation throughout a course. [Pronunciation examples, auditioning and regeneration](audio.md)

## Visual style

The shared runtime owns how every tutorial looks. Use `runtime/lesson.css` and the existing classes as they are. A course supplies content: text, steps, checks, narration and images.

**Keep**
- The page shell from the starter. Its `<body>` stays empty, and the runtime builds the lesson.
- `runtime/lesson.css` unchanged. `node bin/tutorial.mjs check` fails if it differs from the pinned version.
- MITCAD's light or dark theme, the system font, the visible keyboard focus outline, the progress bar and labeled replay and sound controls.
- The learner's drawing and the current target in view. Use centered presentations only for the introduction, explanations and the finished result.

**When a course may add styling**

Add course styling only when:
1. the shared stylesheet has no style for something the lesson needs, or
2. the person who requested or reviewed the tutorial explicitly asks for a visual change.

Then make the smallest change that does the job:
- Put it in one course stylesheet, `course.css`, loaded after `runtime/lesson.css`. Don't use `<style>` blocks or `style` attributes.
- Target only the specific element. Don't restyle shared classes, page-wide elements or the theme.
- Use the shared colour variables (`var(--blue)`, `var(--border)` and so on), never literal colours, so the change works in both light and dark themes.
- Above each rule, write a comment giving the reason: the missing case or the reviewer's request.
- In the review notes, list each addition so the reviewer can see it.

`node bin/tutorial.mjs check` warns about each of these, but doesn't fail. Treat every warning as something to fix or to justify in the review notes.

If the same addition shows up in more than one course, propose it as a change to the toolkit's runtime instead.

**Images**

Use an image only to show what the learner will make or has made (`intro.image` or a result). Give it `alt` text describing the result and its real `width` and `height`. Use a plain MITCAD capture without drawn annotations. The image must read well on both the light and the dark theme: use an opaque background, such as MITCAD's own viewport, never a transparent one, and don't rely on the page colour behind it.

**Don't add**
- Changes to the theme, fonts or layout made for taste alone.
- Authorship banners, logos or credits in courses meant for upstream distribution.
