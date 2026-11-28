# Apunta .env.local al Supabase de Docker (API http://127.0.0.1:54321).
# Uso (con el stack arriba):  .\scripts\use-local-supabase.ps1
# Luego: npm run dev -- -p 3001
# Para volver a cloud: .\scripts\write-env-local.ps1 -Url "https://…" -AnonKey "…"

$ErrorActionPreference = "Continue"
$webRoot = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $webRoot

# Valores demo oficiales de `supabase start` (locales, no secretos de producción).
$url = "http://127.0.0.1:54321"
$anon = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"

Push-Location $repoRoot
try {
  $probe = Invoke-WebRequest -Uri "$url/auth/v1/health" -UseBasicParsing -TimeoutSec 3 -ErrorAction SilentlyContinue
  if (-not $probe -or $probe.StatusCode -ge 500) {
    Write-Error "Supabase local no responde en $url. Corre: npx supabase start"
  }
} finally {
  Pop-Location
}

$ErrorActionPreference = "Stop"
& (Join-Path $PSScriptRoot "write-env-local.ps1") -Url $url -AnonKey $anon
Write-Host "Stack local listo: Studio http://127.0.0.1:54323 · Mailpit http://127.0.0.1:54324"
Write-Host "Si faltan migraciones: npx supabase migration up"
Write-Host "Reinicia: npm run dev -- -p 3001"
