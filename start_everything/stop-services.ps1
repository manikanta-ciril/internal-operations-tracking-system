param([switch]$Preview)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$crmRoot=[IO.Path]::GetFullPath((Join-Path $repo '..\CRM'))
$logs=Join-Path $repo '.local\launcher-logs'
function Normalized([string]$value){return ([regex]::Replace($value.Replace('/','\'),'\\+','\')).ToLowerInvariant()}
function Has-Path($process,[string]$path){return (Normalized $process.CommandLine).Contains((Normalized $path))}
function Matches-Launch($process,[string]$name){
 $file=Join-Path $logs "$name.process.json"
 if(-not(Test-Path -LiteralPath $file)){return $false}
 try{
  $saved=Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
  return $saved.pid -eq $process.ProcessId -and (Normalized $saved.exe) -eq (Normalized $process.ExecutablePath) -and [Math]::Abs((([DateTimeOffset]$saved.started).UtcDateTime-$process.CreationDate.ToUniversalTime()).TotalSeconds) -lt 2
 }catch{return $false}
}
function Known-Service($process,$service){
 if(-not $process -or -not $process.CommandLine){return $false}
 switch($service.Name){
  'crm-db' {return $process.ExecutablePath -eq (Join-Path $crmRoot 'mariadb\mariadb-11.4.2-winx64\bin\mysqld.exe') -and (Has-Path $process (Join-Path $crmRoot 'mariadb_data'))}
  'iots-db' {return $process.ExecutablePath -eq (Join-Path $repo '.local\mysql-8.4.11-winx64\bin\mysqld.exe') -and (Has-Path $process (Join-Path $repo '.local\mysql-data'))}
  'crm-web' {return $process.Name -eq 'php.exe' -and ((Has-Path $process (Join-Path $crmRoot 'latest_code\local-runtime')) -or (Has-Path $process (Join-Path $crmRoot 'public_html\public_html')) -or (Matches-Launch $process 'crm-web'))}
  'iots-api' {return $process.Name -eq 'node.exe' -and $process.CommandLine -match 'src[\\/]server\.js' -and ((Has-Path $process (Join-Path $repo 'iots-app\core-portal\backend')) -or (Matches-Launch $process 'iots-api'))}
  'iots-frontend' {return $process.Name -eq 'node.exe' -and $process.CommandLine -match 'vite[\\/]bin[\\/]vite\.js' -and ((Has-Path $process (Join-Path $repo 'iots-app\core-portal\frontend')) -or (Matches-Launch $process 'iots-frontend'))}
 }
 return $false
}
function Wait-Closed([int]$port){
 for($attempt=0;$attempt -lt 60;$attempt++){
  if(-not(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)){return}
  Start-Sleep -Milliseconds 250
 }
 throw "Port $port is still running. Its database will not be force-killed. Check any old launcher/watcher and retry."
}
function Stop-VerifiedProcess($process){
 $current=Get-CimInstance Win32_Process -Filter "ProcessId=$($process.ProcessId)" -ErrorAction SilentlyContinue
 if(-not $current){return}
 if($current.CreationDate -ne $process.CreationDate){throw 'Process identity changed. Retry shutdown.'}
 Stop-Process -Id $current.ProcessId -ErrorAction Stop
}
try{
 $services=@(
  @{Name='iots-frontend';Port=5174},@{Name='iots-api';Port=3001},
  @{Name='crm-web';Port=8080},@{Name='iots-db';Port=3307},@{Name='crm-db';Port=3306}
 )
 $plan=@()
 foreach($service in $services){
  $listeners=@(Get-NetTCPConnection -LocalPort $service.Port -State Listen -ErrorAction SilentlyContinue)
  if(-not $listeners.Count){Write-Host "$($service.Name): already stopped.";continue}
  $owners=@($listeners | Select-Object -ExpandProperty OwningProcess -Unique)
  if($owners.Count -ne 1){throw "Port $($service.Port) has unexpected listeners. Nothing has been stopped."}
  $process=Get-CimInstance Win32_Process -Filter "ProcessId=$($owners[0])"
  if(-not(Known-Service $process $service)){throw "Port $($service.Port) belongs to an unrecognised process. Nothing has been stopped."}
  $plan+=@{Service=$service;Process=$process}
  Write-Host "$($service.Name): recognised on $($service.Port)."
 }
 if($Preview){Write-Host 'Preview only. No services stopped and no database shutdown requested.';exit 0}
 $node=(Get-Command node -ErrorAction Stop).Source
 foreach($entry in $plan | Where-Object {$_.Service.Name -match '-db$'}){
  $kind=if($entry.Service.Name -eq 'crm-db'){'crm'}else{'iots'}
  & $node (Join-Path $PSScriptRoot 'shutdown-database.cjs') $kind --check
  if($LASTEXITCODE -ne 0){throw 'Database shutdown credentials or permission could not be verified. No services have been stopped.'}
 }
 $supervisors=@{}
 foreach($entry in $plan | Where-Object {$_.Service.Name -notmatch '-db$'}){
  $parent=Get-CimInstance Win32_Process -Filter "ProcessId=$($entry.Process.ParentProcessId)" -ErrorAction SilentlyContinue
  for($level=0;$parent -and $level -lt 3;$level++){
   $isDev=$parent.Name -eq 'node.exe' -and (Has-Path $parent (Join-Path $repo 'iots-app\scripts\dev.cjs'))
   $isWatcher=$parent.Name -eq 'node.exe' -and $parent.CommandLine -match '--watch' -and (Has-Path $parent (Join-Path $repo 'iots-app\core-portal\backend\src\server.js'))
   $isArtisan=$entry.Service.Name -eq 'crm-web' -and $parent.Name -eq 'php.exe' -and $parent.CommandLine -match 'artisan.*serve' -and (Known-Service $parent $entry.Service)
   if($isDev -or $isWatcher -or $isArtisan){$supervisors[$parent.ProcessId]=$parent}
   $parent=Get-CimInstance Win32_Process -Filter "ProcessId=$($parent.ParentProcessId)" -ErrorAction SilentlyContinue
  }
 }
 foreach($process in $supervisors.Values){Stop-VerifiedProcess $process}
 foreach($entry in $plan | Where-Object {$_.Service.Name -notmatch '-db$'}){Stop-VerifiedProcess $entry.Process}
 foreach($port in @(5174,3001,8080)){Wait-Closed $port}
 foreach($entry in $plan | Where-Object {$_.Service.Name -match '-db$'}){
  $current=Get-CimInstance Win32_Process -Filter "ProcessId=$($entry.Process.ProcessId)" -ErrorAction SilentlyContinue
  if($current){
   if($current.CreationDate -ne $entry.Process.CreationDate -or -not(Known-Service $current $entry.Service)){throw 'Database identity changed. Shutdown stopped.'}
   $kind=if($entry.Service.Name -eq 'crm-db'){'crm'}else{'iots'}
   & $node (Join-Path $PSScriptRoot 'shutdown-database.cjs') $kind
   if($LASTEXITCODE -ne 0){throw "$kind database did not accept shutdown. It has not been force-killed."}
  }
  Wait-Closed $entry.Service.Port
 }
 foreach($service in $services){Wait-Closed $service.Port}
 Write-Host 'Verified: ports 5174, 3001, 8080, 3307 and 3306 are closed.'
}catch{Write-Host "Shutdown stopped: $($_.Exception.Message)" -ForegroundColor Red;exit 1}
