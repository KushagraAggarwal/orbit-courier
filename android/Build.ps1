param(
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Output = (Join-Path $PSScriptRoot 'dist'),
    [string]$Bundletool
)
$ErrorActionPreference = 'Stop'
if (!$Sdk) { $Sdk = Split-Path (Split-Path (Get-Command adb).Source) }
$tools = Get-ChildItem (Join-Path $Sdk 'build-tools') -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$platform = Get-ChildItem (Join-Path $Sdk 'platforms') -Directory |
    Where-Object { $_.Name -match '^android-\d+$' -and (Test-Path (Join-Path $_.FullName 'android.jar')) } |
    Sort-Object { [int]($_.Name -replace 'android-', '') } -Descending | Select-Object -First 1
if (!$tools -or !$platform) { throw 'Install Android SDK build tools and platform.' }
$android = Join-Path $platform.FullName 'android.jar'
$build = Join-Path $PSScriptRoot '.build'
$classes = Join-Path $build 'classes'
$dex = Join-Path $build 'dex'
$module = Join-Path $build 'module'
$null = New-Item -ItemType Directory -Force $build,$classes,$dex,$module,$Output
$Output = (Resolve-Path $Output).Path
if ($Bundletool) { $Bundletool = (Resolve-Path $Bundletool).Path }
$aapt = Join-Path $tools.FullName 'aapt2.exe'
$signer = Join-Path $tools.FullName 'apksigner.bat'
function Invoke-BuildTool([string]$Tool, [string[]]$ToolArgs) {
    & $Tool @ToolArgs
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with exit code $LASTEXITCODE." }
}
$assets = Join-Path $build 'web'
Push-Location (Split-Path $PSScriptRoot)
try {
    Invoke-BuildTool 'node' @('scripts/build.mjs',$assets)
} finally { Pop-Location }
Push-Location $PSScriptRoot
try {
    Invoke-BuildTool $aapt @('compile','--dir','res','-o',"$build/resources.zip")
    $linkArgs = @('link','-I',$android,'--manifest','AndroidManifest.xml','-A',$assets,"$build/resources.zip")
    Invoke-BuildTool $aapt ($linkArgs + @('-o',"$build/unsigned.apk"))
    Invoke-BuildTool 'javac' @('-encoding','UTF-8','--release','8','-classpath',$android,'-d',$classes,'src/MainActivity.java')
    Invoke-BuildTool (Join-Path $tools.FullName 'd8.bat') @('--min-api','23','--lib',$android,'--output',$dex,"$classes/com/orbitcourier/game/MainActivity.class")
    Invoke-BuildTool 'jar' @('uf',"$build/unsigned.apk",'-C',$dex,'classes.dex')
    Invoke-BuildTool (Join-Path $tools.FullName 'zipalign.exe') @('-f','4',"$build/unsigned.apk","$build/aligned.apk")
    $key = Join-Path $build 'debug.p12'
    if (!(Test-Path $key)) {
        Invoke-BuildTool 'keytool' @('-genkeypair','-keystore',$key,'-storepass','android','-keypass','android','-alias','androiddebugkey','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Android Debug')
    }
    $apk = Join-Path $Output 'Orbit-Courier-preview.apk'
    Invoke-BuildTool $signer @('sign','--v4-signing-enabled','false','--ks',$key,'--ks-pass','pass:android','--out',$apk,"$build/aligned.apk")
    Invoke-BuildTool $signer @('verify','--verbose',$apk)
    if ($Bundletool) {
        Invoke-BuildTool $aapt ($linkArgs + @('--proto-format','-o',"$build/proto.apk"))
        Push-Location $module
        try {
            Invoke-BuildTool 'jar' @('xf',"$build/proto.apk")
            $null = New-Item -ItemType Directory -Force 'manifest','dex'
            Move-Item -Force -LiteralPath 'AndroidManifest.xml' -Destination 'manifest/AndroidManifest.xml'
            Copy-Item -Force -LiteralPath "$dex/classes.dex" -Destination 'dex/classes.dex'
            $archivePath = Join-Path $build 'base.zip'
            $stream = [System.IO.File]::Open($archivePath, [System.IO.FileMode]::Create)
            try {
                $archive = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create)
                try {
                    foreach ($entry in @('manifest','dex','res','assets','resources.pb')) {
                        Get-ChildItem -LiteralPath $entry -Recurse -File | ForEach-Object {
                            $name = [System.IO.Path]::GetRelativePath($module, $_.FullName).Replace('\','/')
                            $null = [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $name)
                        }
                    }
                } finally { $archive.Dispose() }
            } finally { $stream.Dispose() }
        } finally { Pop-Location }
        $bundle = Join-Path $Output 'Orbit-Courier-unsigned.aab'
        Invoke-BuildTool 'java' @("-Djava.io.tmpdir=$build",'-jar',$Bundletool,'build-bundle',"--modules=$build/base.zip","--output=$bundle",'--overwrite')
        Invoke-BuildTool 'java' @("-Djava.io.tmpdir=$build",'-jar',$Bundletool,'validate',"--bundle=$bundle")
    }
} finally { Pop-Location }
