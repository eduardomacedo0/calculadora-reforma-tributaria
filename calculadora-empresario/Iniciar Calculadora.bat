@echo off
title Calculadora da Reforma Tributaria
rem Inicia a API e a interface e abre o navegador.
rem Usa -ExecutionPolicy Bypass apenas para este script, sem alterar a configuracao do Windows.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar.ps1" %*
if errorlevel 1 (
  echo.
  echo Ocorreu um erro ao iniciar. Leia a mensagem acima.
  pause
  exit /b 1
)
rem Mantem a mensagem visivel por alguns segundos antes de fechar
ping -n 5 127.0.0.1 >nul
exit /b 0
