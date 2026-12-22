# 把手機照片縮小後放進文章資料夾。
# - 長邊縮到最多 2000px、JPEG 品質 82（Hugo 建置時會再產生 800／1280 寬的版本）
# - 依 EXIF 方向轉正，再重新編碼：重新編碼會丟掉所有 EXIF，包含 GPS 拍攝地點，避免洩漏家裡或私人地點
# 用法：pwsh -File shrink-images.ps1 -OutDir <文章資料夾> -Files <照片1>,<照片2>... [-Names feature,photo-1,...]
param(
  [Parameter(Mandatory)] [string]   $OutDir,
  [Parameter(Mandatory)] [string[]] $Files,
  [string[]] $Names,
  [int] $MaxEdge = 2000,
  [int] $Quality = 82
)
$ErrorActionPreference = 'Stop'
# 用 pwsh -File 呼叫時，逗號分隔的清單會變成一整個字串，這裡拆開
$Files = @($Files | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
if ($Names) { $Names = @($Names | ForEach-Object { $_ -split ',' } | Where-Object { $_ }) }
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $OutDir | Out-Null

$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$Quality)

for ($i = 0; $i -lt $Files.Count; $i++) {
  $src = (Resolve-Path $Files[$i]).Path
  $name = if ($Names -and $i -lt $Names.Count) { $Names[$i] } else { 'photo-{0}' -f ($i + 1) }
  $dest = Join-Path $OutDir "$name.jpg"

  $img = [System.Drawing.Image]::FromFile($src)
  try {
    # EXIF 0x0112 = 拍攝方向；手機直拍的照片要轉正，不然丟掉 EXIF 後會變橫的
    if ($img.PropertyIdList -contains 0x0112) {
      switch ($img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
        6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
        8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
      }
    }
    $scale = [Math]::Min(1.0, $MaxEdge / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale); $h = [int][Math]::Round($img.Height * $scale)

    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::White)   # PNG 透明背景轉 JPEG 時補白底
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $bmp.Save($dest, $jpeg, $params)
    $bmp.Dispose()
  } finally { $img.Dispose() }

  $kb = [Math]::Round((Get-Item $dest).Length / 1KB)
  "{0} -> {1} ({2}x{3}, {4} KB)" -f (Split-Path $src -Leaf), $dest, $w, $h, $kb
}
