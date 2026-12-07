param([ValidateSet('Preview','Crm','Iots','All','IotsDatabase','StopIots')][string]$Action='Preview')
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$backend=Join-Path $repo 'iots-app\core-portal\backend'
$frontend=Join-Path $repo 'iots-app\core-portal\frontend'
$crmRoot=[IO.Path]::GetFullPath((Join-Path $repo '..\CRM'))
$crm=Join-Path $crmRoot 'latest_code\local-runtime'
$logs=Join-Path $repo '.local\launcher-logs'
$node=(Get-Command node -ErrorAction Stop).Source
function Listener([int]$port){Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1}
function Wait-Port([int]$port){
 for($attempt=0;$attempt -lt 40;$attempt++){if(Listener $port){return};Start-Sleep -Milliseconds 250}
 throw "Service did not open port $port. Check $logs."
}
function Wait-Http([string]$url,[string]$match){
 for($attempt=0;$attempt -lt 40;$attempt++){
  try{$response=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2;if($response.Content -match $match){return}}catch{}
  Start-Sleep -Milliseconds 250
 }
 throw "Service is not ready at $url. Check $logs."
}
function Launch([string]$name,[string]$exe,[string[]]$arguments,[string]$cwd,[int]$port){
 if(Listener $port){Write-Host "$name already has a listener on $port; no duplicate started.";return}
 if(-not(Test-Path -LiteralPath $exe)){throw "Required executable not found: $exe"}
 New-Item -ItemType Directory -Path $logs -Force | Out-Null
 $process=Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $cwd -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs "$name.out.log") -RedirectStandardError (Join-Path $logs "$name.err.log") -PassThru
 @{pid=$process.Id;exe=$exe;started=$process.StartTime.ToUniversalTime().ToString('o');port=$port} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $logs "$name.process.json")
 Wait-Port $port
 Write-Host "$name started on $port."
}
function Start-IotsDatabase {
 $base=Join-Path $repo '.local\mysql-8.4.11-winx64';$data=Join-Path $repo '.local\mysql-data'
 if(-not(Test-Path -LiteralPath (Join-Path $data 'mysql.ibd'))){throw 'Existing IOTS database files were not found. This launcher never initializes or replaces employee accounts.'}
 Launch 'iots-db' (Join-Path $base 'bin\mysqld.exe') @('--no-defaults',"--basedir=`"$base`"","--datadir=`"$data`"",'--port=3307','--bind-address=127.0.0.1','--mysqlx=OFF','--console') $repo 3307
 for($attempt=0;$attempt -lt 30;$attempt++){& $node (Join-Path $PSScriptRoot 'check-db.cjs');if($LASTEXITCODE -eq 0){return};Start-Sleep -Milliseconds 300}
 throw 'IOTS database is not ready. Check the backend .env and database log.'
}
function Start-Iots {
 Start-IotsDatabase
 Launch 'iots-api' $node @('src/server.js') $backend 3001
 Wait-Http 'http://127.0.0.1:3001/api/health/ready' '"ready"\s*:\s*true'
 Launch 'iots-frontend' $node @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5174','--strictPort') $frontend 5174
 Wait-Http 'http://127.0.0.1:5174' 'CIRIL'
 Write-Host 'IOTS: http://localhost:5174'
}
function Start-Crm {
 if(-not(Test-Path -LiteralPath (Join-Path $crm 'artisan'))){throw 'Latest CRM runtime is missing. Expected CRM\latest_code\local-runtime\artisan.'}
 $php='C:\xampp\php\php.exe';if(-not(Test-Path -LiteralPath $php)){$php=(Get-Command php -ErrorAction Stop).Source}
 $db=Join-Path $crmRoot 'mariadb\mariadb-11.4.2-winx64\bin\mysqld.exe';$data=Join-Path $crmRoot 'mariadb_data'
 if(-not(Test-Path -LiteralPath $data)){throw 'Existing CRM database files were not found. CRM data will not be initialized or replaced.'}
 Launch 'crm-db' $db @('--no-defaults',"--datadir=`"$data`"",'--bind-address=127.0.0.1','--port=3306','--sql-mode=NO_ENGINE_SUBSTITUTION','--console') $crmRoot 3306
 Launch 'crm-web' $php @('artisan','serve','--host=127.0.0.1','--port=8080') $crm 8080
 Wait-Http 'http://127.0.0.1:8080' '(?i)html'
 & $node (Join-Path $PSScriptRoot 'check-crm.cjs')
 if($LASTEXITCODE -ne 0){throw 'CRM API verification failed. If an older CRM launcher owns port 8080, close that launcher and run this BAT again. Existing services and data were left untouched.'}
 Write-Host 'CIRIL CRM and API: http://localhost:8080'
}
function Stop-Iots {
 foreach($port in @(3001,5174)){
  $listener=Listener $port;if(-not $listener){continue}
  $owner=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
  $pattern=if($port -eq 3001){'src[\\/]server\.js'}else{'vite[\\/]bin[\\/]vite\.js'}
  if($owner.Name -ne 'node.exe' -or $owner.CommandLine -notmatch $pattern){throw "Port $port belongs to an unrecognised process. It will not be stopped."}
  if($port -eq 3001){Wait-Http 'http://127.0.0.1:3001/api/health/ready' '"ready"\s*:\s*true'}else{Wait-Http 'http://127.0.0.1:5174' 'CIRIL'}
  $parent=Get-CimInstance Win32_Process -Filter "ProcessId=$($owner.ParentProcessId)" -ErrorAction SilentlyContinue
  if($parent -and $parent.Name -eq 'node.exe' -and $parent.CommandLine -match '--watch' -and $parent.CommandLine -match $pattern){Stop-Process -Id $parent.ProcessId -ErrorAction Stop}
  Stop-Process -Id $owner.ProcessId -ErrorAction SilentlyContinue
  Write-Host "Stopped the recognised IOTS Node process on $port."
 }
 Start-Sleep -Milliseconds 500
 if((Listener 3001) -or (Listener 5174)){throw 'A development watcher restarted IOTS. Close that dev terminal and retry. No database reset has run.'}
}
switch($Action){
 'Crm' {Start-Crm}
 'Iots' {Start-Iots}
 'All' {Start-Crm;Start-Iots}
 'IotsDatabase' {Start-IotsDatabase}
 'StopIots' {Stop-Iots}
 default {Write-Host "Preview only. CRM runtime: $crm";Write-Host 'Ports: CRM DB 3306, CRM 8080, IOTS DB 3307, API 3001, frontend 5174.'}
}
