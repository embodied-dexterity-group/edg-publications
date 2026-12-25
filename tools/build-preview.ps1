# Builds preview/index.html: the live Publications page's header, menu and
# styles, with the main column replaced by the new list rendered from
# publications.bib. Run from anywhere:  powershell -File tools\build-preview.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out  = Join-Path $root 'preview\index.html'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

# 1. page shell from the live site
$tmp = [IO.Path]::GetTempFileName()
Invoke-WebRequest 'https://edg.berkeley.edu/publication/' -UseBasicParsing -OutFile $tmp
$shell = [IO.File]::ReadAllText($tmp, [Text.Encoding]::UTF8)
Remove-Item $tmp
$shell = [regex]::Replace($shell, '<script\b[\s\S]*?</script>', '')          # no site scripts in the preview
$shell = [regex]::Replace($shell, '<head\b[^>]*>', '$0<base href="https://edg.berkeley.edu/">', 1)
$shell = [regex]::Replace($shell, '<title>[^<]*</title>', '<title>Publications (preview)</title>')

# 2. pieces to insert
$enc  = New-Object Text.UTF8Encoding $false
$css  = [IO.File]::ReadAllText((Join-Path $root 'assets\edg-publications.css'), $enc)
$js   = [IO.File]::ReadAllText((Join-Path $root 'assets\edg-publications.js'), $enc)
$bib  = [IO.File]::ReadAllText((Join-Path $root 'publications.bib'), $enc)
$updated = (Get-Item (Join-Path $root 'publications.bib')).LastWriteTime.ToString('MMMM yyyy', [Globalization.CultureInfo]::InvariantCulture)

# Same structure WordPress uses for a Page, so the theme styles it the same way.
$intro = @'
<article class="page type-page status-publish entry"><header class="entry-header"><h1 class="entry-title">Publications</h1></header><div class="entry-content">
<p>Research videos can be found at our <a href="https://www.youtube.com/channel/UCLlUI19UNB1nbVIMCL7yO8Q">YouTube channel</a>.<br>
Open access versions of publications can be found at <a href="https://escholarship.org/search/?q=author%3AStuart%2C%20Hannah">eScholarship</a>.<br>
Short-form <a href="https://edg.berkeley.edu/?page_id=3183">conference and workshop abstracts</a>.<br>
Open source files are at our <a href="https://github.com/embodied-dexterity-group">GitHub page</a>.</p>
'@
# images/ in the repo are copied next to the preview; relative paths in the .bib resolve against data-base
$img = Join-Path $root 'images'
if (Test-Path $img) { Copy-Item $img (Split-Path $out) -Recurse -Force }
$main = $intro + '<div class="edg-pubs" data-highlight="Stuart, H" data-base="http://localhost:8765/" data-updated="' + $updated + '"></div>' +
        '<script type="text/plain" id="edg-pubs-data">' + $bib.Replace('</script', '<\/script') + '</script>' +
        '</div></article>'

# 3. swap the main column and add our CSS/JS
$m = [regex]::Match($shell, '(<main class="content"[^>]*>)[\s\S]*?(</main>)')
if (-not $m.Success) { throw 'Could not find the main column in the live page.' }
$shell = $shell.Substring(0, $m.Index) + $m.Groups[1].Value + $main + $m.Groups[2].Value + $shell.Substring($m.Index + $m.Length)
$shell = $shell.Replace('</head>', "<style>`n$css`n</style></head>")
$shell = $shell.Replace('</body>', "<script>`n" + $js.Replace('</script', '<\/script') + "`n</script></body>")

[IO.File]::WriteAllText($out, $shell, $enc)
"Wrote $out"
