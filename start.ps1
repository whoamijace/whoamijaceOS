# Starts Get Up hidden on 127.0.0.1:8900 if it is not running, and shares it on his own Tailscale network only (https :8901, never Funnel).
$root = $PSScriptRoot
if (-not (Get-NetTCPConnection -LocalPort 8900 -State Listen -ErrorAction SilentlyContinue)) {
  $node = (Get-Command node -ErrorAction Stop).Source
  Start-Process -FilePath $node -ArgumentList 'app\server.mjs' -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $root 'server.log') -RedirectStandardError (Join-Path $root 'server.err.log')
}
tailscale serve --bg --https=8901 http://127.0.0.1:8900 | Out-Null
