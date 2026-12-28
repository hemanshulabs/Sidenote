$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot)
$build = "src-tauri/target/intent-build"
$lab = "agent-system/training"
$run = (Resolve-Path "$lab/runs").Path
if (!(Test-Path "$build/env/Scripts/pyinstaller.exe")) {
  uv venv "$build/env" --python "$lab/.venv/Scripts/python.exe"
  if ($LASTEXITCODE) {throw "Environment setup failed"}
}
  uv pip install --python "$build/env/Scripts/python.exe" pyinstaller==6.22.3 numpy==2.5.5 onnxruntime==1.32.0 tokenizers==0.23.3
  if ($LASTEXITCODE) {throw "Dependency setup failed"}
& "$build/env/Scripts/pyinstaller.exe" --noconfirm --log-level ERROR --onedir --name intent --specpath $build --distpath "$build/out" --workpath "$build/work-023" --paths $lab --paths agent-system/prototype --paths agent-system/benchmarks --add-data "$run/question-v2/detector.json:runs/question-v2" --add-data "$run/dictaria-question-classifier/model.onnx:runs/dictaria-question-classifier" --add-data "$run/dictaria-question-classifier/tokenizer.json:runs/dictaria-question-classifier" --add-data "$run/dictaria-question-classifier/labels.json:runs/dictaria-question-classifier" scripts/intent_worker.py
if ($LASTEXITCODE) {throw "Intent worker build failed"}
