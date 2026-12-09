param([Parameter(Mandatory=$true)][string]$Address)
$ErrorActionPreference = 'Stop'
Push-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
try {
  $env:DEV_ACCESS_MODE = 'lan'
  $env:ENABLE_LOCAL_LAN = 'true'
  $env:LOCAL_FRONTEND_HOST = $Address
  node --import tsx scripts/local/control.ts start
  if ($LASTEXITCODE -ne 0) { throw 'LAN gagal dimulai. Alamat harus merupakan IPv4 privat PC ini; firewall tidak diubah.' }
} finally { Pop-Location }
