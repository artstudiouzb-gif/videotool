# Установка VideoTool на Windows. Запускается из install-windows.bat.
# Ставит всё в %LOCALAPPDATA%\VideoTool (права администратора не нужны):
#   node\  — Node.js только для VideoTool
#   app\   — сама программа (заменяется при обновлении)
#   data\  — ваша база, видео и файлы (при обновлении не трогается)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$NodeVersion = '22.24.0'
$Source = Split-Path -Parent $PSScriptRoot
$Home_ = Join-Path $env:LOCALAPPDATA 'VideoTool'
$AppDir = Join-Path $Home_ 'app'
$NodeDir = Join-Path $Home_ 'node'
$NodeExe = Join-Path $NodeDir 'node.exe'
$Version = (Get-Content (Join-Path $Source 'package.json') -Raw | ConvertFrom-Json).version

function Step($text) { Write-Host ''; Write-Host "==> $text" -ForegroundColor Cyan }

Write-Host ''
Write-Host "  Установка VideoTool $Version" -ForegroundColor White
Write-Host "  Папка: $Home_"

if (-not (Test-Path (Join-Path $Source 'src\desktop.js'))) {
  throw 'Не найдены файлы программы. Распакуйте архив целиком и запустите install-windows.bat из распакованной папки.'
}

# 1. Остановить запущенный VideoTool, чтобы файлы можно было заменить.
$running = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$AppDir*" }
if ($running) {
  Step 'Останавливаю запущенный VideoTool'
  $running | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 1
}

New-Item -ItemType Directory -Force -Path $Home_ | Out-Null

# 2. Node.js (своя копия, на системный Node не влияет).
$haveNode = $false
if (Test-Path $NodeExe) {
  try { $haveNode = ((& $NodeExe -v) -eq "v$NodeVersion") } catch { $haveNode = $false }
}
if (-not $haveNode) {
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  $name = "node-v$NodeVersion-win-$arch"
  $base = "https://nodejs.org/dist/v$NodeVersion"
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("videotool-" + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  try {
    Step "Скачиваю Node.js $NodeVersion ($arch), около 30 МБ"
    $zip = Join-Path $tmp "$name.zip"
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$name.zip" -OutFile $zip
    $sums = (Invoke-WebRequest -UseBasicParsing -Uri "$base/SHASUMS256.txt").Content
    $expected = ($sums -split "`n" | Where-Object { $_ -match "\s$name\.zip\s*$" } | Select-Object -First 1) -replace '\s.*$', ''
    $actual = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash.ToLower()
    if (-not $expected -or $expected.ToLower() -ne $actual) { throw 'Контрольная сумма Node.js не совпала. Попробуйте ещё раз.' }
    Step 'Распаковываю Node.js'
    # tar.exe есть в Windows 10 (1803+) и 11 и распаковывает намного быстрее Expand-Archive.
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (Test-Path $tar) {
      & $tar -xf $zip -C $tmp
      if ($LASTEXITCODE -ne 0) { Expand-Archive -Path $zip -DestinationPath $tmp -Force }
    } else {
      Expand-Archive -Path $zip -DestinationPath $tmp -Force
    }
    if (Test-Path $NodeDir) { Remove-Item -LiteralPath $NodeDir -Recurse -Force }
    Move-Item -LiteralPath (Join-Path $tmp $name) -Destination $NodeDir
  } finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# 3. Файлы программы.
Step 'Копирую программу'
if (Test-Path $AppDir) { Remove-Item -LiteralPath $AppDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $AppDir | Out-Null
foreach ($item in 'src', 'public', 'scripts', 'node_modules', 'package.json', 'package-lock.json') {
  $from = Join-Path $Source $item
  if (Test-Path $from) { Copy-Item -LiteralPath $from -Destination $AppDir -Recurse -Force }
}
if (-not (Test-Path (Join-Path $AppDir 'node_modules\express'))) {
  Step 'Устанавливаю зависимости (npm)'
  Push-Location $AppDir
  try {
    & (Join-Path $NodeDir 'npm.cmd') ci --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm не смог установить зависимости. Проверьте интернет и запустите установку ещё раз.' }
  } finally { Pop-Location }
}

# 4. Ярлыки: рабочий стол и меню «Пуск».
Step 'Создаю ярлыки'
$icon = Join-Path $AppDir 'scripts\videotool.ico'
$launchArgs = "--disable-warning=ExperimentalWarning `"$AppDir\src\desktop.js`""
$shell = New-Object -ComObject WScript.Shell
function Make-Shortcut($path, $target, $arguments, $description) {
  $s = $shell.CreateShortcut($path)
  $s.TargetPath = $target
  $s.Arguments = $arguments
  $s.WorkingDirectory = $Home_
  $s.IconLocation = "$icon,0"
  $s.Description = $description
  $s.WindowStyle = 7 # свёрнутое окно
  $s.Save()
}
$programs = Join-Path ([Environment]::GetFolderPath('Programs')) 'VideoTool'
New-Item -ItemType Directory -Force -Path $programs | Out-Null
$desktop = [Environment]::GetFolderPath('Desktop')
Make-Shortcut (Join-Path $desktop 'VideoTool.lnk') $NodeExe $launchArgs 'VideoTool — AI-видео'
Make-Shortcut (Join-Path $programs 'VideoTool.lnk') $NodeExe $launchArgs 'VideoTool — AI-видео'
$uninstallCmd = "-NoProfile -ExecutionPolicy Bypass -File `"$AppDir\scripts\uninstall-windows.ps1`""
Make-Shortcut (Join-Path $programs 'Удалить VideoTool.lnk') 'powershell.exe' $uninstallCmd 'Удалить VideoTool'
$s = $shell.CreateShortcut((Join-Path $programs 'Удалить VideoTool.lnk')); $s.WindowStyle = 1; $s.Save()

# 5. Запись в «Параметры → Приложения», чтобы удалить можно было и оттуда.
$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VideoTool'
New-Item -Path $reg -Force | Out-Null
$values = @{
  DisplayName = 'VideoTool'
  DisplayVersion = $Version
  Publisher = 'VideoTool'
  InstallLocation = $Home_
  DisplayIcon = $icon
  UninstallString = "powershell.exe $uninstallCmd"
}
foreach ($k in $values.Keys) { New-ItemProperty -Path $reg -Name $k -Value $values[$k] -PropertyType String -Force | Out-Null }
New-ItemProperty -Path $reg -Name NoModify -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $reg -Name NoRepair -Value 1 -PropertyType DWord -Force | Out-Null

Write-Host ''
Write-Host '  Готово! VideoTool установлен.' -ForegroundColor Green
Write-Host '  Запускайте его ярлыком «VideoTool» на рабочем столе или в меню «Пуск».'
Write-Host '  При первом запуске придумайте логин и пароль, затем вставьте API-ключ в «Настройки → API-ключи».'
Write-Host ''

# 6. Первый запуск.
Start-Process -FilePath $NodeExe -ArgumentList $launchArgs -WorkingDirectory $Home_ -WindowStyle Minimized
