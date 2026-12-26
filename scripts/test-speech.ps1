param([switch]$SyntheticPcm)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$m=[IO.MemoryStream]::new()
$s=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToAudioStream($m, $format)
$s.Speak('Can you explain how a database index works?')
$s.SetOutputToNull()
if ($SyntheticPcm) {
  $m.Position = 0
  $m.WriteTo([Console]::OpenStandardOutput())
  exit 0
}
$dir=Join-Path $env:LOCALAPPDATA 'app.sidenote.desktop\speech-b5907'
$p=[Diagnostics.Process]::new()
$p.StartInfo.FileName=Join-Path $dir 'whisper-cli.exe'
$p.StartInfo.WorkingDirectory=$dir
$p.StartInfo.Arguments='-m speech.bin --vad --vad-model vad.bin -ac 512 -nt -np -otxt -of - -f -'
$p.StartInfo.UseShellExecute=$false
$p.StartInfo.RedirectStandardInput=$true
$p.StartInfo.RedirectStandardOutput=$true
$p.StartInfo.CreateNoWindow=$true
$pcm=$m.ToArray()
if ($pcm.Length -lt 16000) { throw 'Synthetic voice produced insufficient PCM' }
$wave=[IO.MemoryStream]::new()
$writer=[IO.BinaryWriter]::new($wave)
$writer.Write([Text.Encoding]::ASCII.GetBytes('RIFF'))
$writer.Write([int](36+$pcm.Length))
$writer.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt '))
$writer.Write([int]16)
$writer.Write([int16]1)
$writer.Write([int16]1)
$writer.Write([int]16000)
$writer.Write([int]32000)
$writer.Write([int16]2)
$writer.Write([int16]16)
$writer.Write([Text.Encoding]::ASCII.GetBytes('data'))
$writer.Write([int]$pcm.Length)
$writer.Write($pcm)
$writer.Flush()
# A StreamWriter created with the runner's default encoding can prepend a BOM.
$original = [Console]::InputEncoding
try {
  [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
  $null=$p.Start()
} finally {
  [Console]::InputEncoding = $original
}
$pipe=$p.StandardInput.BaseStream
$wave.WriteTo($pipe)
$pipe.Close()
$out=$p.StandardOutput.ReadToEnd()
$p.WaitForExit()
"Exit $($p.ExitCode) synthetic match $($out -match 'database')"
if ($p.ExitCode -ne 0 -or $out -notmatch 'database') {throw 'speech check failed'}
