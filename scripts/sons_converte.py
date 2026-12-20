"""Converte os originais de arte/sons-brutos/ para lab/sons/.

Efeitos viram Opus (.ogg) com volume normalizado; músicas viram MP3 de 128 kbps.
Uso: py -3 scripts/sons_converte.py
"""
import pathlib, subprocess

RAIZ = pathlib.Path(__file__).resolve().parent.parent
BRUTOS = RAIZ / 'arte' / 'sons-brutos'
SAIDA = RAIZ / 'lab' / 'sons'

def roda(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True, stdin=subprocess.DEVNULL)

def volume_medio(f):
    r = subprocess.run(['ffmpeg', '-i', str(f), '-af', 'volumedetect', '-f', 'null', '-'],
                       capture_output=True, text=True, stdin=subprocess.DEVNULL)
    linha = next(l for l in r.stderr.splitlines() if 'mean_volume' in l)
    return float(linha.split('mean_volume:')[1].split()[0])

def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    for f in sorted(BRUTOS.glob('*.mp3')):
        nome = f.stem
        if nome.startswith('musica-'):
            roda('-i', str(f), '-af', 'loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:d=2,areverse,afade=t=in:d=4,areverse', '-ar', '44100',
                 '-c:a', 'libmp3lame', '-b:a', '128k', str(SAIDA / f'{nome}.mp3'))
        else:
            # Ganho fixo até um volume médio comum: o loudnorm de uma passada
            # deixava ambientes parecidos até 13 dB diferentes.
            curto = nome.startswith('passos-') or nome.startswith('trovao-')
            alvo = -21 if curto else -29
            ganho = alvo - volume_medio(f)
            filtro = f'volume={ganho:.1f}dB,alimiter=limit=0.89:level=false'
            if nome.startswith('passos-'):
                filtro = 'silenceremove=start_periods=1:start_threshold=-50dB,' + filtro
            roda('-i', str(f), '-af', filtro, '-ar', '48000', '-ac', '2' if not nome.startswith('passos-') else '1',
                 '-c:a', 'libopus', '-b:a', '64k' if curto else '96k', str(SAIDA / f'{nome}.ogg'))
        print('ok', nome, flush=True)

if __name__ == '__main__':
    main()
