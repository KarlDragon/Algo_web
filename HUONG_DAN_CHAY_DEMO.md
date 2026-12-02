# Hướng dẫn chạy demo Algo_web trên Windows

Demo chạy trên máy local và dùng database riêng tại `%LOCALAPPDATA%\AlgoWebDemo\demo.db`; không dùng `BE\users.db`. Quick Tunnel tạo URL công khai tạm thời, nên chỉ dùng tài khoản và dữ liệu demo.

## Cần chuẩn bị

- Python và Node.js đã cài đặt.
- `FE\node_modules` đã có. Nếu chưa, chạy `npm ci` trong thư mục `FE`.
- Cloudflared đã cài đặt. Nếu chưa, chạy `winget install --id Cloudflare.cloudflared --exact`.

Mở **3 cửa sổ PowerShell** và để cả 3 cửa sổ mở trong suốt lúc demo.

## 1. Khởi động backend

Trong cửa sổ PowerShell thứ nhất:

```powershell
Set-Location D:\Algo_web\BE

$demoDir = Join-Path $env:LOCALAPPDATA 'AlgoWebDemo'
New-Item -ItemType Directory -Force -Path $demoDir | Out-Null
$demoDb = Join-Path $demoDir 'demo.db'
$env:DATABASE_URL = 'sqlite:///' + ($demoDb -replace '\\','/')

$secretBytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($secretBytes)
$env:JWT_SECRET_KEY = [Convert]::ToBase64String($secretBytes)
$rng.Dispose()

$env:TRUSTED_HOSTS = 'localhost,127.0.0.1'
$env:PYTHONIOENCODING = 'utf-8'

python -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw 'Alembic migration failed.' }

python -m seed
if ($LASTEXITCODE -ne 0) { throw 'Demo data seeding failed.' }

python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Không đóng cửa sổ này khi demo. Database demo được giữ lại qua các lần chạy; migration và seed có thể chạy lại an toàn.

## 2. Chạy frontend

Trong cửa sổ PowerShell thứ hai:

```powershell
Set-Location D:\Algo_web\FE
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
.\node_modules\.bin\vite.cmd preview --host 127.0.0.1 --port 4173 --strictPort
```

Để cửa sổ này mở.

## 3. Tạo link truy cập từ bên ngoài

Trong cửa sổ PowerShell thứ ba:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel --url http://127.0.0.1:4173 --http-host-header localhost:4173
```

Sao chép URL `https://....trycloudflare.com` do lệnh in ra. URL này đổi mỗi lần tunnel được tạo và chỉ hoạt động khi cả ba cửa sổ trên vẫn chạy.

Để tạo link ngắn cho URL mới:

```powershell
$longUrl = 'https://joy-inches-velvet-using.trycloudflare.com/'
$result = Invoke-RestMethod -Method Post `
  -Uri 'https://spoo.me/api/v1/shorten' `
  -ContentType 'application/json' `
  -Body (@{ long_url = $longUrl } | ConvertTo-Json)
$result.short_url
```

Link ngắn chỉ trỏ đến tunnel hiện tại; khi tunnel dừng hoặc tạo lại, cần tạo link ngắn mới. Dịch vụ rút gọn link bên thứ ba sẽ nhận URL đích.

## Dừng demo

Nhấn `Ctrl+C` trong từng cửa sổ PowerShell. Người truy cập link có thể đăng ký tài khoản; hãy dùng email và mật khẩu riêng cho demo, không tái sử dụng mật khẩu thật.
