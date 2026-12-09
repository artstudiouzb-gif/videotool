# Удаление VideoTool на Windows (ярлык «Удалить VideoTool» или «Параметры → Приложения»).
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Windows.Forms
# Не держать папку программы открытой, иначе её не удалить.
Set-Location $env:TEMP

$Home_ = Join-Path $env:LOCALAPPDATA 'VideoTool'
$AppDir = Join-Path $Home_ 'app'
$DataDir = Join-Path $Home_ 'data'

$answer = [System.Windows.Forms.MessageBox]::Show(
  "Удалить VideoTool с этого компьютера?",
  'VideoTool', 'YesNo', 'Question')
if ($answer -ne 'Yes') { exit 0 }

$keepData = [System.Windows.Forms.MessageBox]::Show(
  "Сохранить ваши данные: базу, готовые видео и файлы?`n`nОни лежат в $DataDir.`n«Да» — оставить (пригодятся при повторной установке), «Нет» — удалить навсегда.",
  'VideoTool', 'YesNo', 'Warning')

# Остановить запущенный VideoTool.
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$AppDir*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 1

Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'VideoTool.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Programs')) 'VideoTool') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VideoTool' -Recurse -Force -ErrorAction SilentlyContinue

foreach ($dir in 'app', 'node') {
  Remove-Item -LiteralPath (Join-Path $Home_ $dir) -Recurse -Force -ErrorAction SilentlyContinue
}
if ($keepData -eq 'No') {
  Remove-Item -LiteralPath $Home_ -Recurse -Force -ErrorAction SilentlyContinue
}

$msg = if ($keepData -eq 'No') { 'VideoTool удалён.' } else { "VideoTool удалён. Ваши данные остались в $DataDir." }
[System.Windows.Forms.MessageBox]::Show($msg, 'VideoTool', 'OK', 'Information') | Out-Null
