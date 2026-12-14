param([switch]$TestNotification)
$ErrorActionPreference = 'Stop'
$stateDir = Join-Path $env:LOCALAPPDATA 'MoneySyncMaxMonitor'
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
$statePath = Join-Path $stateDir 'state.json'
$state = @{ issue = ''; unreachable = 0; inactive = 0 }
if (Test-Path -LiteralPath $statePath) {
    try {
        $saved = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
        $state.issue = [string]$saved.issue
        $state.unreachable = [int]$saved.unreachable
        $state.inactive = [int]$saved.inactive
    } catch { }
}
$issue = ''
try {
    $output = & "$env:WINDIR\System32\OpenSSH\ssh.exe" -o BatchMode=yes -o ConnectTimeout=10 pi4 'python3 ~/money-sync/max-companion/max-sync-status.py' 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'SSH status check failed' }
    $status = $output | ConvertFrom-Json
    $state.unreachable = 0
    if ($status.service -eq 'active') { $state.inactive = 0 } else { $state.inactive++ }
    if ([int]$status.failures -ge 2) { $issue = 'sync' }
    elseif ($state.inactive -ge 2) { $issue = 'service' }
} catch {
    $state.unreachable++
    if ($state.unreachable -ge 2) { $issue = 'connection' }
}
if ($TestNotification) { $issue = 'test' }
if ($issue -and ($TestNotification -or $issue -ne $state.issue)) {
    $message = switch ($issue) {
        'test' { 'Windows notifications for the Raspberry Pi MAX monitor are working.' }
        'sync' { 'MAX sync failed repeatedly. Open the Pi and check the MAX sign-in and service logs.' }
        'service' { 'The MAX companion service is not running. Check the Pi service status.' }
        'connection' { 'Windows cannot reach the Raspberry Pi over SSH. Check that it is on and connected.' }
    }
    [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
    [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
    $xml = [Windows.Data.Xml.Dom.XmlDocument]::new()
    $xml.LoadXml('<toast><visual><binding template="ToastGeneric"><text>Money Sync - MAX needs attention</text><text></text></binding></visual></toast>')
    $xml.GetElementsByTagName('text').Item(1).AppendChild($xml.CreateTextNode($message)) | Out-Null
    $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
    [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Microsoft.PowerShell_8wekyb3d8bbwe!App').Show($toast)
    if (-not $TestNotification) { $state.issue = $issue }
} elseif (-not $issue -and $state.unreachable -eq 0 -and $state.inactive -eq 0) {
    $state.issue = ''
}
$state | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding UTF8
