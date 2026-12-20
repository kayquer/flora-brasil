"""Gera os sons e músicas do laboratório pela API da ElevenLabs.

Uso: py -3 scripts/sons.py [nome ...]
A chave vem do arquivo em ELEVEN_CHAVE_ARQ (padrão ~/.chaves/elevenlabs-chave.txt).
Os originais ficam em arte/sons-brutos/ (fora do git); scripts/sons_converte.py
gera os .ogg/.m4a de lab/sons/.
"""
import json, os, sys, time, urllib.request, urllib.error, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SAIDA = RAIZ / 'arte' / 'sons-brutos'
ARQ = os.environ.get('ELEVEN_CHAVE_ARQ', str(pathlib.Path.home() / '.chaves' / 'elevenlabs-chave.txt'))
CHAVE = pathlib.Path(ARQ).read_text().strip()

# (nome, texto, duração em s, loop)
EFEITOS = [
  ('vento-leve', 'Gentle steady wind blowing across an open grassland, soft airy whoosh, no birds, no voices, continuous ambience', 22, True),
  ('vento-forte', 'Strong gusty wind through trees and tall grass, rising and falling gusts, no rain, continuous ambience', 22, True),
  ('folhas', 'Leaves of a tropical forest canopy rustling in a breeze, soft continuous foliage rustle, no birds, no wind howl', 22, True),
  ('garoa', 'Light drizzle falling on leaves and soil, soft gentle patter, continuous, no thunder', 22, True),
  ('chuva', 'Steady moderate tropical rain falling on broad leaves and dirt ground, continuous, no thunder', 22, True),
  ('temporal', 'Heavy tropical downpour, intense torrential rain on forest canopy, continuous roar of rain, no thunder', 22, True),
  ('trovao-1', 'Single loud thunder clap with long rolling rumble fading out, outdoors, rain in the background', 9, False),
  ('trovao-2', 'Distant rolling thunder rumble, deep and long, fading away', 9, False),
  ('agua', 'Small clear stream flowing over stones in a forest, gentle babbling water, continuous, no birds', 22, True),
  ('amazonia-dia', 'Amazon rainforest daytime ambience, dense insects, distant tropical birds, occasional macaw call, humid jungle atmosphere, continuous', 26, True),
  ('mata-dia', 'Brazilian Atlantic forest morning ambience, songbirds, thrush and tanager calls, soft insects, continuous', 26, True),
  ('cerrado-dia', 'Brazilian savanna cerrado midday ambience, loud cicadas, dry grass, a few distant birds, hot and dry atmosphere, continuous', 26, True),
  ('campo-dia', 'Open farmland and pasture ambience in Brazil, distant cattle, lapwing bird calls, wind over grass, rural countryside, continuous', 26, True),
  ('pantanal-dia', 'Brazilian Pantanal wetland ambience, water birds, herons and ducks, frogs, gentle water, continuous', 26, True),
  ('noite', 'Tropical night ambience in Brazil, crickets, tree frogs, occasional owl, calm and continuous, no wind', 26, True),
  ('passos-folhas', 'Single footstep on dry fallen leaves and twigs on forest floor, one crunchy step', 0.8, False),
  ('passos-terra', 'Single footstep on soft dirt and grass, one muffled step', 0.7, False),
  ('passos-agua', 'Single footstep splashing in shallow muddy water, one step', 0.8, False),
]

MUSICAS = [
  ('musica-bossa', 'Very soft lo-fi bossa nova instrumental, nylon string guitar, mellow Rhodes piano, gentle brushed drums with bossa nova rhythm, warm vinyl crackle, slow and relaxing, calm nature mood, 78 bpm, no vocals', 150000),
  ('musica-baiao', 'Very soft lo-fi instrumental with a gentle Brazilian baiao rhythm, soft accordion pads, acoustic guitar, muted zabumba and triangle, warm tape saturation, relaxing and slow, no vocals', 150000),
  ('musica-choro', 'Very soft lo-fi instrumental inspired by Brazilian choro and samba, cavaquinho and seven string guitar, soft flute melody, light pandeiro groove, vinyl crackle, slow and calm, no vocals', 150000),
]

def post(url, corpo, destino, tentativas=4):
    req = urllib.request.Request(url, data=json.dumps(corpo).encode(), method='POST',
        headers={'xi-api-key': CHAVE, 'Content-Type': 'application/json'})
    for n in range(tentativas):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                destino.write_bytes(r.read())
            return
        except urllib.error.HTTPError as e:
            corpo_erro = e.read().decode(errors='replace')[:300]
            if e.code != 429 or n == tentativas - 1:
                raise SystemExit(f'{e.code} {destino.name}: {corpo_erro}')
            print('429, esperando', corpo_erro, flush=True)
            time.sleep(30 * (n + 1))

def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    pedidos = set(sys.argv[1:])
    for nome, texto, dur, loop in EFEITOS:
        if pedidos and nome not in pedidos: continue
        destino = SAIDA / f'{nome}.mp3'
        if destino.exists() and not pedidos: continue
        corpo = {'text': texto, 'duration_seconds': dur, 'prompt_influence': .5, 'model_id': 'eleven_text_to_sound_v2'}
        if loop: corpo['loop'] = True
        post('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_192', corpo, destino)
        print('ok', nome, flush=True)
    for nome, texto, ms in MUSICAS:
        if pedidos and nome not in pedidos: continue
        destino = SAIDA / f'{nome}.mp3'
        if destino.exists() and not pedidos: continue
        post('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192',
             {'prompt': texto, 'music_length_ms': ms, 'force_instrumental': True}, destino)
        print('ok', nome, flush=True)

if __name__ == '__main__':
    main()
