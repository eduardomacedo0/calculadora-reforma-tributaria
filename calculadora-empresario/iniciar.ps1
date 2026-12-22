# Inicia a Calculadora do Empresário:
#   1. a API oficial da calculadora (porta 8080), se ainda não estiver rodando
#   2. o servidor da interface (porta 8090)
#   3. abre o navegador em http://localhost:8090
#
# Uso:  .\iniciar.ps1            (inicia e abre o navegador)
#       .\iniciar.ps1 -SemAbrir  (só inicia)

param([switch]$SemAbrir)

$ErrorActionPreference = 'Stop'
$pastaApp = $PSScriptRoot
$pastaApi = Join-Path (Split-Path $pastaApp -Parent) 'calculadora-rtc-regime-regular'

function Find-Java {
    if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\java.exe'))) { return (Join-Path $env:JAVA_HOME 'bin\java.exe') }
    $jdk = Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory -Filter 'jdk-25*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    if ($jdk) { return (Join-Path $jdk.FullName 'bin\java.exe') }
    $cmd = Get-Command java -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw 'Java 25 não encontrado. Instale com: winget install EclipseAdoptium.Temurin.25.JDK'
}

function Test-Porta([int]$porta) {
    [bool](Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue)
}

function Wait-Url([string]$url, [int]$segundos) {
    $limite = (Get-Date).AddSeconds($segundos)
    while ((Get-Date) -lt $limite) {
        try { Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 3 | Out-Null; return $true } catch { Start-Sleep -Milliseconds 800 }
    }
    return $false
}

$java = Find-Java
Write-Host "Java: $java"

# 1. API oficial
if (Test-Porta 8080) {
    Write-Host 'API da calculadora já está rodando na porta 8080.'
} else {
    $jar = Join-Path $pastaApi 'target\api-regime-geral.jar'
    $banco = Join-Path $pastaApi 'calculadora\db\calculadora-pro.db'
    if (-not (Test-Path $banco)) { throw "Banco não encontrado em $banco. Gere com o Flyway (veja LEIA-ME.md)." }
    if (-not (Test-Path $jar)) { throw "JAR não encontrado em $jar. Gere com: .\mvnw.cmd clean package -DskipTests (na pasta da API)." }
    Write-Host 'Iniciando a API da calculadora (porta 8080)...'
    Start-Process -FilePath $java -ArgumentList '-Dspring.profiles.active=offline', '-jar', 'target\api-regime-geral.jar' `
        -WorkingDirectory $pastaApi -WindowStyle Minimized | Out-Null
    if (-not (Wait-Url 'http://localhost:8080/api/calculadora/dados-abertos/versao' 120)) {
        throw 'A API não respondeu em 2 minutos. Veja a janela minimizada da API para o erro.'
    }
    Write-Host 'API pronta.'
}

# 2. Interface
if (Test-Porta 8090) {
    Write-Host 'Interface já está rodando na porta 8090.'
} else {
    Write-Host 'Iniciando a interface (porta 8090)...'
    Start-Process -FilePath $java -ArgumentList 'Servidor.java', '8090', 'http://localhost:8080' `
        -WorkingDirectory $pastaApp -WindowStyle Minimized | Out-Null
    if (-not (Wait-Url 'http://localhost:8090/' 60)) { throw 'A interface não respondeu. Veja a janela minimizada do servidor.' }
    Write-Host 'Interface pronta.'
}

Write-Host ''
Write-Host 'Calculadora do Empresário: http://localhost:8090' -ForegroundColor Green
Write-Host 'Para encerrar, feche as janelas minimizadas do Java (API e interface).'
if (-not $SemAbrir) { Start-Process 'http://localhost:8090' }
