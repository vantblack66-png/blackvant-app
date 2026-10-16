# dev-watch.ps1 — Jalankan dev server dengan AUTO-RESTART
#
# Berguna kalau proses node sering dimatikan oleh tooling lain
# (cth: restart projek lain yang menjalankan "taskkill node" global).
#
# Server akan dihidupkan semula secara automatik bila ia mati.
# Hentikan dengan Ctrl+C.
#
# Cara guna:  klik-kanan -> "Run with PowerShell"
#             atau dalam terminal:  .\dev-watch.ps1

$ErrorActionPreference = 'SilentlyContinue'
Set-Location -Path $PSScriptRoot

$attempt = 0

while ($true) {
    $attempt++
    Write-Host "=== [cubaan $attempt] Memulakan Market AI Dashboard... ===" -ForegroundColor Cyan

    # Bebaskan port 5173 sahaja (tidak sentuh projek lain)
    $conn = netstat -ano | findstr ":5173" | findstr "LISTENING"
    if ($conn) {
        $pidOnPort = ($conn | Select-Object -First 1).Trim().Split()[-1]
        Write-Host "  Menutup proses lama pada port 5173 (PID $pidOnPort)" -ForegroundColor DarkGray
        Stop-Process -Id $pidOnPort -Force
        Start-Sleep -Seconds 1
    }

    npm run dev

    Write-Host "  Server berhenti. Cuba lagi dalam 3 saat... (Ctrl+C untuk keluar)" -ForegroundColor Yellow
    Start-Sleep -Seconds 3
}
