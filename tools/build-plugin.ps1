# Packages the WordPress plugin as dist\edg-publications-<version>.zip, ready for
# Plugins > Add New > Upload Plugin. The page script and styles are copied in from assets\.
#   powershell -File tools\build-plugin.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$root   = Split-Path $PSScriptRoot -Parent
$plugin = Join-Path $root 'plugin\edg-publications'
$php    = Join-Path $plugin 'edg-publications.php'

$version = [regex]::Match((Get-Content $php -Raw), '(?m)^\s*\*\s*Version:\s*(\S+)').Groups[1].Value
$const   = [regex]::Match((Get-Content $php -Raw), "const VERSION\s*=\s*'([^']+)'").Groups[1].Value
if (-not $version) { throw 'No Version: line found in the plugin header.' }
if ($version -ne $const) { throw "Plugin header says $version but const VERSION says $const. Make them match." }

$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$zipPath = Join-Path $dist "edg-publications-$version.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath }

# files to ship: everything in plugin\edg-publications plus the shared assets
$files = @()
Get-ChildItem $plugin -Recurse -File | ForEach-Object {
  $files += [pscustomobject]@{ Path = $_.FullName; Entry = 'edg-publications/' + $_.FullName.Substring($plugin.Length + 1).Replace('\', '/') }
}
foreach ($a in 'edg-publications.js', 'edg-publications.css') {
  $files += [pscustomobject]@{ Path = (Join-Path $root "assets\$a"); Entry = "edg-publications/assets/$a" }
}

# forward-slash entry names (Compress-Archive in Windows PowerShell writes backslashes,
# which Linux web servers unpack as odd file names)
$zip = [IO.Compression.ZipFile]::Open($zipPath, 'Create')
try {
  foreach ($f in $files) {
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.Path, $f.Entry, 'Optimal')
  }
} finally { $zip.Dispose() }

"Built $zipPath"
$files | ForEach-Object { "  " + $_.Entry }
