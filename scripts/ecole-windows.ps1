# Starts the app with Windows, before anyone signs in, and starts it again within 5 minutes if it stops.
#
# Once, from PowerShell opened as administrator, in the app's folder:
#   powershell -ExecutionPolicy Bypass -File scripts\ecole-windows.ps1
# To take it away:
#   powershell -ExecutionPolicy Bypass -File scripts\ecole-windows.ps1 -Retirer
#Requires -RunAsAdministrator
param([switch]$Retirer)
$ErrorActionPreference = "Stop"
$Nom = "Auto Ecole Anis"

if ($Retirer) {
  Stop-ScheduledTask -TaskName $Nom -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $Nom -Confirm:$false
  Write-Output "Démarrage automatique retiré."
  return
}

$Dossier = Split-Path -Parent $PSScriptRoot
$Node = (Get-Command node).Source
if (-not (Test-Path (Join-Path $Dossier "data\ecole.db"))) { throw "Créez d'abord le compte du gérant : npm run ecole:compte" }

$Action = New-ScheduledTaskAction -Execute $Node -Argument "`"$Dossier\scripts\ecole.mjs`" demarrer" -WorkingDirectory $Dossier
# At startup, and every 5 minutes: if the app is already running, nothing happens (IgnoreNew).
$AuDemarrage = New-ScheduledTaskTrigger -AtStartup
$Relance = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5)
# S4U: runs under this account without storing its password, even when nobody is signed in.
$Compte = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType S4U -RunLevel Limited
$Reglages = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $Nom -Action $Action -Trigger $AuDemarrage, $Relance -Principal $Compte -Settings $Reglages -Force | Out-Null
Start-ScheduledTask -TaskName $Nom
Write-Output "L'application démarrera avec Windows. Vérifiez dans une minute : http://localhost:3080"
