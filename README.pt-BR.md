# Flora Brasil

[English](README.md) · **Português** · [Español](README.es.md)

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-2f6b3a)](LICENSE)
[![Laboratório online](https://img.shields.io/badge/laborat%C3%B3rio-abrir%20no%20navegador-8fae44)](https://kayquer.github.io/flora-brasil/)
[![GLB no itch](https://img.shields.io/badge/GLB-395%20modelos-e0901c)](https://kkyqr.itch.io/flora-brasil)
![Three.js r187](https://img.shields.io/badge/Three.js-r187-1f3a24)
![WebGPU e WebGL 2](https://img.shields.io/badge/WebGPU%20%7C%20WebGL%202-ok-3d5a40)

**Flora Brasil é uma biblioteca de vegetação procedural brasileira para Three.js e WebGPU. Ela tem 79 espécies e 39 paisagens em dois estilos, realista e low poly, e um pacote com 395 modelos GLB.** Cobre lavouras, culturas perenes, pasto e Pampa, Cerrado, Caatinga, Mata Atlântica, Amazônia, Pantanal e quintal. O laboratório no navegador mostra cada paisagem com seca, chuva, hora do dia, som ambiente e passeio em primeira pessoa.

![Passeio pelo laboratório: o sol atravessa o Cerrado, a seca avança, cai um temporal, a câmera anda pela terra firme e o café sombreado aparece em low poly](docs/midia/flora-brasil-demo.gif)

**[Abrir o laboratório](https://kayquer.github.io/flora-brasil/)** · **[Baixar os 395 GLBs](https://kkyqr.itch.io/flora-brasil)** · [Vídeo em MP4](docs/midia/flora-brasil-demo.mp4)

## Sumário

- [Sobre](#sobre)
- [Instalação](#instalação)
- [Uso rápido](#uso-rápido)
- [Laboratório](#laboratório)
- [Pacote GLB](#pacote-glb)
- [Espécies](#espécies)
- [Validação agronômica](#validação-agronômica)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Contribuindo](#contribuindo)
- [Perguntas frequentes](#perguntas-frequentes)
- [Limitações conhecidas](#limitações-conhecidas)
- [Autoria e créditos](#autoria-e-créditos)
- [Licença](#licença)

## Sobre

- **Modo realista.** Cada espécie entra no catálogo do WeedsJS com perfil, taxonomia e forma próprios. Ela ganha vento, crescimento, estações, níveis de detalhe e contato com corpos, como as plantas originais.
- **Modo low poly.** Um construtor separado gera geometria não indexada de 80 a cerca de 3.900 triângulos por planta, com normais por face e cor por vértice. Ele não usa texturas. Um campo instanciado espalha as espécies com espaçamento por porte e vento no shader, em WebGL ou WebGPU.
- **Estações brasileiras.** No WeedsJS, `winter` vira a **seca**: os ipês florescem sem folhas, as caducifólias da Caatinga perdem a copa e as lavouras anuais somem. As perenes continuam de pé.
- **Pacote GLB.** Cada espécie sai em cinco arquivos: três variações no auge, um na seca e um jovem. Há também um `catalogo.json` com nome, nome científico, altura e triângulos de cada arquivo.

![As espécies em low poly, com altura normalizada](docs/vitrines/geral.png)

| Caatinga arbórea | Terra firme | Mata de araucária |
| --- | --- | --- |
| ![Umbuzeiro, juazeiro, jurema-preta e mandacaru](docs/vitrines/paisagem-caatinga.png) | ![Castanheiras e sumaúmas sobre açaizeiros](docs/vitrines/paisagem-terra-firme.png) | ![Araucárias, samambaiaçus e bromélias](docs/vitrines/paisagem-araucaria.png) |

## Instalação

O pacote ainda não está no npm. Instale direto do GitHub, com o Three.js r187 como dependência de pares:

```sh
npm install three@0.187.0 github:kayquer/flora-brasil
```

Para rodar o laboratório e os testes a partir do código:

```sh
git clone https://github.com/kayquer/flora-brasil.git
cd flora-brasil
npm ci
npm run dev
```

## Uso rápido

### Paisagem realista (WebGPU)

```js
import { createBiome, createWildPlant } from 'flora-brasil'

// Qualquer paisagem da tabela abaixo: cerradoTipico, caatingaArborea, terraFirme...
const cerrado = createBiome({ biome: 'cerradoTipico', extent: 30, seed: 9 })
scene.add(cerrado.group)

// Uma planta sozinha
const ipe = createWildPlant({ species: 'ipeAmarelo', seed: 3 })
scene.add(ipe.group)

function draw(seconds) {
  cerrado.update(camera, seconds, 0.5) // tempo e força do vento
  renderer.render(scene, camera)
}
```

Use `WebGPURenderer` de `three/webgpu`, como no WeedsJS. Estação, crescimento, máscaras de posição e terreno seguem a [API original](docs/API.md).

### Low poly (WebGL ou WebGPU)

```js
import { createLowPolyField, createLowPolyGeometry, updateLowPolyMaterial } from 'flora-brasil/lowpoly'

// Um campo com a mistura de espécies de uma paisagem
const caatinga = createLowPolyField({ biome: 'caatingaArborea', extent: 25, seed: 4, season: 'winter' })
scene.add(caatinga.group)

// Ou só uma espécie, ou uma mistura com pesos
const cafezal = createLowPolyField({ mix: { cafe: 3, bananeira: 1 }, extent: 12 })

// Uma geometria avulsa: variant 0–2, growth 0–1, season peak|spring|summer|autumn|winter
const geo = createLowPolyGeometry('mandacaru', { variant: 1, growth: 0.6 })

function draw(seconds) {
  caatinga.update(seconds, 0.4) // atualiza o vento do material
  renderer.render(scene, camera)
}
```

`createLowPolyField` aceita `heightAt(x, z)` para terreno, `densityAt(x, z)` para máscaras, `density`, `growth`, `season` e `maxInstances`. Ele devolve `{ group, meshes, material, count, update, dispose }`. Com `WebGPURenderer`, use `createLowPolyNodeMaterial` e `updateLowPolyNodeMaterial` de `flora-brasil/lowpoly/webgpu` e passe o material em `material`.

### Dados

```js
import { brasilProfiles, brasilBiomas, brasilCommunities, brasilTaxa } from 'flora-brasil/brasil'

brasilBiomas.caatinga        // ['mandacaru', 'xiqueXique', ...]
brasilProfiles.ipeAmarelo    // altura, espaçamento, cores, se é lenhosa, anual...
brasilTaxa.ipeAmarelo        // { scientificName: 'Handroanthus ochraceus', ... }
```

## Laboratório

A versão publicada abre em [kayquer.github.io/flora-brasil](https://kayquer.github.io/flora-brasil/). Para rodar a partir do código:

```sh
npm ci
npm run dev
```

O Vite abre `/brasil.html`. A página tem três vistas:

- **Paisagens.** Uma paisagem inteira, com as espécies dela em links. O seletor separa os **biomas naturais** (Amazônia, Mata Atlântica, Cerrado, Caatinga, Pantanal, Pampa) das **paisagens cultivadas** (lavouras, pomares, agroflorestas, pastagens, quintal).
- **Espécies.** Três exemplares de uma planta, no chão e no fundo de uma paisagem onde ela ocorre de verdade. Os links levam às outras paisagens da espécie. Por isso espécie e paisagem nunca se misturam numa combinação que não existe.
- **Coleção.** Todas as espécies de um grupo lado a lado, em escala real.

Realista e low poly ficam no alto. O painel **Ambiente** muda tudo em tempo real, sem reconstruir a cena:

- **Hora.** O sol nasce às 6 h e se põe às 18 h, com luz e fundo alaranjados no poente. À noite a luz vira a da lua, com estrelas.
- **Chuva.** Seco, garoa, chuva ou temporal. Nuvens procedurais cobrem o céu pintado (abertas na garoa, fechadas e escuras no temporal) e andam com o vento. A chuva molha as plantas e o chão, aproxima a neblina e aumenta o vento. No temporal caem relâmpagos.
- **Seca.** Vai das chuvas à seca plena. As folhas caem uma a uma, o capim vira palha e as lavouras amadurecem de pé. Os ipês florescem no fim da seca, e as anuais só somem na seca plena, quando já foram colhidas.
- **Quantidade e distância.** A paisagem é plantada em volta da câmera até a distância escolhida. Dali em diante tudo some na neblina, na cor do horizonte pintado. As plantas não rareiam, não encolhem nem trocam de forma com a distância (modo `lod:'fog'` do motor).
- **Crescimento e vento.**

O botão **Explorar** (tecla E) prende o mouse e anda pela cena em primeira pessoa: WASD, Shift para correr, Espaço e C para subir e descer, Esc para sair. As plantas se afastam de quem passa. Há também **Foto**, que salva um PNG, uma lista de **atalhos** (?) e os **créditos**.

**Som.** Vem desligado. Liga sozinho ao entrar no Explorar e desliga ao sair, a não ser que você o tenha desligado antes. O alto-falante do cabeçalho (tecla O) e a seção **Som** do painel ligam e desligam a qualquer hora. O ambiente se monta em camadas que seguem a cena:

- o fundo do bioma: insetos e araras na Amazônia, pássaros na Mata Atlântica, cigarras no Cerrado e na Caatinga, aves aquáticas no Pantanal, gado e quero-queros no campo;
- grilos e sapos à noite;
- vento leve e forte, e o farfalhar das folhas, conforme o vento;
- garoa, chuva ou temporal, com trovões depois dos relâmpagos;
- água corrente nas veredas, várzeas, baías, brejos, banhados e no arrozal;
- passos em folhas, terra ou água no Explorar.

Três músicas lo-fi bem suaves, com ritmos brasileiros (bossa nova, baião e choro), tocam à parte, mesmo com o ambiente desligado. Sons e músicas foram gerados com a ElevenLabs por `scripts/sons.py`, que guarda os originais em `arte/sons-brutos/`, fora do git. `py -3 scripts/sons_converte.py` gera os arquivos de `lab/sons/` (11 MB): Opus para os efeitos, com volume igualado, e MP3 para as músicas. Eles só baixam quando o som liga. O build copia a pasta para `dist/sons/`. Aberta do disco (`file://`), a página toca os sons por elementos `<audio>`, com uma pequena emenda nos loops.

Ao trocar de cena, as plantas entram aos poucos, das maiores para as menores, cada uma depois que o shader dela compila. Um aviso mostra o passo e o progresso. O estado vai no endereço, por exemplo `/brasil.html?vista=paisagem&paisagem=vereda&modo=lowpoly&seca=0.8&hora=17.5&chuva=1`. Acrescente `&gl` para forçar WebGL 2.

Cada paisagem tem um fundo pintado em `lab/fundos/<paisagem>.webp`, gerado com o Codex: só horizonte e céu, com o horizonte a 60% da altura. O laboratório põe a imagem num cilindro que acompanha a câmera e tira a cor da neblina da própria imagem, para o chão 3D emendar no fundo. Os nomes, descrições, solos e o texto do horizonte de cada paisagem estão em `src/brasil/paisagens.js` (exportados em `flora-brasil/brasil` como `paisagens` e `paisagensPorGrupo`). Para gerar um fundo novo, salve o PNG de 1536 × 1024 em `lab/fundos/` e rode `py -3 scripts/fundos.py`; o original vai para `arte/fundos-png/`, fora do git.

`npm run build` gera o site em `dist/`: `index.html` é o laboratório numa página única de 3 MB, com os fundos embutidos, que abre direto do disco, e `sons/` traz os sons. As demos originais do motor WeedsJS (`lab/index.html`, `plants.html`, `moss.html` e outras) servem só ao desenvolvimento e não entram no site.

### Ajustes em tempo real no motor

- **Realista.**
  - `createBiome` e `createWildPlant` aceitam `lod:'fog'`. Com ele, todas as plantas ficam até `distance`, sem rarear, sem alargar e sem o nível `stand`; o anfitrião esconde a borda com neblina.
  - A comunidade ganha `setDensity(x)` e `setDistance(m)`, que replantam os tiles sem shader novo.
  - `setConditions({dryness})` gradua a seca de 0 a 1.
  - O perfil pode ter `dryLeaves`, a fração da folhagem que fica na seca, para semidecíduas.
- **Low poly.**
  - `createLowPolyField` devolve `setGrowth(g)` e `setSeason(s)`, que trocam só a geometria em cache, e aceita `prepare`.
  - Em `flora-brasil/lowpoly/webgpu`, `setLowPolyClimate(material,{dryness,wetness})` amarela e molha a cena.
  - Para isso, cada geometria precisa passar por `prepareLowPolyClimate`. Ela grava quanto a espécie amarela: muito nos capins e nas caducifólias, pouco nas sempre-verdes.

## Pacote GLB

```sh
npm run glb
```

O comando escreve `dist-glb/<grupo>/<espécie>_<sufixo>.glb`, com os sufixos `v1`, `v2`, `v3`, `seca` e `jovem`, e escreve também `dist-glb/catalogo.json`. As alturas estão em metros, com a base em `y = 0`, e a cor vai em `COLOR_0`. No Blender, o importador liga a cor a um nó de atributo; Godot e Unity leem a cor do vértice com um material que a use.

As vitrines deste README saem do Blender 4.5 sem interface:

```sh
blender -b --factory-startup --python scripts/vitrine_blender.py -- --pasta dist-glb --grupo cerrado --saida cerrado.png --normalizar
```

Sem `--grupo`, entram todas as espécies. Sem `--normalizar`, cada planta mantém a escala real.

| Comando | Resultado |
| --- | --- |
| `npm test` | Toda a suíte, incluindo a original do WeedsJS. |
| `npm run test:brasil` | Só a flora brasileira; `BIOMA=caatinga npm run test:brasil` filtra um grupo. |
| `npm run glb` | Gera o pacote GLB em `dist-glb/`. |
| `npm run fotos:brasil` | Captura a página do laboratório com Playwright (`--grupo`, `--modo`, `--vista`, `--gl`). |
| `node scripts/peso-brasil.mjs` | Tabela de triângulos por nível de detalhe e por espécie. |
| `node scripts/tabelas-readme.mjs` | Regera as tabelas abaixo a partir dos dados. |

## Espécies

As alturas são as do perfil, para a planta adulta. A coluna de triângulos dá o menor e o maior dos cinco GLBs.

### Lavouras

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Cana-de-açúcar | *Saccharum spp.* | 3,5 m | `canaDeAcucar` | 936–1248 |
| Soja | *Glycine max* | 0,9 m | `soja` | 522–958 |
| Milho | *Zea mays* | 2,2 m | `milhoSafrinha` | 295–355 |
| Feijão-carioca | *Phaseolus vulgaris* | 0,45 m | `feijao` | 499–772 |
| Amendoim | *Arachis hypogaea* | 0,3 m | `amendoim` | 600–914 |
| Arroz irrigado | *Oryza sativa* | 0,9 m | `arrozIrrigado` | 252–680 |
| Algodão | *Gossypium hirsutum* | 1,3 m | `algodao` | 752–1395 |
| Mandioca | *Manihot esculenta* | 2 m | `mandioca` | 685–2895 |
| Abóbora | *Cucurbita moschata* | 0,5 m | `abobora` | 406–850 |

### Culturas perenes

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Café | *Coffea arabica* | 2,5 m | `cafe` | 2011–3590 |
| Laranjeira | *Citrus sinensis* | 5 m | `laranjeira` | 810–1690 |
| Eucalipto | *Eucalyptus × urograndis* | 22 m | `eucalipto` | 1415–1799 |
| Bananeira | *Musa × paradisiaca* | 4 m | `bananeira` | 663–1409 |
| Ingá | *Inga edulis* | 10 m | `inga` | 410–1198 |
| Jaqueira | *Artocarpus heterophyllus* | 15 m | `jaqueira` | 935–1235 |

### Pasto e Pampa

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Braquiária | *Urochloa brizantha* | 0,8 m | `braquiaria` | 104–256 |
| Capim-colonião | *Megathyrsus maximus* | 1,8 m | `capimColoniao` | 160–534 |
| Cupinzeiro | *Cornitermes cumulans* | 0,95 m | `cupinzeiro` | 190–230 |
| Campo nativo | *Poaceae* | 0,22 m | `campoNativo` | 160–210 |
| Macega-estaladeira | *Saccharum angustifolium* | 1,5 m | `macega` | 96–294 |
| Capim-caninha | *Andropogon lateralis* | 0,9 m | `capimCaninha` | 136–226 |
| Butiá | *Butia odorata* | 4,2 m | `butia` | 2293–3139 |
| Marcela | *Achyrocline satureioides* | 0,65 m | `marcela` | 540–1368 |
| Corticeira-do-banhado | *Erythrina crista-galli* | 6,5 m | `corticeira` | 729–1514 |

### Cerrado

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Ipê-amarelo-do-cerrado | *Handroanthus ochraceus* | 8 m | `ipeAmarelo` | 486–782 |
| Pequizeiro | *Caryocar brasiliense* | 8 m | `pequizeiro` | 682–1170 |
| Barbatimão | *Stryphnodendron adstringens* | 4 m | `barbatimao` | 514–1010 |
| Lobeira | *Solanum lycocarpum* | 3 m | `lobeira` | 693–1420 |
| Canela-de-ema | *Vellozia squamata* | 1,2 m | `canelaDeEma` | 276–876 |
| Buriti | *Mauritia flexuosa* | 18 m | `buriti` | 903–1587 |
| Capim-barba-de-bode | *Aristida riparia* | 0,62 m | `capimBarbaDeBode` | 80–188 |
| Capim-rabo-de-burro | *Andropogon bicornis* | 1,4 m | `capimRaboDeBurro` | 88–428 |
| Sempre-viva-pé-de-ouro | *Comanthera elegans* | 0,38 m | `sempreViva` | 184–820 |

### Caatinga

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Mandacaru | *Cereus jamacaru* | 4,2 m | `mandacaru` | 481–1053 |
| Carnaúba | *Copernicia prunifera* | 9 m | `carnauba` | 1723–2159 |
| Xique-xique | *Pilosocereus gounellei* | 1,4 m | `xiqueXique` | 803–1451 |
| Coroa-de-frade | *Melocactus zehntneri* | 0,36 m | `coroaDeFrade` | 292–330 |
| Macambira | *Bromelia laciniosa* | 0,85 m | `macambira` | 430–952 |
| Jurema-preta | *Mimosa tenuiflora* | 4,6 m | `juremaPreta` | 1020–3035 |
| Umbuzeiro | *Spondias tuberosa* | 5 m | `umbuzeiro` | 950–2555 |
| Juazeiro | *Sarcomphalus joazeiro* | 7 m | `juazeiro` | 775–1055 |

### Mata Atlântica

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Bromélia-tanque | *Aechmea* | 0,7 m | `bromeliaTanque` | 84–254 |
| Samambaiaçu | *Dicksonia sellowiana* | 4 m | `samambaiacu` | 1643–2319 |
| Palmito-juçara | *Euterpe edulis* | 10 m | `palmitoJucara` | 1266–2194 |
| Quaresmeira | *Pleroma granulosum* | 9 m | `quaresmeira` | 550 |
| Embaúba-prateada | *Cecropia hololeuca* | 9 m | `embauba` | 1351–1909 |
| Araucária | *Araucaria angustifolia* | 18 m | `araucaria` | 3151–3463 |
| Begônia | *Begonia* | 0,45 m | `begonia` | 176–688 |
| Helicônia-ereta | *Heliconia velloziana* | 2,4 m | `heliconiaEreta` | 160–600 |
| Erva-mate | *Ilex paraguariensis* | 8 m | `ervaMate` | 490–1090 |
| Imbuia | *Ocotea porosa* | 18 m | `imbuia` | 463–623 |
| Pinheiro-bravo | *Podocarpus lambertii* | 12 m | `pinheiroBravo` | 734 |
| Jequitibá-rosa | *Cariniana legalis* | 35 m | `jequitibaRosa` | 489–769 |
| Cedro-rosa | *Cedrela fissilis* | 25 m | `cedro` | 589–2257 |

### Amazônia

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Vitória-régia | *Victoria amazonica* | 0,15 m | `vitoriaRegia` | 224–440 |
| Açaizeiro | *Euterpe oleracea* | 14 m | `acaizeiro` | 2464–3888 |
| Castanheira-do-pará | *Bertholletia excelsa* | 35 m | `castanheira` | 609–969 |
| Seringueira | *Hevea brasiliensis* | 22 m | `seringueira` | 349–569 |
| Açaí-solteiro | *Euterpe precatoria* | 18 m | `acaiSolteiro` | 899–1149 |
| Cacaueiro | *Theobroma cacao* | 6 m | `cacaueiro` | 338–810 |
| Guaraná | *Paullinia cupana* | 2,5 m | `guarana` | 392–1912 |
| Sumaúma | *Ceiba pentandra* | 40 m | `sumauma` | 696–1024 |
| Helicônia-pendente | *Heliconia rostrata* | 2 m | `heliconia` | 160–592 |

### Pantanal

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Aguapé | *Pontederia crassipes* | 0,45 m | `aguape` | 240–546 |
| Camalote | *Pontederia azurea* | 0,55 m | `camalote` | 1050–1364 |
| Carandá | *Copernicia alba* | 12 m | `caranda` | 1042–1260 |
| Acuri | *Attalea phalerata* | 8 m | `acuri` | 1281–1925 |
| Piúva | *Handroanthus impetiginosus* | 12 m | `piuva` | 672–792 |
| Taboa | *Typha domingensis* | 2,2 m | `taboa` | 132–294 |

### Quintal e horta

| Espécie | Nome científico | Altura | `id` | Triângulos low poly |
| --- | --- | --- | --- | --- |
| Couve-manteiga | *Brassica oleracea var. acephala* | 0,8 m | `couveManteiga` | 429–549 |
| Alface-crespa | *Lactuca sativa* | 0,25 m | `alface` | 126 |
| Cebolinha | *Allium fistulosum* | 0,42 m | `cebolinha` | 416–730 |
| Pimenta-dedo-de-moça | *Capsicum baccatum* | 0,8 m | `pimentaDedoDeMoca` | 400–1090 |
| Mamoeiro | *Carica papaya* | 4 m | `mamoeiro` | 774–1126 |
| Maracujá | *Passiflora edulis* | 1,9 m | `maracuja` | 2666–3022 |
| Chuchu | *Sechium edule* | 1,95 m | `chuchu` | 1680–2752 |
| Comigo-ninguém-pode | *Dieffenbachia seguine* | 0,8 m | `comigoNinguemPode` | 550–1292 |
| Espada-de-são-jorge | *Dracaena trifasciata* | 0,8 m | `espadaDeSaoJorge` | 384–624 |
| Mangueira | *Mangifera indica* | 10 m | `mangueira` | 769–2129 |

### Paisagens

| Paisagem | Espécies |
| --- | --- |
| `canavial` | Cana-de-açúcar |
| `sojal` | Soja |
| `milharalSafrinha` | Milho |
| `rocaFamiliar` | Milho, Feijão-carioca, Abóbora, Mandioca |
| `arrozal` | Arroz irrigado |
| `algodoal` | Algodão |
| `amendoinzal` | Amendoim |
| `cafezal` | Café |
| `cafezalSombreado` | Café, Ingá, Bananeira |
| `laranjal` | Laranjeira |
| `eucaliptal` | Eucalipto |
| `bananal` | Bananeira |
| `pastoBraquiaria` | Braquiária, Cupinzeiro |
| `pastoSujo` | Braquiária, Capim-colonião, Macega-estaladeira, Lobeira, Cupinzeiro |
| `pampa` | Campo nativo, Capim-caninha, Marcela |
| `butiazal` | Butiá, Campo nativo, Marcela |
| `banhado` | Macega-estaladeira, Taboa, Corticeira-do-banhado, Campo nativo, Capim-caninha |
| `cerradoTipico` | Capim-barba-de-bode, Pequizeiro, Ipê-amarelo-do-cerrado, Barbatimão, Lobeira |
| `campoRupestre` | Sempre-viva-pé-de-ouro, Canela-de-ema, Capim-barba-de-bode |
| `vereda` | Campo nativo, Capim-rabo-de-burro, Macega-estaladeira, Buriti |
| `caatingaArbustiva` | Jurema-preta, Xique-xique, Macambira, Coroa-de-frade, Mandacaru |
| `caatingaArborea` | Umbuzeiro, Juazeiro, Jurema-preta, Mandacaru, Macambira |
| `carnaubal` | Carnaúba |
| `subBosqueAtlantico` | Bromélia-tanque, Helicônia-ereta, Begônia, Samambaiaçu |
| `bordaDeMata` | Embaúba-prateada, Quaresmeira, Palmito-juçara, Helicônia-ereta |
| `mataDeAraucaria` | Araucária, Imbuia, Pinheiro-bravo, Erva-mate, Samambaiaçu, Bromélia-tanque |
| `igapo` | Vitória-régia |
| `varzea` | Açaizeiro, Seringueira, Sumaúma, Helicônia-pendente |
| `terraFirme` | Castanheira-do-pará, Açaí-solteiro, Seringueira, Cacaueiro, Sumaúma |
| `cabrucaCacau` | Cacaueiro, Jequitibá-rosa, Jaqueira, Cedro-rosa, Embaúba-prateada, Palmito-juçara |
| `guaranazal` | Guaraná |
| `baiaPantaneira` | Aguapé, Camalote |
| `brejoDeTaboa` | Taboa, Aguapé |
| `carandazal` | Carandá |
| `cordilheira` | Piúva, Acuri, Ipê-amarelo-do-cerrado, Carandá |
| `hortaCaseira` | Alface-crespa, Cebolinha, Couve-manteiga, Pimenta-dedo-de-moça |
| `quintalBrasileiro` | Mangueira, Mamoeiro, Pimenta-dedo-de-moça, Couve-manteiga, Espada-de-são-jorge |
| `latada` | Maracujá, Chuchu |
| `vasos` | Comigo-ninguém-pode, Espada-de-são-jorge |

## Validação agronômica

As espécies e paisagens foram conferidas com *Agroecologia*, de Gliessman, e *Manejo ecológico do solo*, de Primavesi, além de conhecimento botânico geral. O relatório está em [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md). A validação corrigiu nomes científicos (piúva, embaúba-prateada, eucalipto), comportamento na seca (algodão, alface, marcela) e espaçamentos (milho, laranja, guaraná, cupinzeiro). Também refez seis paisagens: a terra firme ficou sem açaí-do-pará, a cabruca sem castanheira, e a vereda passou a usar capim de solo úmido. Cada paisagem ganhou o solo típico, que dá a cor do chão no laboratório. Uma segunda rodada acrescentou as 13 espécies que faltavam (ingá no café sombreado, jequitibá-rosa, cedro-rosa e jaqueira na cabruca, açaí-solteiro na terra firme, acuri na cordilheira, abóbora na roça, erva-mate, imbuia e pinheiro-bravo na mata de araucárias, capim-caninha no Pampa, capim-rabo-de-burro na vereda e a helicônia-ereta da Mata Atlântica) e mudou a composição de doze paisagens.

O perfil aceita `dryLeaves` (0 a 1) para as semidecíduas: é a fração das folhas que fica na seca. Pequizeiro, barbatimão, seringueira e jequitibá-rosa trocam só parte da copa.

O perfil aceita `dryBloom: true` para árvores que florescem sem folhas na seca. Com ele, o ipê-amarelo e a piúva mostram flores só em `winter` e ficam só com folhas nas outras estações.

## Estrutura do projeto

```
flora-brasil/
├── src/              motor de vegetação (WeedsJS) e o que roda nele
│   ├── brasil/       perfis, taxonomia, formas realistas e paisagens brasileiras
│   └── lowpoly/      construtor low poly, campo instanciado e material com clima
├── lab/              laboratório (brasil.html, brasil.js, sons.js), fundos e sons
├── scripts/          build do site, pacote GLB, vitrines, sons e vídeo
├── test/             suíte node:test, incluindo a original do motor
└── docs/             API do motor, validação agronômica, vitrines e mídia
```

## Contribuindo

Cada grupo tem dois arquivos: `src/brasil/<grupo>.js`, com o perfil, a taxonomia e a forma realista, e `src/lowpoly/especies/<grupo>.js`, com a forma low poly. Formas comuns, como tronco, copa, palmeira, roseta e touceira, ficam em `src/brasil/formas.js` e `src/lowpoly/formas.js`. O contrato de cada módulo está em [src/brasil/LEIA-ME.md](src/brasil/LEIA-ME.md). A suíte `test/brasil.test.mjs` cobra perfil, taxonomia, as duas formas, altura dentro do perfil, limite de triângulos e a montagem das paisagens.

## Perguntas frequentes

**O que é o Flora Brasil?**
Uma biblioteca JavaScript que gera plantas brasileiras em 3D para cenas Three.js, com 79 espécies em estilo realista e low poly, 39 paisagens prontas e um pacote de 395 modelos GLB para Blender, Godot e Unity.

**Posso usar em projeto comercial?**
Sim. O código está sob licença MIT. Mantenha o arquivo [LICENSE](LICENSE), que traz o aviso de copyright do Flora Brasil e o do WeedsJS.

**Preciso de WebGPU?**
Não. O modo realista usa o `WebGPURenderer` do Three.js, que passa para WebGL 2 quando o navegador não tem WebGPU. O modo low poly roda com o `WebGLRenderer` comum.

**Os modelos GLB funcionam no Blender, no Godot e no Unity?**
Sim. Cada GLB tem a base em `y = 0`, altura em metros e cor por vértice em `COLOR_0`, sem texturas. Os 395 arquivos estão em [kkyqr.itch.io/flora-brasil](https://kkyqr.itch.io/flora-brasil) e saem de `npm run glb`.

**As espécies são corretas do ponto de vista agronômico?**
As espécies, os espaçamentos, o comportamento na seca e a composição das paisagens foram conferidos com Gliessman e Primavesi. O relatório está em [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md).

**Qual é a relação com o WeedsJS?**
O WeedsJS, de maxliebscher, é o motor de vegetação do modo realista. A flora brasileira, as paisagens, o low poly, o clima, o som e o laboratório são do Flora Brasil. Veja [Autoria e créditos](#autoria-e-créditos).

**Quanto pesa o laboratório?**
A página publicada tem cerca de 3 MB, com os fundos embutidos. Os sons somam 11 MB e só baixam quando o som é ligado.

## Limitações conhecidas

- Ainda faltam espécies opcionais citadas na validação: a eritrina (*Erythrina poeppigiana*) como segunda sombra do café e a gameleira na cabruca.
- No modo realista, as copas de algumas árvores ficam ralas ou achatadas de perto, e os frutos ficam pequenos na vista de espécie. A seringueira low poly tem forma genérica.
- Árvores grandes não usam o nível `stand` do WeedsJS, que desmancha a copa. O laboratório usa `lod:'fog'` em tudo, que é mais caro que o rareamento original. Com 40 m de distância, as paisagens rodam a cerca de 165 fps numa RTX 3060 de notebook. Com 150 m e quantidade alta, abaixe um dos dois se cair.
- No low poly, a seca muda a cor aos poucos, mas a geometria só tem três estados: cheia, fim das chuvas e seca. A queda folha a folha existe só no realista.
- A chuva é visual: molha, escurece e venta, mas não forma poças nem escorre no chão.

## Autoria e créditos

O Flora Brasil é um projeto de Kayque Rotondo: a ideia, as 79 espécies brasileiras e suas formas, as 39 paisagens e a validação agronômica delas, o modo low poly, o pacote GLB, o laboratório com clima, hora do dia e modo Explorar, e os sons.

O motor de vegetação do modo realista é o [WeedsJS](https://github.com/maxliebscher/WeedsJS), de maxliebscher, sob licença MIT. Do WeedsJS vêm:

- a montagem das plantas em geometria instanciada na GPU (folhas, hastes, troncos e frutos);
- o vento, o crescimento, as estações e o contato que dobra as plantas quando alguém passa;
- os campos e comunidades em blocos que acompanham a câmera, com níveis de detalhe;
- o laboratório de plantas que serviu de ponto de partida para o daqui.

A flora europeia do WeedsJS continua no código e funciona como antes. A documentação dela está em [docs/WEEDSJS.md](docs/WEEDSJS.md) e [docs/API.md](docs/API.md). O WeedsJS não tem relação oficial com este projeto.

## Licença

[MIT](LICENSE). Copyright (c) 2026 maxliebscher (WeedsJS) e Copyright (c) 2026 Kayque Rotondo (Flora Brasil). [Three.js](https://github.com/mrdoob/three.js) é dependência de pares.
