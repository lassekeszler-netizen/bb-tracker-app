# Lokaler Vorschau-Server fuer die BB-Tracker Web-App (nur zum Testen).
# - liefert die Dateien aus webapp\ aus
# - POST /__icon/<name>.png speichert ein in tools/make-icons.html erzeugtes Icon unter webapp\icons\
# Hinweis: Diese Datei bewusst nur mit ASCII-Zeichen schreiben, Windows PowerShell 5.1 liest sie sonst als ANSI.
param([int]$Port = 5180)

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$iconDir = Join-Path $root 'icons'
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'
}
$utf8 = [Text.Encoding]::UTF8

function Send-Bytes($res, [int]$code, [string]$type, [byte[]]$bytes) {
  $res.StatusCode = $code
  $res.ContentType = $type
  $res.Headers.Add('Cache-Control', 'no-store')
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host ("BB-Tracker - Vorschau laeuft auf http://localhost:$Port/")

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
    if ($req.HttpMethod -eq 'POST' -and $path -match '^/__icon/((icon-\d+|icon-maskable-\d+|apple-touch-icon)\.png)$') {
      New-Item -ItemType Directory -Force $iconDir | Out-Null
      $ms = New-Object IO.MemoryStream
      $req.InputStream.CopyTo($ms)
      [IO.File]::WriteAllBytes((Join-Path $iconDir $Matches[1]), $ms.ToArray())
      Write-Host ('Icon gespeichert: ' + $Matches[1] + ' (' + $ms.Length + ' Bytes)')
      Send-Bytes $res 200 'application/json; charset=utf-8' ($utf8.GetBytes('{"ok":true}'))
      continue
    }
    if ($path.EndsWith('/')) { $path = $path + 'index.html' }
    $full = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
    if (-not $full.StartsWith($root) -or -not (Test-Path $full -PathType Leaf)) {
      Send-Bytes $res 404 'text/plain; charset=utf-8' ($utf8.GetBytes('404'))
      continue
    }
    $type = $mime[[IO.Path]::GetExtension($full).ToLower()]
    if (-not $type) { $type = 'application/octet-stream' }
    Send-Bytes $res 200 $type ([IO.File]::ReadAllBytes($full))
  } catch {
    Write-Host ('Fehler: ' + $_)
  } finally {
    $res.Close()
  }
}
