# dev.ps1 — Mulakan Market AI Dashboard
# Menutup HANYA proses pada port 5173 (tidak menjejaskan projek lain),
# kemudian jalankan dev server.
#
# Cara guna:  klik-kanan fail ini -> "Run with PowerShell"
#             atau dalam terminal:  .\dev.ps1

$ErrorActionPreference = 'SilentlyContinue'

# 1) Cari proses yang memegang port 5173 (kalau ada)
$conn = netstat -ano | findstr ":5173" | findstr "LISTENING"

if ($conn) {
    $pidOnPort = ($conn | Select-Object -First 1).Trim().Split()[-1]
    Write-Host "Menutup proses lama pada port 5173 (PID $pidOnPort)..." -ForegroundColor Yellow
    Stop-Process -Id $pidOnPort -Force
    Start-Sleep -Seconds 1
}
else {
    Write-Host "Port 5173 bebas." -ForegroundColor DarkGray
}

# 2) Jalankan dev server dari folder projek
Set-Location -Path $PSScriptRoot
Write-Host "Memulakan Market AI Dashboard di http://localhost:5173/ ..." -ForegroundColor Cyan
npm run dev
