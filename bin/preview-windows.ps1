# Windows PowerShell 5.1 or PowerShell 7. See docs/testing.md.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Course,
    [string]$ReviewedCommit,
    [string]$TutorialId,
    [string]$MitcadPath,
    [string]$BrowserComponent,
    [string]$SessionRoot = [IO.Path]::GetTempPath(),
    [switch]$PrepareOnly
)
$ErrorActionPreference = 'Stop'

function Read-Git {
    param([string]$At, [string[]]$Arguments)
    $lines = & git -C $At @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Git failed in '$At': git $($Arguments -join ' ')" }
    return $lines
}

if ($env:OS -ne 'Windows_NT') { throw 'Use this author preview on Windows.' }
$source = (Resolve-Path -LiteralPath $Course).ProviderPath
if ($source.StartsWith('\\') -or !(Test-Path -LiteralPath $source -PathType Container)) {
    throw 'Pass the local folder of a reviewed Git repository.'
}
$bare = Read-Git $source @('rev-parse','--is-bare-repository')
if ($bare -eq 'false') {
    $root = Read-Git $source @('rev-parse','--show-toplevel')
    if ((Resolve-Path -LiteralPath $root).ProviderPath -ne $source) { throw 'Pass the root of the course repository.' }
    $pending = @(Read-Git $source @('--no-optional-locks','status','--porcelain','--','mitcad-tutorials.json','tutorials'))
    if ($pending.Count) { Write-Warning 'This preview uses committed HEAD. Pending edits under the course catalog or tutorials folder are excluded.' }
}
$commit = Read-Git $source @('rev-parse','--verify','HEAD^{commit}')
if ($ReviewedCommit -and $commit -ne $ReviewedCommit) { throw "HEAD is $commit, different from the reviewed commit." }
$catalog = (Read-Git $source @('show',"${commit}:mitcad-tutorials.json")) -join "`n" | ConvertFrom-Json
if ($catalog.format -ne 'mitcad-tutorials' -or $catalog.version -ne 1) { throw 'Expected a version 1 MITCAD tutorial catalog at HEAD.' }
$folders = @(Read-Git $source @('ls-tree','-d','--name-only',"${commit}:tutorials"))
if (!$TutorialId -and $folders.Count -eq 1) { $TutorialId = $folders[0] }
if (!$TutorialId -or $TutorialId -cnotmatch '^[a-z0-9-]{1,64}$' -or $folders -cnotcontains $TutorialId) {
    throw "Choose a tutorial at this commit with -TutorialId. Available: $($folders -join ', ')"
}
$lesson = (Read-Git $source @('show',"${commit}:tutorials/$TutorialId/tutorial.json")) -join "`n" | ConvertFrom-Json
if ($lesson.id -cne $TutorialId) { throw 'The tutorial manifest ID must match its folder name.' }
$entry = if ($lesson.start) { $lesson.start } else { 'index.html' }
if ($entry -match '(^|/)(\.\.?|)(/|$)|[\\:]') { throw "Invalid tutorial start path: $entry" }
$null = Read-Git $source @('cat-file','-e',"${commit}:tutorials/$TutorialId/$entry")

if (!$MitcadPath) {
    $candidates = @((Join-Path $env:LOCALAPPDATA 'Programs/Mitcad/bin/mitcad.exe'),
                    (Join-Path $env:ProgramFiles 'Mitcad/bin/mitcad.exe'))
    $onPath = Get-Command mitcad.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($onPath) { $candidates += $onPath.Source }
    $MitcadPath = $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}
if (!$MitcadPath) { throw 'Install MITCAD or supply -MitcadPath with the path to mitcad.exe.' }
$app = (Resolve-Path -LiteralPath $MitcadPath).ProviderPath
$cli = Join-Path (Split-Path -Parent $app) 'mitcad-cli.exe'
$versionText = & $cli --version
if ($LASTEXITCODE -ne 0 -or $versionText -notmatch '^mitcad-cli (\d+\.\d+\.\d+)') { throw 'Cannot identify the MITCAD installation from its companion mitcad-cli.exe.' }
$appVersion = [version]$Matches[1]
if ($lesson.min_mitcad -and $appVersion -lt [version]$lesson.min_mitcad) { throw "The lesson requires MITCAD $($lesson.min_mitcad) or later." }

$activeVersion = $null
if (!$BrowserComponent) {
    $browserRoot = Join-Path $env:LOCALAPPDATA 'Mitcad/Mitcad/browser'
    $current = Join-Path $browserRoot 'current.json'
    if (!(Test-Path -LiteralPath $current -PathType Leaf)) { throw 'Install the web browser component in MITCAD or supply -BrowserComponent.' }
    $activeVersion = (Get-Content -LiteralPath $current -Raw | ConvertFrom-Json).version
    if ($activeVersion -notmatch '^[a-zA-Z0-9][a-zA-Z0-9.+-]*$') { throw 'Invalid active web browser component version.' }
    $BrowserComponent = Join-Path $browserRoot $activeVersion
}
$component = (Resolve-Path -LiteralPath $BrowserComponent).ProviderPath
$metadata = Get-Content -LiteralPath (Join-Path $component 'component.json') -Raw | ConvertFrom-Json
if ($metadata.platform -notlike 'windows-*' -or !$metadata.version -or [int]$metadata.abi -le 0 -or
        ($activeVersion -and $activeVersion -ne $metadata.version)) { throw 'Expected the matching installed Windows browser component.' }
if ($appVersion.Major -eq 0 -and $appVersion.Minor -in 78,79 -and [int]$metadata.abi -ne 5) {
    throw "MITCAD $appVersion requires browser ABI 5. This component declares ABI $($metadata.abi)."
}
if (!$metadata.module -or !@($metadata.executables).Count) { throw 'Incomplete browser component manifest.' }
foreach ($file in (@($metadata.module) + @($metadata.executables))) {
    if (!$file -or [IO.Path]::GetFileName($file) -ne $file -or !(Test-Path -LiteralPath (Join-Path $component $file) -PathType Leaf)) {
        throw "Missing or invalid browser component file: $file"
    }
}

$sessionBase = (Resolve-Path -LiteralPath $SessionRoot).ProviderPath
$session = Join-Path $sessionBase ('mct-' + [guid]::NewGuid().ToString('N').Substring(0,12))
New-Item -ItemType Directory -Path $session | Out-Null
$snapshot = Join-Path $session 'source.git'
$null = Read-Git $session @('init','--bare','--quiet',$snapshot)
# Fetch only this commit from a local file URL into this new repository.
# A shallow fetch copies its objects independently of the source working tree.
$sourceUri = ([uri]$source).AbsoluteUri
$null = Read-Git $snapshot @('-c','protocol.file.allow=always','fetch','--quiet','--depth=1','--no-tags','--no-recurse-submodules',$sourceUri,"${commit}:refs/heads/preview")
$null = Read-Git $snapshot @('symbolic-ref','HEAD','refs/heads/preview')
if ((Read-Git $snapshot @('rev-parse','HEAD')) -ne $commit) { throw 'The preview snapshot differs from the reviewed commit.' }

$driver = Join-Path $session 'preview.mitcad-ui'
$uri = ([uri]$snapshot).AbsoluteUri.Replace("'","%27")
@(
    'wait-idle'
    ('set-setting tutorials/sources ''["' + $uri + '"]''')
    'mark'
    'command help.tutorials'
    "expect-log '^Tutorials: listed $TutorialId ' 60"
    'wait-idle'
    "button '^Start$' tutorialStart_$TutorialId"
    "expect-log '^Tutorial page loaded: file:.*/$TutorialId/.* \(bridge: yes\)$' 90"
    'stay'
) | Set-Content -LiteralPath $driver -Encoding ASCII

$result = [ordered]@{ Tutorial=$TutorialId; Commit=$commit; Mitcad=$app; MitcadVersion="$appVersion"
    Browser=$component; BrowserVersion=$metadata.version; BrowserAbi=$metadata.abi; Session=$session
    Snapshot=$snapshot; Driver=$driver; Log=(Join-Path $session 'mitcad.log')
    EnvironmentFile=(Join-Path $session 'environment.json'); Launched=$false }

$settings = @{
    MITCAD_BROWSER_COMPONENT_DIR=$component; MITCAD_TEST_INPUT=$driver; MITCAD_TEST_UNSANDBOXED_TUTORIALS='1'
    MITCAD_START_PAGE='0'; MITCAD_NO_UPDATE_CHECK='1'; MITCAD_RESULT_STORE='off'; MITCAD_LANGUAGE='en'
    QT_FORCE_STDERR_LOGGING='1'
}
foreach ($area in 'SETTINGS','AUTOSAVE','PROJECTS','THUMBNAIL','CRASH','LIBRARIES','TUTORIALS','TUTORIALS_WORK','WEB_PROFILE','WEB_DOWNLOADS','DEBUG_LOG','BROWSER_COMPONENTS','PRINT_LIBRARY','MCP_DISCOVERY','CHAT','TEXTURES') {
    $settings["MITCAD_${area}_DIR"] = Join-Path $session $area.ToLowerInvariant()
}
$settings | ConvertTo-Json | Set-Content -LiteralPath $result.EnvironmentFile -Encoding utf8
if ($PrepareOnly) { return [pscustomobject]$result }
$before = @{}
try {
    foreach ($key in $settings.Keys) {
        $before[$key] = [Environment]::GetEnvironmentVariable($key,'Process')
        [Environment]::SetEnvironmentVariable($key,$settings[$key],'Process')
    }
    $process = Start-Process -FilePath $app -ArgumentList '--ui=qt','--no-mcp','--no-recovery' -WorkingDirectory $session -PassThru -RedirectStandardError $result.Log -RedirectStandardOutput (Join-Path $session 'stdout.log')
    $result.Launched = $true
    $result['ProcessId'] = $process.Id
} finally {
    foreach ($key in $before.Keys) { [Environment]::SetEnvironmentVariable($key,$before[$key],'Process') }
}
[pscustomobject]$result
