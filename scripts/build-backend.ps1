$ErrorActionPreference = "Stop"

$BackendRoot = Join-Path $PSScriptRoot "..\backend" | Resolve-Path
$Python = Join-Path $BackendRoot ".venv\Scripts\python.exe"
$EntryPoint = Join-Path $BackendRoot "packaging\entrypoint.py"
$PackagingDir = Join-Path $BackendRoot "packaging"
$DistRoot = Join-Path $BackendRoot "build\dist"
$WorkRoot = Join-Path $BackendRoot "build\work"
$AppDist = Join-Path $DistRoot "zona_api"
$Executable = Join-Path $AppDist "zona_api.exe"

if (!(Test-Path $Python)) {
    throw "No se encuentra el Python del backend: $Python"
}

if (!(Test-Path $EntryPoint)) {
    throw "No se encuentra packaging\entrypoint.py"
}

Write-Host "`n===== INSTALANDO PYINSTALLER =====" -ForegroundColor Cyan

& $Python -m pip install "pyinstaller>=6.22,<7"

if ($LASTEXITCODE -ne 0) {
    throw "No se pudo instalar PyInstaller."
}

New-Item -ItemType Directory -Force $DistRoot | Out-Null
New-Item -ItemType Directory -Force $WorkRoot | Out-Null

# Solo elimina la compilación anterior de este ejecutable.
if (Test-Path $AppDist) {
    Remove-Item $AppDist -Recurse -Force
}

Write-Host "`n===== COMPILANDO FASTAPI =====" -ForegroundColor Cyan

$Arguments = @(
    "--noconfirm",
    "--clean",
    "--onedir",
    "--console",
    "--name", "zona_api",
    "--distpath", $DistRoot,
    "--workpath", $WorkRoot,
    "--specpath", $PackagingDir,
    "--paths", (Join-Path $BackendRoot "src"),
    "--collect-submodules", "zona_api",
    "--collect-all", "fastapi",
    "--collect-all", "uvicorn",
    "--collect-all", "sqlalchemy",
    "--collect-all", "pydantic",
    "--collect-all", "pydantic_settings",
    "--collect-all", "psycopg",
    "--collect-all", "psycopg_binary",
    "--collect-all", "argon2",
    "--collect-all", "jwt"
)

& $Python -m PyInstaller @Arguments $EntryPoint

if ($LASTEXITCODE -ne 0) {
    throw "La compilación de FastAPI falló. Revisa el error anterior."
}

if (!(Test-Path $Executable)) {
    throw "La compilación terminó, pero no se encontró zona_api.exe."
}

Write-Host "`n===== COMPILACION COMPLETADA =====" -ForegroundColor Green
Write-Host "Ejecutable: $Executable" -ForegroundColor Green

Get-ChildItem $AppDist -File |
    Select-Object Name, Length
