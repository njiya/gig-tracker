# Studio helper setup for Windows: installs Node.js, FFmpeg and yt-dlp with winget,
# then downloads whisper.cpp and a speech model next to this file. Safe to run again.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
function Have($c) { $null -ne (Get-Command $c -ErrorAction SilentlyContinue) }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }
function Step($t) { Write-Host ''; Write-Host "== $t" -ForegroundColor Cyan }

if (-not (Have winget)) {
  Write-Host 'winget is missing. Install "App Installer" from the Microsoft Store, then run setup.bat again.' -ForegroundColor Yellow
  exit 1
}
$wg = @('--exact','--silent','--accept-source-agreements','--accept-package-agreements')

Step 'Node.js'
if (Have node) { Write-Host "Already installed: $(node -v)" } else { winget install --id OpenJS.NodeJS.LTS @wg; RefreshPath }

Step 'FFmpeg'
if (Have ffmpeg) { Write-Host 'Already installed' } else { winget install --id Gyan.FFmpeg @wg; RefreshPath }

Step 'yt-dlp'
if (Have yt-dlp) { Write-Host 'Already installed'; try { yt-dlp -U | Out-Null } catch {} } else { winget install --id yt-dlp.yt-dlp @wg; RefreshPath }

Step 'whisper.cpp'
$w = Join-Path $here 'whisper'
if (Test-Path (Join-Path $w 'whisper-cli.exe')) { Write-Host 'Already installed' } else {
  $rel = Invoke-RestMethod 'https://api.github.com/repos/ggml-org/whisper.cpp/releases/latest' -Headers @{ 'User-Agent' = 'studio-helper' }
  $asset = $rel.assets | Where-Object { $_.name -eq 'whisper-bin-x64.zip' } | Select-Object -First 1
  if (-not $asset) { throw 'Could not find whisper-bin-x64.zip in the latest whisper.cpp release' }
  $zip = Join-Path $env:TEMP 'whisper-bin-x64.zip'; $tmp = Join-Path $env:TEMP 'whisper-bin-x64'
  Write-Host "Downloading $($rel.tag_name)"
  Invoke-WebRequest $asset.browser_download_url -OutFile $zip
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip -DestinationPath $tmp -Force
  $cli = Get-ChildItem $tmp -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
  if (-not $cli) { throw 'whisper-cli.exe was not in the download' }
  New-Item -ItemType Directory -Force $w | Out-Null
  Copy-Item (Join-Path $cli.DirectoryName '*') $w -Recurse -Force
}

Step 'Speech model (ggml-small, about 470 MB, good with Bahasa Indonesia and English)'
$m = Join-Path $w 'models'; New-Item -ItemType Directory -Force $m | Out-Null
$model = Join-Path $m 'ggml-small.bin'
if (Test-Path $model) { Write-Host 'Already downloaded' } else {
  Invoke-WebRequest 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin' -OutFile "$model.part"
  Move-Item "$model.part" $model -Force
}

Write-Host ''
Write-Host 'All set. Double-click start-studio-helper.bat whenever you edit in Studio.' -ForegroundColor Green
