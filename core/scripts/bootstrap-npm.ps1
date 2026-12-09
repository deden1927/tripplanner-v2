$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$target = Join-Path $projectRoot '.tools/npm'
$archive = Join-Path $projectRoot '.tools/npm-12.2.3.tgz'
$expectedIntegrity = 'ovmNRRe76Jvcp1E6iOePQ6H9Zr4XMOrqgfaeGNhtRvP3XSl2Lo/a9C1N5/jRlLLrsqCem/omgGdZHpZ5a6yn1Q=='
New-Item -ItemType Directory -Path $target -Force | Out-Null
Invoke-WebRequest -Uri 'https://registry.npmjs.org/npm/-/npm-12.2.3.tgz' -OutFile $archive
$actualIntegrity = [Convert]::ToBase64String([Security.Cryptography.SHA512]::HashData([IO.File]::ReadAllBytes($archive)))
if ($actualIntegrity -ne $expectedIntegrity) { throw 'npm archive integrity mismatch' }
tar -xzf $archive -C $target --strip-components=1
if ($LASTEXITCODE -ne 0) { throw 'npm extraction failed' }
node (Join-Path $target 'bin/npm-cli.js') --version
