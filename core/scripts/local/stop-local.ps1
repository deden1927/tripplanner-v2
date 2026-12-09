$ErrorActionPreference = 'Stop'
Push-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
try { node --import tsx scripts/local/control.ts stop; if ($LASTEXITCODE -ne 0) { throw 'Stop lokal belum terkonfirmasi.' } } finally { Pop-Location }
