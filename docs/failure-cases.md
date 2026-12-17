# When a learner gets stuck

Use these cases **before writing a step** and again in the MITCAD window before release. They come from testing Meet MITCAD 0.6.0 in MITCAD 0.91.0 for Windows. Recheck on the target build. The numbers identify where to reproduce the case in that course. The recovery rules apply to any lesson that uses the same controls.

For each step record what the learner can see, at least two ways to miss the goal, the evidence that the model changed, the recovery action and the next successful action. Record the window with the instructions and target visible. Save the guide log and dimensions alongside the recording. An error message alone does not demonstrate recovery.

## Before the first click

* Check the first screen of the task before using the wheel or programmatically scrolling to a button. A test harness that scrolls the button into view can conceal an unreachable-looking recovery. At step 14 a misplaced keystroke turned the part sideways and the button to recover was below the fold. The shared shell now puts **No box? Try again** beside the task heading and offers **More ↓** and **Top ↑** in the progress row when the task overflows. Try both at the smallest supported size.

* At 1280 × 800 the welcome image filled the visible pane. Clicking the image and pressing Enter did nothing. Provide a visible route to the start controls above large images. Use the shared start shortcut. Confirm that a learner can find both choices without knowing what a scrollbar means.
* Click an adjacent tool, an empty area, a menu entry and an already selected tab. Close the menu before confirming. Check which tab is actually active. If the instruction changes, clear the previous hint. Test a double click and keyboard activation.
* Switch input devices in the middle of a step. Check the instruction, demonstration and what the guide accepts. A mouse wheel test does not establish touchpad behavior. For navigation, watch the action MITCAD logged. The native UI test driver can send a middle-button drag even when a desktop controller cannot.

## Drawing and selection

**Steps 3–4 can affect step 14.** Reopen the workspace menu during Design confirmation. Esc can confirm the current workspace while the popup stays visible into the sketch. In one run typing 30 and pressing Enter closed the popup, leaving the width editor showing 40. Try this with Design already selected. After advancing, explicitly close any remaining menu. If the number did not change, click the editable number, select its contents and type again. A screenshot of the model alone misses this failure. Include the menu and editor in the window recording.

When starting at a checkpoint, show the Zoom input, switch to touchpad and immediately back to mouse. The guide reported “Too many calls” (20 per second). Reuse placement and progress on a device switch. Combine rapid switches, update the last device and discard a queued refresh if the learner has advanced. Repeat the test without a polling observer.

| Trigger | Failure observed or risk | Recovery to test |
| --- | --- | --- |
| Steps 6 and 31. Cancel the plane picker or rotate away before selecting. | A guide for a plane can stay open with no picker. A face filter can accept the top or back. | Bring back Create Sketch if the picker closes. Check the plane, face normal and origin. If a wrong sketch was added, guide Undo and restore the view. |
| Steps 8–9 and 33–34. Click the first point, press Esc once, then obey the second instruction. Repeat with two Esc presses. | A tool can stay on after losing a point. The next click starts over. Undo removed Sketch1 in the rectangle test. On the circle the hold blocked the very click suggested by the message. | Check whether a shape exists. Use `cancelIfEmpty` for a pending point and `lostInput` for a closed tool. Release the old hold with a guide that ends on selection mode. Use Undo only after proving a new edit exists. |
| Steps 9 and 34. Cross an axis, make a tall rectangle or draw a small circle near a boundary. | Size alone can pass a shape outside the intended region. A snapped center can leave no room for both dimensions. | Validate the region, remaining degrees of freedom and space for the final size. Explain what to change. Verify a redraw. |
| Steps 10 and 35. Draw a second shape while asked to put down the tool. Finish immediately, then repeat while waiting. | A tool-exit guide watches tool state. It can admit drawing clicks. The next edge lookup fails with two shapes. | Use `undoUnexpected` with a shape count. Check both during the step and on completion. Undo one addition and recheck. Finish by right-click and by Esc. |
| Steps 11–12, 16–17 and 36–37. Pick a corner, axis, wrong edge, center or multiple objects. Then clear a correct pick. | The same kind of entity can belong to a different curve. Starting Dimension with no selection changes its next required input. | Verify the exact sketch and curve and that only one is selected. Use `keepsSelection`. Put the circle demonstration on its rim. |

## Numbers, camera and controls

**Steps 15, 40 and 46.** While the guide asks for Esc, place another measurement and enter a number. At step 40 a 13 mm distance committed alongside the 10 mm diameter, and the guide advanced to the next tool with that distance still present. Count dimensions on tool exit as well as shapes. Guide Undo for just the extra addition and return to the exit step. Do this before prompting for another distance, which could overconstrain the sketch.

1. **Claim a box is visible without placing it.** On each label step press the confirmation immediately. On the following value step type the requested number and press Enter. Watch the camera and the log. In Meet MITCAD, 30 turned the sketch to Left and 15 turned it to Top. The guide then refused Sketch Dimension. The bridge does not expose a reliable flag for this editor. Give the learner a way to repeat that measurement on both steps. Use `repeatInput` to close the tool, restore the sketch view and repeat the pick. Never ask the learner to click into a moving drawing-tool box.
2. **Place the label where the instruction says.** At 1280 × 800 a label below the cube opened Visual Style in step 42. A click inside the face, clear of the circle and toolbar, worked. Offer a fallback in the instruction. Try the shortest pane, a large window and a moved camera. Find the correction, restart button, OK and the required panel fields without relying on prior knowledge of scrolling.
3. **Make an editable mistake.** Test empty input, a wrong number, Enter before the next card, one more dimension, Undo, and double-click editing. Compare the count and driving values before redirecting anyone. A placed measurement should be edited or undone. A missing one should be placed. Test that Enter after a typo has not turned a retry into a view shortcut. When the next step assumes the tool stayed on, use `requiresTool`.
4. **Use the wrong reference.** Draw the center at (15, 14) on the 30 mm face. Measure 15 mm from the bottom before the left on step 43. Both coordinates are now 15 and the position check used to pass. Read the sketch feature definition. Match the driving dimension ID to its center point and projected line. Check the line endpoints in the solved sketch. The left edge has x = 0 at both ends, the bottom edge has y = 0. Repeat with the opposite edge. Check both references, position, degrees of freedom and the final solid. Avoid hard-coding the curve IDs.
5. **Keep the viewport usable.** Click the Browser eye, its parent eye and a name separately. Switch the Timeline playback controls, pan far away, orbit with the view cube and zoom off the model. Test recovery via Fit and the named view. Verify a hold with an extra input during each countdown.

## Commands and recovery

**Step 50, test both starts.** With the supplied checkpoint, Extrude selected the disk. On the cube made from scratch, the blue area surrounded the circle. In both runs the bridge could report one profile with no region identity. All and Cut then left either the intended cube (24,643.806 mm³) or a cylinder (2,356.194 mm³). Ask for a visual check before OK. Clear Profiles with × and click inside the circle. When identity is missing, label the count honestly. Verify the result after OK, guide Undo for the cylinder and reopen Extrude. Cover wrong regions even when the checklist looks complete.

For each panel try empty profiles, a wrong region, an extra pick, premature Enter, Cancel, a correct setup followed by a change and a commit with a setting outside the checklist. In Meet MITCAD a 5° taper passed the cube checklist and changed the volume. Flipping the cut away from the cube changed its operation.

* Validate the committed feature independently of the panel. Include count, volume, operation and extent. Hold OK again when a value changes after release. Test the interval before the watcher polls.
* Verify the **assembled step objects**. Two entries for the same key in a JavaScript object silently replaced both Extrude Undo rules with `commitsPanel`. On the failed cube, Check again repeated the failed check and the guide refused Undo. Keep both options on one object. Exercise failures detected on completion and by the panel watcher.
* Cancel and reopen with the existing sketch. Try Undo with nothing new to undo. A repair that undoes the prior valid operation fails the test. Press Esc during recovery. Verify the learner can resume the repair.
* Close and reopen the lesson at least once per exercise. Verify the design, source of the checkpoint and first usable instruction. Keep the learner's design and save prompts intact.

## Checks an author can run

In the course's own test, after building the step array, import `recoveryProblems` from the toolkit. This inspects data without loading course files or executing the lesson. Adjust the path to your checkout.

```js
import assert from "node:assert/strict";
import {recoveryProblems} from "../../MitCAD-tutorial-tools/bin/check-recovery.mjs";
assert.deepEqual(recoveryProblems(lesson.steps), []);
```

Run `node --test tests/*.test.mjs` in the toolkit and the course's model checks. Then run the [native test procedure](testing.md). Keep recorded native actions, test-only page button presses, automated fixtures and untested hardware separate in review notes. Avoid high-rate observers. MITCAD limits bridge calls, and an observer can itself cause failures. Rerun any rate-limit failure with the observer off.
