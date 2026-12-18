$ErrorActionPreference = 'Stop'
Set-Location 'D:\PadhoBolke'
$readme = @'

## Run it locally

    cd D:\PadhoBolke
    node dev-server.mjs

Then open http://127.0.0.1:8000/ for the landing page and http://127.0.0.1:8000/app/ for the app. Scoring needs KALPNA_API_KEY; the server reads .env.local first, then .env, so `npx vercel env pull .env.local` puts the key there without pasting it anywhere.
'@
Add-Content -Path README.md -Value $readme
Set-Content -Path .gitignore -Value ".env`n.env.local`nnode_modules"
Remove-Item -Path d.hex, t.hex, t.out, srv.log, srv.err -ErrorAction SilentlyContinue
git add README.md .gitignore
git commit -m "Document local run and ignore env files"
git push
Write-Output 'PUSHED'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SetOutputToWaveFile('D:\PadhoBolke\c.wav')
$s.Speak('Padho Bolke local test. The quick brown fox jumps over the lazy dog.')
$s.Dispose()
$srv = Start-Process -FilePath 'node' -ArgumentList 'dev-server.mjs' -PassThru -RedirectStandardOutput 'srv.log' -RedirectStandardError 'srv.err'
Start-Sleep -Seconds 3
Get-Content 'srv.log'
$b = [Convert]::ToBase64String([IO.File]::ReadAllBytes('D:\PadhoBolke\c.wav'))
$body = @{ audioBase64 = $b; mimeType = 'audio/wav'; filename = 'c.wav'; seconds = 4; language = 'en' } | ConvertTo-Json
$r = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/transcribe' -Method Post -ContentType 'application/json' -Body $body
$r | ConvertTo-Json -Depth 4
Write-Output 'TESTDONE'
