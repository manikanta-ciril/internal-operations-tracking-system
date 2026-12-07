param([switch]$Preview,[switch]$BrowsersOnly)
$ErrorActionPreference='Stop'
try {
 if($Preview){
  & (Join-Path $PSScriptRoot 'services.ps1') -Action Preview
  & node (Join-Path $PSScriptRoot 'reset-data.cjs');if($LASTEXITCODE -ne 0){throw 'Database preview failed.'}
  & (Join-Path $PSScriptRoot 'browser-cache.ps1')
  exit 0
 }
 & (Join-Path $PSScriptRoot 'browser-cache.ps1') -CheckClosed
 if($BrowsersOnly){
  $answer=Read-Host 'Type CLEAR CACHE to clear the listed browser cache files'
  if($answer -cne 'CLEAR CACHE'){Write-Host 'Cancelled; nothing cleared.';exit 0}
  & (Join-Path $PSScriptRoot 'browser-cache.ps1') -Apply
  exit 0
 }
 & (Join-Path $PSScriptRoot 'services.ps1') -Action IotsDatabase
 & node (Join-Path $PSScriptRoot 'reset-data.cjs');if($LASTEXITCODE -ne 0){throw 'Database preview failed.'}
 Write-Host 'This clears ALL local IOTS operational history, not only rows labelled dummy.'
 Write-Host 'Accounts, profile preferences, imported offices and CRM source/snapshots stay. Availability becomes Available.'
 Write-Host 'A complete database and evidence backup is created before any operational data is removed.'
 $answer=Read-Host 'Type RESET IOTS to apply this reset and clear the listed browser caches'
 if($answer -cne 'RESET IOTS'){Write-Host 'Cancelled; nothing reset.';exit 0}
 & (Join-Path $PSScriptRoot 'services.ps1') -Action StopIots
 & (Join-Path $PSScriptRoot 'services.ps1') -Action IotsDatabase
 & node (Join-Path $PSScriptRoot 'reset-data.cjs') --apply --ack=RESET-IOTS
 if($LASTEXITCODE -ne 0){throw 'Database reset stopped. Review the backup/error output before retrying.'}
 & (Join-Path $PSScriptRoot 'browser-cache.ps1') -Apply
 & (Join-Path $PSScriptRoot 'services.ps1') -Action Iots
 $url=& node (Join-Path $PSScriptRoot 'make-cleanup-page.cjs')
 if($LASTEXITCODE -ne 0){throw 'Local browser cleanup page could not be prepared.'}
 & (Join-Path $PSScriptRoot 'browser-cache.ps1') -OpenCleanup -CleanupUrl $url
 Write-Host 'Database and cache-file steps finished. Check the cleanup tabs for success or a blocked-storage message.'
 Write-Host 'Successful tabs return to the fresh IOTS sign-in page. CRM source data has not been reset.'
} catch {
 Write-Host ('Stopped: '+$_.Exception.Message) -ForegroundColor Red
 Write-Host 'A completed database reset is not automatically undone if a later browser/startup step fails. Backups are under .local\reset-backups.'
 exit 1
}
