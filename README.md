# Flora Brasil

**English** · [Português](README.pt-BR.md) · [Español](README.es.md)

[![License MIT](https://img.shields.io/badge/license-MIT-2f6b3a)](LICENSE)
[![Lab online](https://img.shields.io/badge/lab-open%20in%20browser-8fae44)](https://kayquer.github.io/flora-brasil/)
[![GLB on itch](https://img.shields.io/badge/GLB-395%20models-e0901c)](https://kkyqr.itch.io/flora-brasil)
![Three.js r187](https://img.shields.io/badge/Three.js-r187-1f3a24)
![WebGPU and WebGL 2](https://img.shields.io/badge/WebGPU%20%7C%20WebGL%202-ok-3d5a40)

**Flora Brasil is a library of procedural Brazilian vegetation for Three.js and WebGPU. It has 79 species and 39 landscapes in two styles, realistic and low poly, and a pack of 395 GLB models.** It covers field crops, perennial crops, pasture and Pampa, Cerrado, Caatinga, Atlantic Forest, Amazon, Pantanal and backyard. The in-browser lab shows each landscape with dry season, rain, time of day, ambient sound and a first-person walk.

![Walk through the lab: the sun crosses the Cerrado, the dry season advances, a storm falls, the camera walks through the terra firme forest and the shaded coffee appears in low poly](docs/midia/flora-brasil-demo.gif)

**[Open the lab](https://kayquer.github.io/flora-brasil/)** · **[Download the 395 GLBs](https://kkyqr.itch.io/flora-brasil)** · [MP4 video](docs/midia/flora-brasil-demo.mp4)

## Contents

- [About](#about)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Lab](#lab)
- [GLB pack](#glb-pack)
- [Species](#species)
- [Agronomic validation](#agronomic-validation)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Frequently asked questions](#frequently-asked-questions)
- [Known limitations](#known-limitations)
- [Authorship and credits](#authorship-and-credits)
- [License](#license)

## About

- **Realistic mode.** Each species enters the WeedsJS catalog with its own profile, taxonomy and shape. It gets wind, growth, seasons, levels of detail and body contact, like the original plants.
- **Low poly mode.** A separate builder generates non-indexed geometry from 80 to about 3,900 triangles per plant, with per-face normals and vertex colors. It uses no textures. An instanced field scatters the species with spacing by plant size and wind in the shader, in WebGL or WebGPU.
- **Brazilian seasons.** In WeedsJS, `winter` becomes the **dry season**: the ipês bloom without leaves, the deciduous Caatinga trees lose their crowns and the annual crops disappear. The perennials stay standing.
- **GLB pack.** Each species comes out in five files: three variations at peak, one in the dry season and one young. There is also a `catalogo.json` with the name, scientific name, height and triangles of each file.

![The species in low poly, with normalized height](docs/vitrines/geral.png)

| Arboreal Caatinga | Terra firme forest | Araucaria forest |
| --- | --- | --- |
| ![Umbuzeiro, juazeiro, jurema-preta and mandacaru](docs/vitrines/paisagem-caatinga.png) | ![Castanheiras and sumaúmas over açaizeiros](docs/vitrines/paisagem-terra-firme.png) | ![Araucárias, samambaiaçus and bromélias](docs/vitrines/paisagem-araucaria.png) |

## Installation

The package is not on npm yet. Install it straight from GitHub, with Three.js r187 as a peer dependency:

```sh
npm install three@0.187.0 github:kayquer/flora-brasil
```

To run the lab and the tests from source:

```sh
git clone https://github.com/kayquer/flora-brasil.git
cd flora-brasil
npm ci
npm run dev
```

## Quick start

### Realistic landscape (WebGPU)

```js
import { createBiome, createWildPlant } from 'flora-brasil'

// Any landscape from the table below: cerradoTipico, caatingaArborea, terraFirme...
const cerrado = createBiome({ biome: 'cerradoTipico', extent: 30, seed: 9 })
scene.add(cerrado.group)

// A single plant
const ipe = createWildPlant({ species: 'ipeAmarelo', seed: 3 })
scene.add(ipe.group)

function draw(seconds) {
  cerrado.update(camera, seconds, 0.5) // time and wind strength
  renderer.render(scene, camera)
}
```

Use `WebGPURenderer` from `three/webgpu`, as in WeedsJS. Season, growth, position masks and terrain follow the [original API](docs/API.md).

### Low poly (WebGL or WebGPU)

```js
import { createLowPolyField, createLowPolyGeometry, updateLowPolyMaterial } from 'flora-brasil/lowpoly'

// A field with the species mix of a landscape
const caatinga = createLowPolyField({ biome: 'caatingaArborea', extent: 25, seed: 4, season: 'winter' })
scene.add(caatinga.group)

// Or a single species, or a weighted mix
const cafezal = createLowPolyField({ mix: { cafe: 3, bananeira: 1 }, extent: 12 })

// A standalone geometry: variant 0–2, growth 0–1, season peak|spring|summer|autumn|winter
const geo = createLowPolyGeometry('mandacaru', { variant: 1, growth: 0.6 })

function draw(seconds) {
  caatinga.update(seconds, 0.4) // updates the material wind
  renderer.render(scene, camera)
}
```

`createLowPolyField` accepts `heightAt(x, z)` for terrain, `densityAt(x, z)` for masks, `density`, `growth`, `season` and `maxInstances`. It returns `{ group, meshes, material, count, update, dispose }`. With `WebGPURenderer`, use `createLowPolyNodeMaterial` and `updateLowPolyNodeMaterial` from `flora-brasil/lowpoly/webgpu` and pass the material in `material`.

### Data

```js
import { brasilProfiles, brasilBiomas, brasilCommunities, brasilTaxa } from 'flora-brasil/brasil'

brasilBiomas.caatinga        // ['mandacaru', 'xiqueXique', ...]
brasilProfiles.ipeAmarelo    // height, spacing, colors, whether it is woody, annual...
brasilTaxa.ipeAmarelo        // { scientificName: 'Handroanthus ochraceus', ... }
```

## Lab

The published version opens at [kayquer.github.io/flora-brasil](https://kayquer.github.io/flora-brasil/). To run it from source:

```sh
npm ci
npm run dev
```

Vite opens `/brasil.html`. The page has three views:

- **Landscapes.** A whole landscape, with links to its species. The selector separates the **natural biomes** (Amazon, Atlantic Forest, Cerrado, Caatinga, Pantanal, Pampa) from the **cultivated landscapes** (field crops, orchards, agroforests, pastures, backyard).
- **Species.** Three specimens of one plant, on the ground and in the background of a landscape where it really occurs. The links lead to the species' other landscapes. So species and landscape never mix in a combination that does not exist.
- **Collection.** All species of a group side by side, at real scale.

Realistic and low poly sit at the top. The **Environment** panel changes everything in real time, without rebuilding the scene:

- **Time.** The sun rises at 6:00 and sets at 18:00, with orange light and background at sunset. At night the light becomes moonlight, with stars.
- **Rain.** Dry, drizzle, rain or storm. Procedural clouds cover the painted sky (broken in drizzle, closed and dark in a storm) and move with the wind. The rain wets the plants and the ground, brings the fog closer and raises the wind. Storms bring lightning.
- **Dry season.** Goes from the rainy season to the full dry season. Leaves fall one by one, the grass turns to straw and the crops ripen standing. The ipês bloom at the end of the dry season, and the annuals only disappear in the full dry season, when they have already been harvested.
- **Amount and distance.** The landscape is planted around the camera up to the chosen distance. Beyond that, everything fades into the fog, in the color of the painted horizon. Plants do not thin out, shrink or change shape with distance (the engine's `lod:'fog'` mode).
- **Growth and wind.**

The **Explore** button (E key) locks the mouse and walks through the scene in first person: WASD, Shift to run, Space and C to go up and down, Esc to exit. Plants move aside for whoever passes. There is also **Photo**, which saves a PNG, a list of **shortcuts** (?) and the **credits**.

**Sound.** It starts off. It turns on by itself when you enter Explore and turns off when you leave, unless you turned it off before. The speaker in the header (O key) and the **Sound** section of the panel turn it on and off at any time. The ambience is built in layers that follow the scene:

- the biome background: insects and macaws in the Amazon, birds in the Atlantic Forest, cicadas in the Cerrado and the Caatinga, waterbirds in the Pantanal, cattle and southern lapwings in the countryside;
- crickets and frogs at night;
- light and strong wind, and rustling leaves, depending on the wind;
- drizzle, rain or storm, with thunder after the lightning;
- running water in the veredas, várzeas, baías, brejos, banhados and the rice paddy;
- footsteps on leaves, soil or water in Explore.

Three very soft lo-fi tracks with Brazilian rhythms (bossa nova, baião and choro) play separately, even with the ambience off. Sounds and music were generated with ElevenLabs by `scripts/sons.py`, which keeps the originals in `arte/sons-brutos/`, outside git. `py -3 scripts/sons_converte.py` generates the files in `lab/sons/` (11 MB): Opus for the effects, with matched volume, and MP3 for the music. They only download when sound is turned on. The build copies the folder to `dist/sons/`. Opened from disk (`file://`), the page plays the sounds through `<audio>` elements, with a small seam in the loops.

When you change scenes, the plants come in gradually, from largest to smallest, each one after its shader compiles. A notice shows the step and the progress. The state goes in the URL, for example `/brasil.html?vista=paisagem&paisagem=vereda&modo=lowpoly&seca=0.8&hora=17.5&chuva=1`. Add `&gl` to force WebGL 2.

Each landscape has a painted background in `lab/fundos/<paisagem>.webp`, generated with Codex: only horizon and sky, with the horizon at 60% of the height. The lab puts the image on a cylinder that follows the camera and takes the fog color from the image itself, so the 3D ground blends into the background. The names, descriptions, soils and horizon text of each landscape are in `src/brasil/paisagens.js` (exported in `flora-brasil/brasil` as `paisagens` and `paisagensPorGrupo`). To generate a new background, save the 1536 × 1024 PNG in `lab/fundos/` and run `py -3 scripts/fundos.py`; the original goes to `arte/fundos-png/`, outside git.

`npm run build` generates the site in `dist/`: `index.html` is the lab as a single 3 MB page, with the backgrounds embedded, that opens straight from disk, and `sons/` holds the sounds. The original WeedsJS engine demos (`lab/index.html`, `plants.html`, `moss.html` and others) are for development only and are not part of the site.

### Real-time engine adjustments

- **Realistic.**
  - `createBiome` and `createWildPlant` accept `lod:'fog'`. With it, all plants stay up to `distance`, without thinning, without widening and without the `stand` level; the host hides the edge with fog.
  - The community gets `setDensity(x)` and `setDistance(m)`, which replant the tiles without a new shader.
  - `setConditions({dryness})` grades the dry season from 0 to 1.
  - The profile can have `dryLeaves`, the fraction of foliage that stays in the dry season, for semi-deciduous species.
- **Low poly.**
  - `createLowPolyField` returns `setGrowth(g)` and `setSeason(s)`, which swap only the cached geometry, and accepts `prepare`.
  - In `flora-brasil/lowpoly/webgpu`, `setLowPolyClimate(material,{dryness,wetness})` yellows and wets the scene.
  - For this, each geometry must go through `prepareLowPolyClimate`. It records how much the species yellows: a lot for grasses and deciduous trees, little for evergreens.

## GLB pack

```sh
npm run glb
```

The command writes `dist-glb/<grupo>/<espécie>_<sufixo>.glb`, with the suffixes `v1`, `v2`, `v3`, `seca` and `jovem`, and also writes `dist-glb/catalogo.json`. Heights are in meters, with the base at `y = 0`, and the color goes in `COLOR_0`. In Blender, the importer connects the color to an attribute node; Godot and Unity read the vertex color with a material that uses it.

The showcase images in this README come from Blender 4.5 without a UI:

```sh
blender -b --factory-startup --python scripts/vitrine_blender.py -- --pasta dist-glb --grupo cerrado --saida cerrado.png --normalizar
```

Without `--grupo`, all species are included. Without `--normalizar`, each plant keeps its real scale.

| Command | Result |
| --- | --- |
| `npm test` | The whole suite, including the original WeedsJS one. |
| `npm run test:brasil` | Only the Brazilian flora; `BIOMA=caatinga npm run test:brasil` filters one group. |
| `npm run glb` | Generates the GLB pack in `dist-glb/`. |
| `npm run fotos:brasil` | Captures the lab page with Playwright (`--grupo`, `--modo`, `--vista`, `--gl`). |
| `node scripts/peso-brasil.mjs` | Table of triangles per level of detail and per species. |
| `node scripts/tabelas-readme.mjs` | Regenerates the tables below from the data. |

## Species

Heights are the profile heights, for the adult plant. The triangles column gives the smallest and largest of the five GLBs.

### Field crops

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Cana-de-açúcar | *Saccharum spp.* | 3.5 m | `canaDeAcucar` | 936–1248 |
| Soja | *Glycine max* | 0.9 m | `soja` | 522–958 |
| Milho | *Zea mays* | 2.2 m | `milhoSafrinha` | 295–355 |
| Feijão-carioca | *Phaseolus vulgaris* | 0.45 m | `feijao` | 499–772 |
| Amendoim | *Arachis hypogaea* | 0.3 m | `amendoim` | 600–914 |
| Arroz irrigado | *Oryza sativa* | 0.9 m | `arrozIrrigado` | 252–680 |
| Algodão | *Gossypium hirsutum* | 1.3 m | `algodao` | 752–1395 |
| Mandioca | *Manihot esculenta* | 2 m | `mandioca` | 685–2895 |
| Abóbora | *Cucurbita moschata* | 0.5 m | `abobora` | 406–850 |

### Perennial crops

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Café | *Coffea arabica* | 2.5 m | `cafe` | 2011–3590 |
| Laranjeira | *Citrus sinensis* | 5 m | `laranjeira` | 810–1690 |
| Eucalipto | *Eucalyptus × urograndis* | 22 m | `eucalipto` | 1415–1799 |
| Bananeira | *Musa × paradisiaca* | 4 m | `bananeira` | 663–1409 |
| Ingá | *Inga edulis* | 10 m | `inga` | 410–1198 |
| Jaqueira | *Artocarpus heterophyllus* | 15 m | `jaqueira` | 935–1235 |

### Pasture and Pampa

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Braquiária | *Urochloa brizantha* | 0.8 m | `braquiaria` | 104–256 |
| Capim-colonião | *Megathyrsus maximus* | 1.8 m | `capimColoniao` | 160–534 |
| Cupinzeiro | *Cornitermes cumulans* | 0.95 m | `cupinzeiro` | 190–230 |
| Campo nativo | *Poaceae* | 0.22 m | `campoNativo` | 160–210 |
| Macega-estaladeira | *Saccharum angustifolium* | 1.5 m | `macega` | 96–294 |
| Capim-caninha | *Andropogon lateralis* | 0.9 m | `capimCaninha` | 136–226 |
| Butiá | *Butia odorata* | 4.2 m | `butia` | 2293–3139 |
| Marcela | *Achyrocline satureioides* | 0.65 m | `marcela` | 540–1368 |
| Corticeira-do-banhado | *Erythrina crista-galli* | 6.5 m | `corticeira` | 729–1514 |

### Cerrado

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Ipê-amarelo-do-cerrado | *Handroanthus ochraceus* | 8 m | `ipeAmarelo` | 486–782 |
| Pequizeiro | *Caryocar brasiliense* | 8 m | `pequizeiro` | 682–1170 |
| Barbatimão | *Stryphnodendron adstringens* | 4 m | `barbatimao` | 514–1010 |
| Lobeira | *Solanum lycocarpum* | 3 m | `lobeira` | 693–1420 |
| Canela-de-ema | *Vellozia squamata* | 1.2 m | `canelaDeEma` | 276–876 |
| Buriti | *Mauritia flexuosa* | 18 m | `buriti` | 903–1587 |
| Capim-barba-de-bode | *Aristida riparia* | 0.62 m | `capimBarbaDeBode` | 80–188 |
| Capim-rabo-de-burro | *Andropogon bicornis* | 1.4 m | `capimRaboDeBurro` | 88–428 |
| Sempre-viva-pé-de-ouro | *Comanthera elegans* | 0.38 m | `sempreViva` | 184–820 |

### Caatinga

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Mandacaru | *Cereus jamacaru* | 4.2 m | `mandacaru` | 481–1053 |
| Carnaúba | *Copernicia prunifera* | 9 m | `carnauba` | 1723–2159 |
| Xique-xique | *Pilosocereus gounellei* | 1.4 m | `xiqueXique` | 803–1451 |
| Coroa-de-frade | *Melocactus zehntneri* | 0.36 m | `coroaDeFrade` | 292–330 |
| Macambira | *Bromelia laciniosa* | 0.85 m | `macambira` | 430–952 |
| Jurema-preta | *Mimosa tenuiflora* | 4.6 m | `juremaPreta` | 1020–3035 |
| Umbuzeiro | *Spondias tuberosa* | 5 m | `umbuzeiro` | 950–2555 |
| Juazeiro | *Sarcomphalus joazeiro* | 7 m | `juazeiro` | 775–1055 |

### Atlantic Forest

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Bromélia-tanque | *Aechmea* | 0.7 m | `bromeliaTanque` | 84–254 |
| Samambaiaçu | *Dicksonia sellowiana* | 4 m | `samambaiacu` | 1643–2319 |
| Palmito-juçara | *Euterpe edulis* | 10 m | `palmitoJucara` | 1266–2194 |
| Quaresmeira | *Pleroma granulosum* | 9 m | `quaresmeira` | 550 |
| Embaúba-prateada | *Cecropia hololeuca* | 9 m | `embauba` | 1351–1909 |
| Araucária | *Araucaria angustifolia* | 18 m | `araucaria` | 3151–3463 |
| Begônia | *Begonia* | 0.45 m | `begonia` | 176–688 |
| Helicônia-ereta | *Heliconia velloziana* | 2.4 m | `heliconiaEreta` | 160–600 |
| Erva-mate | *Ilex paraguariensis* | 8 m | `ervaMate` | 490–1090 |
| Imbuia | *Ocotea porosa* | 18 m | `imbuia` | 463–623 |
| Pinheiro-bravo | *Podocarpus lambertii* | 12 m | `pinheiroBravo` | 734 |
| Jequitibá-rosa | *Cariniana legalis* | 35 m | `jequitibaRosa` | 489–769 |
| Cedro-rosa | *Cedrela fissilis* | 25 m | `cedro` | 589–2257 |

### Amazon

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Vitória-régia | *Victoria amazonica* | 0.15 m | `vitoriaRegia` | 224–440 |
| Açaizeiro | *Euterpe oleracea* | 14 m | `acaizeiro` | 2464–3888 |
| Castanheira-do-pará | *Bertholletia excelsa* | 35 m | `castanheira` | 609–969 |
| Seringueira | *Hevea brasiliensis* | 22 m | `seringueira` | 349–569 |
| Açaí-solteiro | *Euterpe precatoria* | 18 m | `acaiSolteiro` | 899–1149 |
| Cacaueiro | *Theobroma cacao* | 6 m | `cacaueiro` | 338–810 |
| Guaraná | *Paullinia cupana* | 2.5 m | `guarana` | 392–1912 |
| Sumaúma | *Ceiba pentandra* | 40 m | `sumauma` | 696–1024 |
| Helicônia-pendente | *Heliconia rostrata* | 2 m | `heliconia` | 160–592 |

### Pantanal

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Aguapé | *Pontederia crassipes* | 0.45 m | `aguape` | 240–546 |
| Camalote | *Pontederia azurea* | 0.55 m | `camalote` | 1050–1364 |
| Carandá | *Copernicia alba* | 12 m | `caranda` | 1042–1260 |
| Acuri | *Attalea phalerata* | 8 m | `acuri` | 1281–1925 |
| Piúva | *Handroanthus impetiginosus* | 12 m | `piuva` | 672–792 |
| Taboa | *Typha domingensis* | 2.2 m | `taboa` | 132–294 |

### Backyard and vegetable garden

| Species | Scientific name | Height | `id` | Low poly triangles |
| --- | --- | --- | --- | --- |
| Couve-manteiga | *Brassica oleracea var. acephala* | 0.8 m | `couveManteiga` | 429–549 |
| Alface-crespa | *Lactuca sativa* | 0.25 m | `alface` | 126 |
| Cebolinha | *Allium fistulosum* | 0.42 m | `cebolinha` | 416–730 |
| Pimenta-dedo-de-moça | *Capsicum baccatum* | 0.8 m | `pimentaDedoDeMoca` | 400–1090 |
| Mamoeiro | *Carica papaya* | 4 m | `mamoeiro` | 774–1126 |
| Maracujá | *Passiflora edulis* | 1.9 m | `maracuja` | 2666–3022 |
| Chuchu | *Sechium edule* | 1.95 m | `chuchu` | 1680–2752 |
| Comigo-ninguém-pode | *Dieffenbachia seguine* | 0.8 m | `comigoNinguemPode` | 550–1292 |
| Espada-de-são-jorge | *Dracaena trifasciata* | 0.8 m | `espadaDeSaoJorge` | 384–624 |
| Mangueira | *Mangifera indica* | 10 m | `mangueira` | 769–2129 |

### Landscapes

| Landscape | Species |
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

## Agronomic validation

The species and landscapes were checked against Gliessman's *Agroecologia* (Agroecology) and Primavesi's *Manejo ecológico do solo* (Ecological soil management), plus general botanical knowledge. The report is in [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md). The validation fixed scientific names (piúva, embaúba-prateada, eucalipto), dry-season behavior (algodão, alface, marcela) and spacings (milho, laranja, guaraná, cupinzeiro). It also redid six landscapes: the terra firme forest lost the açaí-do-pará, the cabruca lost the castanheira, and the vereda switched to a wet-soil grass. Each landscape got its typical soil, which sets the ground color in the lab. A second round added the 13 missing species (ingá in the shaded coffee, jequitibá-rosa, cedro-rosa and jaqueira in the cabruca, açaí-solteiro in the terra firme forest, acuri in the cordilheira, abóbora in the roça, erva-mate, imbuia and pinheiro-bravo in the araucaria forest, capim-caninha in the Pampa, capim-rabo-de-burro in the vereda and the Atlantic Forest helicônia-ereta) and changed the composition of twelve landscapes.

The profile accepts `dryLeaves` (0 to 1) for semi-deciduous species: it is the fraction of leaves that stays in the dry season. Pequizeiro, barbatimão, seringueira and jequitibá-rosa shed only part of the crown.

The profile accepts `dryBloom: true` for trees that bloom leafless in the dry season. With it, the ipê-amarelo and the piúva show flowers only in `winter` and have only leaves in the other seasons.

## Project structure

```
flora-brasil/
├── src/              vegetation engine (WeedsJS) and what runs on it
│   ├── brasil/       Brazilian profiles, taxonomy, realistic shapes and landscapes
│   └── lowpoly/      low poly builder, instanced field and climate material
├── lab/              lab (brasil.html, brasil.js, sons.js), backgrounds and sounds
├── scripts/          site build, GLB pack, showcases, sounds and video
├── test/             node:test suite, including the original engine one
└── docs/             engine API, agronomic validation, showcases and media
```

## Contributing

Each group has two files: `src/brasil/<grupo>.js`, with the profile, taxonomy and realistic shape, and `src/lowpoly/especies/<grupo>.js`, with the low poly shape. Shared shapes, such as trunk, crown, palm, rosette and clump, live in `src/brasil/formas.js` and `src/lowpoly/formas.js`. The contract of each module is in [src/brasil/LEIA-ME.md](src/brasil/LEIA-ME.md). The `test/brasil.test.mjs` suite checks profile, taxonomy, both shapes, height within the profile, triangle limit and landscape assembly.

## Frequently asked questions

**What is Flora Brasil?**
A JavaScript library that generates 3D Brazilian plants for Three.js scenes, with 79 species in realistic and low poly style, 39 ready-made landscapes and a pack of 395 GLB models for Blender, Godot and Unity.

**Can I use it in a commercial project?**
Yes. The code is under the MIT license. Keep the [LICENSE](LICENSE) file, which carries the copyright notice of Flora Brasil and that of WeedsJS.

**Do I need WebGPU?**
No. The realistic mode uses the Three.js `WebGPURenderer`, which falls back to WebGL 2 when the browser has no WebGPU. The low poly mode runs with the regular `WebGLRenderer`.

**Do the GLB models work in Blender, Godot and Unity?**
Yes. Each GLB has its base at `y = 0`, height in meters and vertex color in `COLOR_0`, with no textures. The 395 files are at [kkyqr.itch.io/flora-brasil](https://kkyqr.itch.io/flora-brasil) and come from `npm run glb`.

**Are the species agronomically correct?**
The species, spacings, dry-season behavior and landscape composition were checked against Gliessman and Primavesi. The report is in [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md).

**What is the relationship with WeedsJS?**
WeedsJS, by maxliebscher, is the vegetation engine of the realistic mode. The Brazilian flora, the landscapes, the low poly mode, the climate, the sound and the lab belong to Flora Brasil. See [Authorship and credits](#authorship-and-credits).

**How large is the lab?**
The published page is about 3 MB, with the backgrounds embedded. The sounds add up to 11 MB and only download when sound is turned on.

## Known limitations

- Optional species mentioned in the validation are still missing: the eritrina (*Erythrina poeppigiana*) as a second shade tree for coffee and the gameleira in the cabruca.
- In realistic mode, the crowns of some trees look sparse or flat up close, and fruits look small in the species view. The low poly seringueira has a generic shape.
- Large trees do not use the WeedsJS `stand` level, which breaks up the crown. The lab uses `lod:'fog'` for everything, which costs more than the original thinning. At 40 m distance, the landscapes run at about 165 fps on a laptop RTX 3060. At 150 m and high amount, lower one of the two if the frame rate drops.
- In low poly, the dry season changes color gradually, but the geometry has only three states: full, end of the rainy season and dry season. Leaf-by-leaf fall exists only in realistic mode.
- The rain is visual: it wets, darkens and adds wind, but it does not form puddles or run along the ground.

## Authorship and credits

Flora Brasil is a project by Kayque Rotondo: the idea, the 79 Brazilian species and their shapes, the 39 landscapes and their agronomic validation, the low poly mode, the GLB pack, the lab with climate, time of day and Explore mode, and the sounds.

The vegetation engine of the realistic mode is [WeedsJS](https://github.com/maxliebscher/WeedsJS), by maxliebscher, under the MIT license. From WeedsJS come:

- the assembly of plants into GPU-instanced geometry (leaves, stems, trunks and fruits);
- wind, growth, seasons and the contact that bends plants when someone passes;
- the tiled fields and communities that follow the camera, with levels of detail;
- the plant lab that served as the starting point for this one.

The WeedsJS European flora remains in the code and works as before. Its documentation is in [docs/WEEDSJS.md](docs/WEEDSJS.md) and [docs/API.md](docs/API.md). WeedsJS has no official relationship with this project.

## License

[MIT](LICENSE). Copyright (c) 2026 maxliebscher (WeedsJS) and Copyright (c) 2026 Kayque Rotondo (Flora Brasil). [Three.js](https://github.com/mrdoob/three.js) is a peer dependency.
