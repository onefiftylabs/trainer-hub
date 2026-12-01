# Builds a clean, shareable zip of the kit: code, start files, docs and brand.json only.
# Leaves out personal data, runs, backups, downloaded sprites, game files and tools.
# Unzipping it creates one folder named after the app (from brand.json).
$ErrorActionPreference = 'Stop'
$kit = Split-Path -Parent $PSScriptRoot
$brand = Get-Content (Join-Path $kit 'brand.json') -Raw | ConvertFrom-Json
$version = if ($brand.version) { $brand.version } else { 'dev' }
$appName = if ($brand.appName) { $brand.appName } else { 'Trainer Hub' }
$slug = ($appName -replace '[^A-Za-z0-9]', '')
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("hubkit-" + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $tmp $appName
$out = Join-Path (Split-Path -Parent $kit) "$slug-$version.zip"

New-Item -ItemType Directory -Path $stage | Out-Null
foreach ($f in 'START-TRAINER-HUB.cmd', 'start.command', 'start.sh', 'README.md', 'WHITE-LABEL.md', 'brand.json') { Copy-Item (Join-Path $kit $f) $stage }
New-Item -ItemType Directory -Path "$stage\app", "$stage\games", "$stage\tools", "$stage\build", "$stage\plugins", "$stage\docs" | Out-Null
foreach ($f in 'server.js', 'online.js', 'rando-settings.js', 'index.html', 'pokehub.ico') { Copy-Item (Join-Path $kit "app\$f") "$stage\app\" }
Copy-Item (Join-Path $kit 'tools\apply-ups.js') "$stage\tools\"
Copy-Item (Join-Path $kit 'build\make-zip.ps1') "$stage\build\"
Copy-Item (Join-Path $kit 'plugins\README.txt') "$stage\plugins\"
Copy-Item (Join-Path $kit 'docs\*') "$stage\docs\"
Set-Content "$stage\games\PUT YOUR GAMES HERE.txt" "Put your .gba and .nds game files in this folder, then open Setup in the hub and click Scan folder.`r`nOnly use game files you made from cartridges you own."
Set-Content "$stage\tools\README.txt" "Optional tools go here. For randomizer runs, unzip the Universal Pokemon Randomizer ZX into this folder (so you have tools\PokeRandoZX\PokeRandoZX.jar). apply-ups.js patches a .ups ROM-hack patch: node apply-ups.js <rom> <patch.ups> <output>."

if (Test-Path $out) { Remove-Item -LiteralPath $out }
Compress-Archive -Path $stage -DestinationPath $out
Remove-Item -LiteralPath $tmp -Recurse -Force
"Created $out ($([math]::Round((Get-Item $out).Length / 1KB)) KB)"
