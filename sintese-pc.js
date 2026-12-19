const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const dirCache = path.join(os.tmpdir(), 'sinestesia-tts');
const processosAtivos = new Set();

function garantirPasta() {
  if (!fs.existsSync(dirCache)) {
    fs.mkdirSync(dirCache, { recursive: true });
  }
}

function lerDuracaoWav(arquivo) {
  try {
    const stat = fs.statSync(arquivo);
    if (stat.size <= 44) return 0;
    const fd = fs.openSync(arquivo, 'r');
    const header = Buffer.alloc(44);
    fs.readSync(fd, header, 0, 44, 0);
    fs.closeSync(fd);
    const byteRate = header.readUInt32LE(28);
    if (byteRate <= 0) return 0;
    return (stat.size - 44) / byteRate;
  } catch {
    return 0;
  }
}

function iniciar() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      return resolve({ idiomaOk: true });
    }
    const ps = `
      Add-Type -AssemblyName System.Speech
      $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
      $v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'pt*' } | Select-Object -First 1
      if ($v) { Write-Output "OK" } else { Write-Output "SEM_PT" }
      $s.Dispose()
    `;
    const proc = spawn('powershell', ['-NoProfile', '-Command', ps]);
    let out = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('close', () => resolve({ idiomaOk: out.includes('OK') }));
    proc.on('error', () => resolve({ idiomaOk: false }));
  });
}

function gerar({ texto, id, taxa = 1.0 }) {
  return new Promise((resolve, reject) => {
    garantirPasta();
    const arquivo = path.join(dirCache, `${id}.wav`);
    const rate = taxa > 1.5 ? 5 : 0;
    const textoB64 = Buffer.from(texto, 'utf8').toString('base64');

    const ps = `
      Add-Type -AssemblyName System.Speech
      $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
      $v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'pt*' } | Select-Object -First 1
      if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
      $s.Rate = ${rate}
      $bytes = [Convert]::FromBase64String($env:SINESTESIA_TXT)
      $txt = [System.Text.Encoding]::UTF8.GetString($bytes)
      $s.SetOutputToWaveFile($env:SINESTESIA_OUT)
      $s.Speak($txt)
      $s.Dispose()
    `;

    const proc = spawn('powershell', ['-NoProfile', '-Command', ps], {
      env: {
        ...process.env,
        SINESTESIA_TXT: textoB64,
        SINESTESIA_OUT: arquivo,
      },
    });

    processosAtivos.add(proc);
    let stderr = '';
    proc.stderr.on('data', (d) => (stderr += d.toString()));

    proc.on('close', (code) => {
      processosAtivos.delete(proc);
      if (code === 0 && fs.existsSync(arquivo)) {
        resolve({
          path: arquivo,
          duracao: lerDuracaoWav(arquivo),
        });
      } else {
        reject(new Error(stderr || 'Cancelado ou erro ao gerar áudio'));
      }
    });
  });
}

function parar() {
  for (const proc of processosAtivos) {
    try { proc.kill(); } catch {}
  }
  processosAtivos.clear();
  return true;
}

function limpar() {
  if (!fs.existsSync(dirCache)) return;
  for (const f of fs.readdirSync(dirCache)) {
    try { fs.unlinkSync(path.join(dirCache, f)); } catch {}
  }
}

module.exports = { iniciar, gerar, parar, limpar };
