param(
    [string]$JsonPath = "",
    [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

if ([string]::IsNullOrWhiteSpace($JsonPath)) {
    $DownloadsDir = Join-Path $HOME "Downloads"
    $Latest = Get-ChildItem -Path $DownloadsDir -Filter "Samaj_Kalyan_Master_Data_*.json" -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
    if (-not $Latest) {
        throw "No Samaj_Kalyan_Master_Data_*.json found in $DownloadsDir. Pass -JsonPath explicitly."
    }
    $JsonPath = $Latest.FullName
}

if (-not (Test-Path $JsonPath)) {
    throw "JSON file not found: $JsonPath"
}

Write-Host "Using source JSON: $JsonPath" -ForegroundColor Cyan

$nodeScript = @'
const fs = require('fs');
const path = require('path');
const repoRoot = process.argv[1];
const jsonPath = process.argv[2];
const { normalizeDataset, buildPortalFiles } = require(path.join(repoRoot, 'chrome-extension', 'background.js'));

const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const normalized = normalizeDataset(raw);
if (!normalized.length) {
    console.error('Error: Zero valid student records in source JSON');
    process.exit(1);
}

const files = buildPortalFiles(normalized);
fs.writeFileSync(path.join(repoRoot, 'data.js'), files.dataJsText, 'utf8');
fs.writeFileSync(path.join(repoRoot, 'scholarship_data.json'), files.jsonText, 'utf8');
fs.writeFileSync(path.join(repoRoot, 'scholarship_data.csv'), files.csvText, 'utf8');

console.log(`Updated data.js, scholarship_data.json, scholarship_data.csv (${normalized.length} records, version=${files.version})`);
'@

node -e $nodeScript $RepoRoot $JsonPath
if ($LASTEXITCODE -ne 0) {
    throw "Failed to generate portal dataset files."
}

if (-not $NoPush) {
    git -C $RepoRoot add data.js scholarship_data.json scholarship_data.csv
    $diffCheck = git -C $RepoRoot diff --cached --name-only
    if ($diffCheck) {
        $dateStamp = Get-Date -Format "yyyy-MM-dd HH:mm"
        git -C $RepoRoot commit -m "Update website scholarship dataset ($dateStamp)"
    }
    git -C $RepoRoot push origin main
    Write-Host "Successfully pushed updated website data to GitHub!" -ForegroundColor Green
}
