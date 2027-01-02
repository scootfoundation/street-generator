# Opens the app's window on a Windows machine, takes a picture of the screen every so often, and fails if the app stops or its pages never ask for anything.
#   ./window.ps1 <folder with street-app.exe> <folder for the pictures>
param([string]$app, [string]$out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
New-Item -ItemType Directory -Force $out | Out-Null
$exe = (Resolve-Path "$app/street-app.exe").Path
# --try: opens a street by itself, as nobody is here to click
$p = Start-Process $exe -ArgumentList '--try', 'sample=dominion#preview' -PassThru
foreach ($s in 10, 30, 60, 100, 150) {
  while (((Get-Date) - $p.StartTime).TotalSeconds -lt $s) { Start-Sleep -Milliseconds 500 }
  if ($p.HasExited) { Get-Content "$app/last-run.txt"; throw "the app stopped ($($p.ExitCode))" }
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $i.Save((Join-Path (Resolve-Path $out) "$s-seconds.png"))
}
Copy-Item "$app/last-run.txt" $out
Get-Content "$app/last-run.txt"
Get-Process msedgewebview2, street-app -ErrorAction SilentlyContinue | Format-Table Name, Id, @{ n = 'MB'; e = { [int]($_.WorkingSet64 / 1MB) } }, CPU
Stop-Process $p
if (-not (Select-String -Quiet 'the builder is ready' "$app/last-run.txt")) { throw 'the page that builds streets never started' }
