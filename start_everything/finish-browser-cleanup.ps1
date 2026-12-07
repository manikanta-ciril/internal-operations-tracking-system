$ErrorActionPreference='Stop'
try {
 & (Join-Path $PSScriptRoot 'services.ps1') -Action Iots
 $url=& node (Join-Path $PSScriptRoot 'make-cleanup-page.cjs')
 if($LASTEXITCODE -ne 0){throw 'Could not prepare the cleanup page.'}
 & (Join-Path $PSScriptRoot 'browser-cache.ps1') -OpenCleanup -CleanupUrl $url
} catch {Write-Host $_.Exception.Message -ForegroundColor Red;exit 1}
