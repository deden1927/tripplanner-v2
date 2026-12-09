$ErrorActionPreference = 'Stop'
Push-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
try {
  $env:DEV_ACCESS_MODE = 'localhost'
  $env:ENABLE_LOCAL_LAN = 'false'
  $env:LOCAL_FRONTEND_HOST = '127.0.0.1'
  node --import tsx scripts/local/control.ts start
  if ($LASTEXITCODE -ne 0) { throw 'Startup lokal gagal. Periksa .local/m4/supervisor.log.' }
} finally { Pop-Location }
