# Teaching and interaction style

Write for someone who can use a computer and may be opening a 3D application for the first time. Name the thing they will make, what they can already see, and what will change after their next action.

## Introduce, act, review

- Introduce a concept where the learner first needs it. “The 3D viewport is where you build and view your part.” A single **OK** is enough for this kind of explanation. A workspace groups tools for a kind of work; explain that before asking someone to choose Design.
- Give each instruction one observable action. Selecting Rectangle, placing its first corner, placing the opposite corner and ending the tool are separate actions. Use the exact visible tool or field name. Include the expected result when it helps the learner tell that the action worked.
- In a live lesson, write the detector before the instruction. A step such as “Ground this base” can watch that occurrence’s `grounded` flag. If a menu opening or a tool exit has no detectable event or state, include it as navigation toward a detectable outcome or omit it. A live watcher advances immediately on verified evidence. Learners can ask questions at any point.
- Verify the action with native UI state or geometry. A highlighted kind of edge still includes many edges. If correctness depends on which edge, prove it from the design or the resulting constraint before advancing. A tool already selected or a tab already active may satisfy a state check immediately. When discovery matters, let the learner locate the control before checking it.
- Credit success as soon as it is verified. Start the spoken explanation on completion. Center ordinary reviews immediately. Use a short, visible countdown only when there is a changed result worth looking at. Hold commands, picking and navigation during a locked pause. Allow camera controls for a deliberate inspection. Keep **Leave Tutorial** available.
- In a review, explain what the action did to the model. “The square encloses a flat region. Extrude gives that region depth.” Give the learner **Continue**. In a live lesson, give the same short explanation in the conversation and wait for the learner’s next action.

## Native guidance and recovery

- Use the smallest supported semantic target. Dock the lesson on the right for Browser or left-side Timeline features and on the left for ordinary modeling. Check where the actual callout lands in a narrow window. When a callout masks the object and finer targeting is unavailable, put the observation in the lesson pane. [Native targeting and limits](runtime.md)
- Use the shared hints library to read current shortcuts and navigation bindings for the learner’s device. Display real keycaps, modifiers and the corresponding mouse or touchpad motion. Ask which device the learner has if the host cannot distinguish the hardware. Keep narration neutral when the actual binding can vary.
- Start with a prompt. If the learner waits or uses the wrong input, demonstrate the requested action toward its target. On an incorrect harmless input, give one calm retry cue. If the model changed, explain what changed and guide Undo. Verify the repair before proceeding. When a restart is necessary, use a known checkpoint and honor MITCAD’s save prompt.
- Validate boundaries a beginner can cross. Try the wrong plane, side or quadrant, an extra shape, a stale selection, Esc while a tool is active, an early OK or Cancel, and reopening the lesson. Verify geometry numerically when the lesson promises a size, orientation, hole or fully constrained sketch.

## Text, voice and layout

Use short, concrete sentences. Use “select” for a choice, “click” when the action is specifically a click, and “press” for a key. Explain words such as profile and constraint when their effects are visible. Keep hints specific and neutral. State an observable result or the next corrective action. A learner who has simply arrived at an information card can read it and press OK.

Use the compact blue native-size theme, system font, visible keyboard focus, progress indication, and labeled replay and sound controls. Keep the learner’s drawing and the current target visible. Reserve centered presentations for introductions, explanations and the result. Avoid extra authorship banners in courses intended for upstream distribution.

The spoken script is an edited reading of the on-screen instruction. Write “thirty millimeters” for `30 mm`, “X Y plane” for `XY`, and “Escape” for `Esc`. Listen to changed clips while performing the step. Adjust the words in that clip if the voice runs words together or reads a symbol literally. Use the same pronunciation throughout a course. [Pronunciation examples, auditioning and regeneration](audio.md)
