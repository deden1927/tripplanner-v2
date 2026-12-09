$ErrorActionPreference = 'Stop'
Push-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
try { node --import tsx scripts/local/control.ts check; if ($LASTEXITCODE -ne 0) { throw 'Layanan lokal belum siap.' } } finally { Pop-Location }
