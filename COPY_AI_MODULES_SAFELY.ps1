param(
  [Parameter(Mandatory=$true)][string]$TargetRoot
)
$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = (Resolve-Path $TargetRoot).Path
$paths = @(
  'frontend/css/pages/app/taskflow-ai-features.css',
  'frontend/js/api/taskflow-ai-api.js',
  'frontend/js/pages/app/projects/taskflow-ai-panels.js',
  'backend/src/TaskFlow.Api/Features/Ai/AiContracts.cs',
  'backend/src/TaskFlow.Api/Features/Ai/AiController.cs',
  'backend/src/TaskFlow.Api/Features/Ai/N8nAiClient.cs',
  'backend/src/TaskFlow.Api/Features/Ai/AiServiceCollectionExtensions.cs'
)
foreach ($relative in $paths) {
  $from = Join-Path $source $relative
  $to = Join-Path $target $relative
  if (!(Test-Path $from)) { throw "Source not found: $from" }
  if (Test-Path $to) {
    $backup = "$to.backup-before-ai"
    if (!(Test-Path $backup)) { Copy-Item $to $backup }
  } else {
    New-Item -ItemType Directory -Force -Path (Split-Path $to) | Out-Null
  }
  Copy-Item -Force $from $to
  Write-Host "Copied: $relative"
}
Write-Host 'AI modules copied. IMPORTANT: Review and merge HTML page changes manually. See docs/ai-n8n/RUN_FROM_ZERO_AR.md'
