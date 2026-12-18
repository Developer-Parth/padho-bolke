$ErrorActionPreference = 'Stop'
Set-Location 'D:\PadhoBolke'
git pull
$env:PORT = '8010'
Remove-Item -Path srv2.log, srv2.err -ErrorAction SilentlyContinue
$srv = Start-Process -FilePath 'node' -ArgumentList 'dev-server.mjs' -PassThru -RedirectStandardOutput 'srv2.log' -RedirectStandardError 'srv2.err'
Start-Sleep -Seconds 3
Get-Content 'srv2.log'
Get-Content 'srv2.err' -ErrorAction SilentlyContinue
$b = [Convert]::ToBase64String([IO.File]::ReadAllBytes('D:\PadhoBolke\c.wav'))
$body = @{ audioBase64 = $b; mimeType = 'audio/wav'; filename = 'c.wav'; seconds = 4; language = 'en' } | ConvertTo-Json
try {
  $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8010/api/transcribe' -Method Post -ContentType 'application/json' -Body $body
  $r | ConvertTo-Json -Depth 4
} catch {
  Write-Output ('POSTFAILED: ' + $_.Exception.Message)
}
Stop-Process -Id $srv.Id -ErrorAction SilentlyContinue
Remove-Item -Path check.ps1, srv.log, srv.err, srv2.log, srv2.err, c.wav -ErrorAction SilentlyContinue
git add -u
git commit -m 'Remove temporary local check script'
git push
Write-Output 'CLEANED'
