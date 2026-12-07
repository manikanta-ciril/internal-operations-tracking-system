param([switch]$Apply,[switch]$CheckClosed,[switch]$OpenCleanup,[string]$CleanupUrl="")
$ErrorActionPreference='Stop'
$chromeEmail='devamanikanta.dev@gmail.com'
$specs=@(
 @{Name='Chrome';Process='chrome';Root=(Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data');Exe=@("$env:ProgramFiles\Google\Chrome\Application\chrome.exe","${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe","$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")},
 @{Name='Edge';Process='msedge';Root=(Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\User Data');Exe=@("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe","$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe")},
 @{Name='Brave';Process='brave';Root=(Join-Path $env:LOCALAPPDATA 'BraveSoftware\Brave-Browser\User Data');Exe=@("$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe","$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe")}
)
function Assert-Closed {
 $running=@($specs | Where-Object {Get-Process -Name $_.Process -ErrorAction SilentlyContinue})
 if($running.Count){throw ('Close all '+(($running | ForEach-Object {$_.Name}) -join ', ')+' processes first, including background/startup-boost processes. No browser is force-closed.')}
}
function Assert-Child([string]$parent,[string]$target){
 $base=[IO.Path]::GetFullPath($parent).TrimEnd('\')+'\';$absolute=[IO.Path]::GetFullPath($target)
 if(-not $absolute.StartsWith($base,[StringComparison]::OrdinalIgnoreCase)){throw 'Unsafe browser cache path.'}
 $cursor=$absolute
 while($cursor.Length -ge $base.TrimEnd('\').Length){
  if(Test-Path -LiteralPath $cursor){if((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Browser cleanup refuses symbolic links and junctions.'}}
  $next=Split-Path -Parent $cursor;if($next -eq $cursor){break};$cursor=$next
 }
 return $absolute
}
$profiles=@()
foreach($spec in $specs){
 if(-not(Test-Path -LiteralPath $spec.Root)){continue}
 $statePath=Join-Path $spec.Root 'Local State'
 if(-not(Test-Path -LiteralPath $statePath)){throw ($spec.Name+' profile index is missing. Nothing is guessed.')}
 $state=Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
 $entries=@($state.profile.info_cache.PSObject.Properties)
 if($spec.Name -eq 'Chrome'){
  $entries=@($entries | Where-Object {$_.Value.user_name -eq $chromeEmail})
  if(-not $entries.Count){throw 'The requested Chrome account was not found. No other Chrome profile will be cleaned.'}
 }
 foreach($entry in $entries){
  if($entry.Name -notmatch '^(Default|Profile [0-9]+)$'){throw 'Unexpected browser profile directory; review before cleanup.'}
  $profile=Assert-Child $spec.Root (Join-Path $spec.Root $entry.Name)
  if(Test-Path -LiteralPath $profile){$profiles+=@{Spec=$spec;Directory=$entry.Name;Path=$profile}}
 }
}
if($CheckClosed -or $Apply){Assert-Closed}
if($OpenCleanup){
 $uri=[Uri]$CleanupUrl
 if($uri.Scheme -ne 'http' -or $uri.Host -ne 'localhost' -or $uri.Port -ne 5174 -or $uri.AbsolutePath -notmatch '^/iots-local-reset-[a-f0-9]{32}\.html$'){throw 'Invalid local cleanup URL.'}
 foreach($profile in $profiles){
  $exe=@($profile.Spec.Exe | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1)
  if(-not $exe.Count){throw ($profile.Spec.Name+' executable not found.')}
  $alias=$CleanupUrl.Replace('http://localhost:5174/','http://127.0.0.1:5174/')
  Start-Process -FilePath $exe[0] -ArgumentList @('--profile-directory="'+$profile.Directory+'"','"'+$CleanupUrl+'"','"'+$alias+'"')
 }
 Write-Host 'Cleanup tabs clear local IOTS storage and return to sign-in. A tab reports any blocked database cleanup.'
 exit 0
}
$cacheNames=@('Cache','Code Cache','GPUCache','Media Cache','DawnGraphiteCache','DawnWebGPUCache','Service Worker\CacheStorage','Service Worker\ScriptCache')
$planned=@()
foreach($profile in $profiles){
 Write-Host ($profile.Spec.Name+' / '+$profile.Directory)
 foreach($name in $cacheNames){
  $candidate=Assert-Child $profile.Path (Join-Path $profile.Path $name)
  if(-not(Test-Path -LiteralPath $candidate)){continue}
  $links=@(Get-ChildItem -LiteralPath $candidate -Recurse -Force -Attributes ReparsePoint -ErrorAction Stop)
  if($links.Count){throw 'A cache contains a reparse point. Review it manually.'}
  $planned+=$candidate
 }
}
if($Apply){foreach($candidate in $planned){Assert-Closed;Remove-Item -LiteralPath $candidate -Recurse -Force -ErrorAction Stop}}
Write-Host ($planned.Count.ToString()+' cache directories '+$(if($Apply){'cleared.'}else{'planned; preview only.'}))
Write-Host 'Bookmarks, passwords, cookies and unrelated website storage are preserved.'
