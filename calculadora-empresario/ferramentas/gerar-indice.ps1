# Regera web/dados/indice.json a partir do banco da calculadora oficial.
# Rode depois de atualizar a API/banco (git pull + flyway:migrate).
# Uso: powershell -ExecutionPolicy Bypass -File ferramentas\gerar-indice.ps1

$ErrorActionPreference = 'Stop'
$pastaApp = Split-Path $PSScriptRoot -Parent
$jdk = Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory -Filter 'jdk-25*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
$java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\java.exe' } elseif ($jdk) { Join-Path $jdk.FullName 'bin\java.exe' } else { 'java' }
$driver = Get-ChildItem "$env:USERPROFILE\.m2\repository\org\xerial\sqlite-jdbc" -Recurse -Filter 'sqlite-jdbc-*.jar' | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $driver) { throw 'Driver SQLite não encontrado no ~/.m2. Compile a API uma vez (mvnw package) para baixá-lo.' }
Push-Location $pastaApp
try {
    & $java -cp $driver.FullName 'ferramentas\GerarIndice.java'
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar o índice.' }
} finally { Pop-Location }
