$ErrorActionPreference = 'Stop'

$repo = 'yframed/TradingJournal-releases'
$apiUrl = "https://api.github.com/repos/$repo/releases/latest"

Write-Host 'Checking latest TradingJournal release...' -ForegroundColor Cyan
$headers = @{ Accept = 'application/vnd.github+json'; 'User-Agent' = 'TradingJournal-Installer' }
$rel = Invoke-RestMethod -Uri $apiUrl -Headers $headers

$exe = $rel.assets | Where-Object { $_.name -match '^TradingJournal-Setup-.*\.exe$' } | Select-Object -First 1
if (-not $exe) {
  throw 'Could not find a Windows installer in the latest release.'
}

$dlUrl = [string]$exe.browser_download_url
if (-not $dlUrl.StartsWith("https://github.com/$repo/")) {
  throw "Unexpected download origin: $dlUrl"
}

$expectedSha = ([string]$exe.digest -replace '^sha256:', '').ToLowerInvariant()
$tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("tj-install-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
$outFile = Join-Path $tempDir $exe.name

try {
  Write-Host "Downloading $($exe.name) ($([Math]::Round($exe.size / 1MB, 1)) MB)..." -ForegroundColor Cyan
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $dlUrl -OutFile $outFile -UseBasicParsing

  if ($expectedSha) {
    Write-Host 'Verifying SHA-256 checksum...' -ForegroundColor Cyan
    $actualSha = (Get-FileHash -Path $outFile -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualSha -ne $expectedSha) {
      throw "Checksum mismatch! Expected $expectedSha, got $actualSha"
    }
    Write-Host "SHA-256 verified ($actualSha)." -ForegroundColor Green
  }

  Write-Host 'Running TradingJournal per-user installer...' -ForegroundColor Cyan
  $proc = Start-Process -FilePath $outFile -Wait -PassThru
  if ($proc.ExitCode -ne 0) {
    throw "Installer exited with code $($proc.ExitCode)."
  }
  Write-Host 'TradingJournal installed successfully!' -ForegroundColor Green
} finally {
  Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
}
