$ErrorActionPreference = 'Stop'
Set-Location 'D:\PadhoBolke'
git pull
$env:PORT = '8010'
Remove-Item -Path srv2.log, srv2.err, res.json -ErrorAction SilentlyContinue
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SetOutputToWaveFile('D:\PadhoBolke\c.wav')
$s.Speak('The quick brown fox jumps over the lazy dog.')
$s.Dispose()
$srv = Start-Process -FilePath 'node' -ArgumentList 'dev-server.mjs' -PassThru -RedirectStandardOutput 'srv2.log' -RedirectStandardError 'srv2.err'
Start-Sleep -Seconds 3
$b = [Convert]::ToBase64String([IO.File]::ReadAllBytes('D:\PadhoBolke\c.wav'))
$body = @{ audioBase64 = $b; mimeType = 'audio/wav'; filename = 'c.wav'; seconds = 4; language = 'en' } | ConvertTo-Json
try {
  $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8010/api/transcribe' -Method Post -ContentType 'application/json' -Body $body
  $r | ConvertTo-Json -Depth 4 | Set-Content -Path 'res.json'
} catch {
  ('POSTFAILED: ' + $_.Exception.Message) | Set-Content -Path 'res.json'
}
Stop-Process -Id $srv.Id -ErrorAction SilentlyContinue
Write-Output 'RAN'
