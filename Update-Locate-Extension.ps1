param(
    [string]$ExtensionPath,
    [switch]$ChooseFolder
)
$ErrorActionPreference = 'Stop'
$repoUrl = 'https://codeload.github.com/RyanBriller/aircraftlocator/zip/refs/heads/main'
$configDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'RMFS-Locate-Updater'
$configFile = Join-Path $configDir 'installation.txt'
$tempDir = Join-Path ([IO.Path]::GetTempPath()) ('locate-update-' + [guid]::NewGuid())
$stage = $null
$backup = $null
$moved = $false
function Find-Extension([string]$Candidate) {
    if ([string]::IsNullOrWhiteSpace($Candidate)) { return $null }
    $Candidate = [Environment]::ExpandEnvironmentVariables($Candidate.Trim().Trim('"'))
    foreach ($folder in @($Candidate, (Join-Path $Candidate 'extension'))) {
        $manifestPath = Join-Path $folder 'manifest.json'
        if (Test-Path -LiteralPath $manifestPath -PathType Leaf) {
            try {
                $manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
                if ($manifest.name -eq 'RMFS Locate' -and $manifest.manifest_version -eq 3) {
                    return (Resolve-Path -LiteralPath $folder).ProviderPath.TrimEnd('\','/')
                }
            } catch { }
        }
    }
    return $null
}
try {
    $target = $null
    if ($ExtensionPath) {
        $target = Find-Extension $ExtensionPath
        if (-not $target) { throw 'The supplied folder does not contain the RMFS Locate extension.' }
    } elseif (-not $ChooseFolder) {
        # Prefer a folder beside the updater, then this user's last selection.
        $target = Find-Extension (Join-Path $PSScriptRoot 'extension')
        if (-not $target -and (Test-Path -LiteralPath $configFile)) {
            $target = Find-Extension (Get-Content -Raw -LiteralPath $configFile)
        }
    }
    if (-not $target) {
        Write-Host 'Paste the RMFS Locate folder used by Chrome/Edge Load unpacked.'
        Write-Host 'You can paste either the extension folder or its parent. Leave blank to cancel.'
        $answer = Read-Host 'Folder'
        if ([string]::IsNullOrWhiteSpace($answer)) { Write-Host 'Cancelled. No changes made.'; exit 0 }
        $target = Find-Extension $answer
        if (-not $target) { throw 'That folder is not RMFS Locate. No changes made.' }
    }
    $ExtensionPath = $target
    if ($PSScriptRoot.StartsWith($ExtensionPath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or $PSScriptRoot -eq $ExtensionPath) {
        throw 'Keep both updater files outside the extension folder, then run again.'
    }
    $installed = Get-Content -Raw -LiteralPath (Join-Path $ExtensionPath 'manifest.json') | ConvertFrom-Json
    Write-Host "Updating: $ExtensionPath"
    Write-Host 'Downloading RMFS Locate from GitHub main...'
    New-Item -ItemType Directory -Path $tempDir | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $archive = Join-Path $tempDir 'repo.zip'
    Invoke-WebRequest -Uri $repoUrl -OutFile $archive -UseBasicParsing -TimeoutSec 120
    Expand-Archive -LiteralPath $archive -DestinationPath (Join-Path $tempDir 'unpacked')
    $source = Join-Path $tempDir 'unpacked\aircraftlocator-main\extension'
    foreach ($file in @('manifest.json','background.js','locate.js','locate.css','distance.js','map-view.js')) {
        if (-not (Test-Path -LiteralPath (Join-Path $source $file) -PathType Leaf)) { throw "Downloaded package is missing $file. No changes made." }
    }
    $manifest = Get-Content -Raw -LiteralPath (Join-Path $source 'manifest.json') | ConvertFrom-Json
    if ($manifest.name -ne 'RMFS Locate' -or $manifest.manifest_version -ne 3) { throw 'Downloaded manifest is not RMFS Locate.' }
    if ([version]$installed.version -gt [version]$manifest.version) {
        throw "Installed version $($installed.version) is newer than GitHub $($manifest.version). No changes made."
    }
    $stage = Join-Path (Split-Path $ExtensionPath -Parent) ('.locate-update-' + [guid]::NewGuid())
    New-Item -ItemType Directory -Path $stage | Out-Null
    Get-ChildItem -LiteralPath $source -Force | Copy-Item -Destination $stage -Recurse -Force
    $backup = $ExtensionPath + '.backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    Move-Item -LiteralPath $ExtensionPath -Destination $backup
    $moved = $true
    Move-Item -LiteralPath $stage -Destination $ExtensionPath
    $moved = $false
    $stage = $null
    try {
        New-Item -ItemType Directory -Path $configDir -Force | Out-Null
        Set-Content -LiteralPath $configFile -Value $ExtensionPath -Encoding UTF8
    } catch { Write-Warning 'Updated, but could not remember the folder. Select it again next time.' }
    Write-Host "Updated $($installed.version) to $($manifest.version) using the latest GitHub files." -ForegroundColor Green
    Write-Host "Backup: $backup"
    Write-Host 'Next: open chrome://extensions or edge://extensions and click Reload on RMFS Locate.'
    Write-Host 'Then refresh FSP after preserving any unsaved work.'
    Write-Host 'To choose another installation next time, run with -ChooseFolder.'
} catch {
    $failure = $_.Exception.Message
    if ($moved -and -not (Test-Path -LiteralPath $ExtensionPath) -and (Test-Path -LiteralPath $backup)) {
        try { Move-Item -LiteralPath $backup -Destination $ExtensionPath; $moved = $false }
        catch { Write-Warning "Restore failed. Your original files remain at: $backup" }
    }
    Write-Host "Update failed: $failure" -ForegroundColor Red
    if ($backup) { Write-Host "Backup location: $backup" }
    exit 1
} finally {
    if ($stage -and (Test-Path -LiteralPath $stage)) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $tempDir) { Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue }
}
