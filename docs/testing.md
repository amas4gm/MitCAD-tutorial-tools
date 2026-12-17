# Test a tutorial in MITCAD

Turn the [failure cases](failure-cases.md) into a test plan for each step. Exercise controls before and after a hold, verify repair without losing earlier work and check the finished solid. Run the whole path from an empty design as well as from the checkpoints. Save recordings with step numbers and separate what the driver observed, what a fixture simulated and what still needs a person or device.

A browser preview can help with typography and narrow layouts. Run the course inside MITCAD to check native controls, active input bindings, guide holds, model changes and audio playback from the installed package.

## Start a course on Linux

1. Commit the built course to its Git repository. Its root contains `mitcad-tutorials.json`, and its lesson has a `tutorials/<id>/tutorial.json` manifest.
2. In MITCAD, open **Help › Tutorials › Sources › Add Source**. Choose the local Git repository or supply its repository URL. After changing a previously added source, use **Sources › Update**.
3. Select the course and choose **Start**. MITCAD opens a new design for the tutorial. If prompted, install the official web browser component and restart MITCAD.
4. A third-party source needs a working Chromium sandbox on Linux. If MITCAD reports that the sandbox is unavailable, check the upstream instructions for your distribution's user namespace or setuid helper configuration. Open the course in a fresh app session if this session previously opened **Component from Web**. [Tutorial sources and sandbox support](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/tutorials.md#what-a-page-cannot-do) · [Browser component](https://github.com/mitcad/Mitcad/blob/v0.79.0/docs/development.md#the-web-browser-component)

## Preview a reviewed local course on Windows

MITCAD 0.79 supports its public tutorial source on Windows. It requires a browser sandbox for third-party sources, and its Windows component does not yet provide one. Its upstream UI tests have a process-scoped allowance for their own local fixtures. The author preview uses that test entry point for a specific local Git commit. It is intended for someone who has reviewed the course code and assets. [Upstream test harness](https://github.com/mitcad/Mitcad/blob/v0.79.0/tools/ui-tutorials-test.py)

Install Git for Windows, MITCAD and its official web browser component. Use **Help › Tutorials** to open an official tutorial once if the component needs installing. From the toolkit folder, launch the reviewed local repository's committed HEAD in PowerShell:

```powershell
$course = 'C:\courses\my-course'
$preview = .\bin\preview-windows.ps1 -Course $course
$preview | Format-List
Get-Content -LiteralPath $preview.Log -Tail 40
```

For a manual review before launch, prepare the same source and inspect its commit:

```powershell
$prepared = .\bin\preview-windows.ps1 -Course $course -PrepareOnly
$prepared | Format-List
git -C $course show --stat $prepared.Commit
git -C $course ls-tree -r --name-only $prepared.Commit -- mitcad-tutorials.json tutorials
```

Inspect the actual lesson scripts, assets and design files at the reported commit. For a committed checkout, `git -C $course show "$($prepared.Commit):tutorials/<id>/tutorial.json"` reads the exact manifest you are about to run. Build and commit intended edits yourself before starting if the snapshot omits them. A bare Git repository is also a valid `-Course`.

```powershell
$preview = .\bin\preview-windows.ps1 -Course $course -ReviewedCommit $prepared.Commit
$preview | Format-List
Get-Content -LiteralPath $preview.Log -Tail 40
```

The optional `-ReviewedCommit` pin detects a different HEAD between manual review and launch. Each run has its own source, settings, browser profile, projects, autosaves, tutorial data and log in the reported session folder. The visible MITCAD window opens with MCP and recovery disabled. Its native driver opens **Help › Tutorials**, waits for the named course, selects **Start**, verifies a live page bridge and leaves the window open for you. Look for `Tutorial page loaded:` with `(bridge: yes)`. A log line starting with `TestDriver: FAIL` describes an unsuccessful launch. The script returns process and log information immediately.

| Option | Use |
| --- | --- |
| `-Course` | Required local root of the course's working or bare Git repository. |
| `-PrepareOnly` | Check the installed app and component, create the local snapshot and driver, and report their paths. No app window opens. |
| `-ReviewedCommit` | Optional full commit hash. The launcher refuses a different HEAD when you provide a pin. |
| `-TutorialId` | Choose the lesson when the source contains multiple tutorial folders. Use the same ID for preparation and launch. |
| `-MitcadPath` | Path to `mitcad.exe`. Discovery checks the per-user and all-users installations and then PATH. Keep the matching `mitcad-cli.exe` beside it. |
| `-BrowserComponent` | Installed version folder containing `component.json`, the browser DLL and its helper. Automatic discovery reads the official installation's `browser/current.json`. The preview checks the manifest and files and the known component ABI for MITCAD 0.78/0.79. MITCAD verifies the loaded module when it opens the tutorial. |
| `-SessionRoot` | An existing writable local directory for short, unique temporary session folders. Defaults to the system temporary directory. |

The native test allowance and profile paths apply to the preview process. No source is added to the normal installation. Keep the session while using the preview. After closing its window, you can remove the individual session folder shown in the output.

### Windows Command Prompt alternative

This route uses Git for Windows, Notepad and MITCAD. Open a fresh **Command Prompt** (`cmd.exe`) in the toolkit folder. The commands below use interactive Command Prompt syntax. Set `COURSE` to the reviewed local repository. Create a fresh session and freeze the committed source:

```bat
set "COURSE=C:\courses\my-course"
set "RUN=%TEMP%\mct-%RANDOM%-%RANDOM%"
mkdir "%RUN%"
git -C "%COURSE%" rev-parse HEAD
git clone --bare --no-local "%COURSE%" "%RUN%\source.git"
git -C "%RUN%\source.git" rev-parse HEAD
git -C "%RUN%\source.git" ls-tree -d --name-only HEAD:tutorials
copy "bin\windows-preview.mitcad-ui" "%RUN%\preview.mitcad-ui"
echo file:///%RUN:\=/%/source.git
notepad "%RUN%\preview.mitcad-ui"
```

Continue when both commit hashes match your reviewed revision. If `mkdir` reports an existing folder, choose a fresh `RUN` before cloning. In Notepad replace `file:///C:/example/source.git` with the printed local file URI. Encode spaces as `%20`. For paths containing other special characters, the toolkit's Node runtime can print the encoded URI with `node -p "require('node:url').pathToFileURL(process.argv[1]).href" "%RUN%\source.git"`. Replace all three occurrences of `meet-mitcad` with your tutorial folder ID if it differs. Save the file under its original `.mitcad-ui` name. [Editable driver template](../bin/windows-preview.mitcad-ui)

Use the component selected by this installation. Set `MITCAD_APP` to your installed executable if its location differs. Read `current.json` and enter its `version` value at the prompt:

```bat
set "MITCAD_APP=%LOCALAPPDATA%\Programs\Mitcad\bin\mitcad.exe"
set "BROWSER_ROOT=%LOCALAPPDATA%\Mitcad\Mitcad\browser"
type "%BROWSER_ROOT%\current.json"
set /p "COMPONENT_VERSION=Installed component version: "
set "MITCAD_BROWSER_COMPONENT_DIR=%BROWSER_ROOT%\%COMPONENT_VERSION%"
type "%MITCAD_BROWSER_COMPONENT_DIR%\component.json"
```

The manifest should show the same version and a Windows platform. If the component is missing, open an official MITCAD tutorial to install it first. Put the preview's settings, projects, autosaves, caches and browser data in this session. The final command opens the course in a new visible MITCAD window and waits for you to close it:

```bat
for %A in (SETTINGS AUTOSAVE PROJECTS THUMBNAIL CRASH LIBRARIES TUTORIALS TUTORIALS_WORK WEB_PROFILE WEB_DOWNLOADS DEBUG_LOG BROWSER_COMPONENTS PRINT_LIBRARY MCP_DISCOVERY CHAT TEXTURES) do set "MITCAD_%A_DIR=%RUN%\%A"
set "MITCAD_TEST_INPUT=%RUN%\preview.mitcad-ui"
set "MITCAD_TEST_UNSANDBOXED_TUTORIALS=1"
set "MITCAD_START_PAGE=0"
set "MITCAD_NO_UPDATE_CHECK=1"
set "MITCAD_RESULT_STORE=off"
set "MITCAD_LANGUAGE=en"
set "QT_FORCE_STDERR_LOGGING=1"
start "" /wait /d "%RUN%" "%MITCAD_APP%" --ui=qt --no-mcp --no-recovery 2>"%RUN%\mitcad.log"
```

After closing the preview, run `findstr /c:"(bridge: yes)" /c:"TestDriver: FAIL" "%RUN%\mitcad.log"` to check the launch. Close this Command Prompt to discard its environment settings.

### Run the prepared driver manually

For native debugging, `-PrepareOnly` exposes the exact driver and environment for its frozen source. Inspect both before starting. To launch that specific session manually, run this in the same PowerShell session where you set `$prepared`. The child inherits the listed variables. The `finally` block immediately restores your shell environment.

```powershell
Get-Content -LiteralPath $prepared.Driver
$variables = Get-Content -LiteralPath $prepared.EnvironmentFile -Raw | ConvertFrom-Json
$variables | Format-List
$before = @{}
try {
    foreach ($item in $variables.PSObject.Properties) {
        $before[$item.Name] = [Environment]::GetEnvironmentVariable($item.Name, 'Process')
        [Environment]::SetEnvironmentVariable($item.Name, $item.Value, 'Process')
    }
    Start-Process -FilePath $prepared.Mitcad -WorkingDirectory $prepared.Session -PassThru `
        -ArgumentList '--ui=qt','--no-mcp','--no-recovery' `
        -RedirectStandardError $prepared.Log -RedirectStandardOutput (Join-Path $prepared.Session 'stdout.log')
} finally {
    foreach ($key in $before.Keys) {
        [Environment]::SetEnvironmentVariable($key, $before[$key], 'Process')
    }
}
```

## Check the experience as a learner

- Start from the welcome screen in a fresh design. Check names and first-time explanations at your normal window size. Replay an instruction at a comfortable volume.
- Follow one correct action. Listen for its completion explanation, observe the review interval, and continue into the next instruction. Check that the control being described remains visible as the tutorial pane moves.
- On a guarded sketch step, choose the wrong plane or click the wrong location. Check that the step stays active, the hint points to the intended control and the sketch contains the expected number of entities. Try another click during a completion hold. Then choose **Leave Tutorial** and confirm the design responds normally.
- Use a real touchpad for the touchpad path. Check the displayed gesture against the current MITCAD navigation settings. If the chosen device has no binding, follow the lesson's fallback. A mouse-only test cannot establish touchpad usability.
- Inspect the resulting model. Compare measured dimensions, feature order and sketch degrees of freedom against the authored learning goal. For Meet MITCAD, check both fully defined sketches, the 30 mm cube and the 10 mm through-hole. Reopen a checkpoint and check that progress resumes as described.

## Test with an agent's computer access

An authoring agent can play most of a course through computer access, but some inputs need a person or a workaround. Record which steps were played for real, which were worked around, and which were left for a person.

- Use the preview window `bin/preview-windows.ps1` launched, not the learner's own MITCAD. Opening MITCAD by name starts an ordinary copy with the user's profile. If the desktop shell comes to the front, click the preview window's title bar to bring it back.
- The preview runs the commit it was launched from. After changing the runtime or syncing a course, launch a new preview to test the change.
- Computer-access tools have no middle-button drag, and a middle-drag sent with `SendInput` from a script did not reach MITCAD 0.83 (the log showed nothing). Dragging the view cube with the left button orbits and completes an orbit step. Shift with the scroll wheel zooms; because a wheel zoom moves toward the pointer, MITCAD 0.83 also counts it as a pan, so a pan step done that way is a workaround, not a real pan test. For a real middle-button drag, ask a person with a mouse.
- Keyboard focus stays in the lesson pane after any click there (Continue, Show the input). Digits typed then run the standard-view shortcuts (1–7) instead of reaching a drawing tool's value box: the log shows `View left` and the sketch turns edge-on. Check the log after every typed step.
- A touchpad path needs a real touchpad: scroll events from the agent are not touchpad gestures.
- The preview log has a `Guide: step …` line for each guide event. Use it to confirm what MITCAD accepted, refused or held.
- On each action step, press **Show the input** and switch devices once with the header switch.
- After placing a point in a drawing tool, press Esc once, then twice, and check that the lesson goes back to a step that matches what is on screen.
- Read the preview log after a person reports a stuck step: `value not typed in diameter, not its 10 mm` showed that a learner was clicking the moving value box instead of typing.

For text-only live guidance, the toolkit's [native circle test driver](../live/native-circle-smoke.mitcad-ui) exercises an XY plane mismatch, circle creation, held extra input and release. The native run passed 50 driver steps on Windows MITCAD 0.79. The [live agent playbook](../live/README.md) explains the separate MCP subscription and state checks.
