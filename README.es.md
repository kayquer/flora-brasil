# Flora Brasil

[English](README.md) · [Português](README.pt-BR.md) · **Español**

[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-2f6b3a)](LICENSE)
[![Laboratorio en línea](https://img.shields.io/badge/laboratorio-abrir%20en%20el%20navegador-8fae44)](https://kayquer.github.io/flora-brasil/)
[![GLB en itch](https://img.shields.io/badge/GLB-395%20modelos-e0901c)](https://kkyqr.itch.io/flora-brasil)
![Three.js r187](https://img.shields.io/badge/Three.js-r187-1f3a24)
![WebGPU y WebGL 2](https://img.shields.io/badge/WebGPU%20%7C%20WebGL%202-ok-3d5a40)

**Flora Brasil es una biblioteca de vegetación procedural brasileña para Three.js y WebGPU. Tiene 79 especies y 39 paisajes en dos estilos, realista y low poly, y un paquete con 395 modelos GLB.** Cubre cultivos anuales, cultivos perennes, pastizal y Pampa, Cerrado, Caatinga, Mata Atlántica, Amazonia, Pantanal y patio. El laboratorio en el navegador muestra cada paisaje con estación seca, lluvia, hora del día, sonido ambiente y paseo en primera persona.

![Paseo por el laboratorio: el sol cruza el Cerrado, avanza la estación seca, cae una tormenta, la cámara recorre la terra firme y el café bajo sombra aparece en low poly](docs/midia/flora-brasil-demo.gif)

**[Abrir el laboratorio](https://kayquer.github.io/flora-brasil/)** · **[Descargar los 395 GLB](https://kkyqr.itch.io/flora-brasil)** · [Video en MP4](docs/midia/flora-brasil-demo.mp4)

## Contenido

- [Acerca de](#acerca-de)
- [Instalación](#instalación)
- [Uso rápido](#uso-rápido)
- [Laboratorio](#laboratorio)
- [Paquete GLB](#paquete-glb)
- [Especies](#especies)
- [Validación agronómica](#validación-agronómica)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Cómo contribuir](#cómo-contribuir)
- [Preguntas frecuentes](#preguntas-frecuentes)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Autoría y créditos](#autoría-y-créditos)
- [Licencia](#licencia)

## Acerca de

- **Modo realista.** Cada especie entra en el catálogo de WeedsJS con perfil, taxonomía y forma propios. Recibe viento, crecimiento, estaciones, niveles de detalle y contacto con cuerpos, como las plantas originales.
- **Modo low poly.** Un constructor aparte genera geometría no indexada de 80 a unos 3.900 triángulos por planta, con normales por cara y color por vértice. No usa texturas. Un campo instanciado distribuye las especies con espaciado según el porte y viento en el shader, en WebGL o WebGPU.
- **Estaciones brasileñas.** En WeedsJS, `winter` pasa a ser la **estación seca**: los ipês florecen sin hojas, las caducifolias de la Caatinga pierden la copa y los cultivos anuales desaparecen. Las perennes siguen en pie.
- **Paquete GLB.** Cada especie sale en cinco archivos: tres variaciones en su apogeo, uno en la estación seca y uno joven. También hay un `catalogo.json` con nombre, nombre científico, altura y triángulos de cada archivo.

![Las especies en low poly, con altura normalizada](docs/vitrines/geral.png)

| Caatinga arbórea | Terra firme | Bosque de araucaria |
| --- | --- | --- |
| ![Umbuzeiro, juazeiro, jurema-preta y mandacaru](docs/vitrines/paisagem-caatinga.png) | ![Castanheiras y sumaúmas sobre açaizeiros](docs/vitrines/paisagem-terra-firme.png) | ![Araucárias, samambaiaçus y bromélias](docs/vitrines/paisagem-araucaria.png) |

## Instalación

El paquete todavía no está en npm. Instálelo directamente desde GitHub, con Three.js r187 como dependencia par (peer dependency):

```sh
npm install three@0.187.0 github:kayquer/flora-brasil
```

Para ejecutar el laboratorio y las pruebas desde el código:

```sh
git clone https://github.com/kayquer/flora-brasil.git
cd flora-brasil
npm ci
npm run dev
```

## Uso rápido

### Paisaje realista (WebGPU)

```js
import { createBiome, createWildPlant } from 'flora-brasil'

// Cualquier paisaje de la tabla de abajo: cerradoTipico, caatingaArborea, terraFirme...
const cerrado = createBiome({ biome: 'cerradoTipico', extent: 30, seed: 9 })
scene.add(cerrado.group)

// Una planta sola
const ipe = createWildPlant({ species: 'ipeAmarelo', seed: 3 })
scene.add(ipe.group)

function draw(seconds) {
  cerrado.update(camera, seconds, 0.5) // tiempo y fuerza del viento
  renderer.render(scene, camera)
}
```

Use `WebGPURenderer` de `three/webgpu`, como en WeedsJS. Estación, crecimiento, máscaras de posición y terreno siguen la [API original](docs/API.md).

### Low poly (WebGL o WebGPU)

```js
import { createLowPolyField, createLowPolyGeometry, updateLowPolyMaterial } from 'flora-brasil/lowpoly'

// Un campo con la mezcla de especies de un paisaje
const caatinga = createLowPolyField({ biome: 'caatingaArborea', extent: 25, seed: 4, season: 'winter' })
scene.add(caatinga.group)

// O una sola especie, o una mezcla con pesos
const cafezal = createLowPolyField({ mix: { cafe: 3, bananeira: 1 }, extent: 12 })

// Una geometría suelta: variant 0–2, growth 0–1, season peak|spring|summer|autumn|winter
const geo = createLowPolyGeometry('mandacaru', { variant: 1, growth: 0.6 })

function draw(seconds) {
  caatinga.update(seconds, 0.4) // actualiza el viento del material
  renderer.render(scene, camera)
}
```

`createLowPolyField` acepta `heightAt(x, z)` para el terreno, `densityAt(x, z)` para máscaras, `density`, `growth`, `season` y `maxInstances`. Devuelve `{ group, meshes, material, count, update, dispose }`. Con `WebGPURenderer`, use `createLowPolyNodeMaterial` y `updateLowPolyNodeMaterial` de `flora-brasil/lowpoly/webgpu` y pase el material en `material`.

### Datos

```js
import { brasilProfiles, brasilBiomas, brasilCommunities, brasilTaxa } from 'flora-brasil/brasil'

brasilBiomas.caatinga        // ['mandacaru', 'xiqueXique', ...]
brasilProfiles.ipeAmarelo    // altura, espaciado, colores, si es leñosa, anual...
brasilTaxa.ipeAmarelo        // { scientificName: 'Handroanthus ochraceus', ... }
```

## Laboratorio

La versión publicada se abre en [kayquer.github.io/flora-brasil](https://kayquer.github.io/flora-brasil/). Para ejecutarla desde el código:

```sh
npm ci
npm run dev
```

Vite abre `/brasil.html`. La página tiene tres vistas:

- **Paisajes.** Un paisaje completo, con enlaces a sus especies. El selector separa los **biomas naturales** (Amazonia, Mata Atlántica, Cerrado, Caatinga, Pantanal, Pampa) de los **paisajes cultivados** (cultivos anuales, huertos frutales, sistemas agroforestales, pastizales, patio).
- **Especies.** Tres ejemplares de una planta, en el suelo y al fondo de un paisaje donde realmente crece. Los enlaces llevan a los otros paisajes de la especie. Por eso especie y paisaje nunca se mezclan en una combinación que no existe.
- **Colección.** Todas las especies de un grupo lado a lado, a escala real.

Realista y low poly están arriba. El panel **Ambiente** cambia todo en tiempo real, sin reconstruir la escena:

- **Hora.** El sol sale a las 6 h y se pone a las 18 h, con luz y fondo anaranjados al atardecer. De noche la luz pasa a ser la de la luna, con estrellas.
- **Lluvia.** Seco, llovizna, lluvia o tormenta. Nubes procedurales cubren el cielo pintado (abiertas en la llovizna, cerradas y oscuras en la tormenta) y se mueven con el viento. La lluvia moja las plantas y el suelo, acerca la niebla y aumenta el viento. En la tormenta caen relámpagos.
- **Estación seca.** Va de la temporada de lluvias a la estación seca plena. Las hojas caen una a una, el pasto se vuelve paja y los cultivos maduran en pie. Los ipês florecen al final de la estación seca, y las anuales solo desaparecen en la estación seca plena, cuando ya se cosecharon.
- **Cantidad y distancia.** El paisaje se planta alrededor de la cámara hasta la distancia elegida. A partir de ahí todo se pierde en la niebla, del color del horizonte pintado. Las plantas no se vuelven más escasas, no se encogen ni cambian de forma con la distancia (modo `lod:'fog'` del motor).
- **Crecimiento y viento.**

El botón **Explorar** (tecla E) captura el mouse y recorre la escena en primera persona: WASD, Shift para correr, Espacio y C para subir y bajar, Esc para salir. Las plantas se apartan al paso. También hay **Foto**, que guarda un PNG, una lista de **atajos** (?) y los **créditos**.

**Sonido.** Viene desactivado. Se activa solo al entrar en Explorar y se desactiva al salir, salvo que usted lo haya desactivado antes. El altavoz del encabezado (tecla O) y la sección **Sonido** del panel lo activan y desactivan en cualquier momento. El ambiente se arma en capas que siguen la escena:

- el fondo del bioma: insectos y guacamayos en la Amazonia, pájaros en la Mata Atlántica, cigarras en el Cerrado y en la Caatinga, aves acuáticas en el Pantanal, ganado y teros en el campo;
- grillos y sapos de noche;
- viento suave y fuerte, y el susurro de las hojas, según el viento;
- llovizna, lluvia o tormenta, con truenos después de los relámpagos;
- agua corriente en las veredas, várzeas, bahías, ciénagas, bañados y en el arrozal;
- pasos sobre hojas, tierra o agua en Explorar.

Tres pistas lo-fi muy suaves, con ritmos brasileños (bossa nova, baião y choro), suenan por separado, incluso con el ambiente desactivado. Los sonidos y las pistas se generaron con ElevenLabs mediante `scripts/sons.py`, que guarda los originales en `arte/sons-brutos/`, fuera de git. `py -3 scripts/sons_converte.py` genera los archivos de `lab/sons/` (11 MB): Opus para los efectos, con volumen igualado, y MP3 para las pistas. Solo se descargan cuando se activa el sonido. El build copia la carpeta a `dist/sons/`. Abierta desde el disco (`file://`), la página reproduce los sonidos con elementos `<audio>`, con un pequeño empalme en los bucles.

Al cambiar de escena, las plantas entran de a poco, de las más grandes a las más pequeñas, cada una después de que compila su shader. Un aviso muestra el paso y el progreso. El estado va en la dirección, por ejemplo `/brasil.html?vista=paisagem&paisagem=vereda&modo=lowpoly&seca=0.8&hora=17.5&chuva=1`. Agregue `&gl` para forzar WebGL 2.

Cada paisaje tiene un fondo pintado en `lab/fundos/<paisagem>.webp`, generado con Codex: solo horizonte y cielo, con el horizonte al 60% de la altura. El laboratorio pone la imagen en un cilindro que sigue a la cámara y toma el color de la niebla de la propia imagen, para que el suelo 3D empalme con el fondo. Los nombres, descripciones, suelos y el texto del horizonte de cada paisaje están en `src/brasil/paisagens.js` (exportados en `flora-brasil/brasil` como `paisagens` y `paisagensPorGrupo`). Para generar un fondo nuevo, guarde el PNG de 1536 × 1024 en `lab/fundos/` y ejecute `py -3 scripts/fundos.py`; el original va a `arte/fundos-png/`, fuera de git.

`npm run build` genera el sitio en `dist/`: `index.html` es el laboratorio en una sola página de 3 MB, con los fondos incrustados, que abre directamente desde el disco, y `sons/` contiene los sonidos. Las demos originales del motor WeedsJS (`lab/index.html`, `plants.html`, `moss.html` y otras) sirven solo para el desarrollo y no entran en el sitio.

### Ajustes en tiempo real en el motor

- **Realista.**
  - `createBiome` y `createWildPlant` aceptan `lod:'fog'`. Con él, todas las plantas se mantienen hasta `distance`, sin volverse escasas, sin ensancharse y sin el nivel `stand`; la aplicación anfitriona oculta el borde con niebla.
  - La comunidad recibe `setDensity(x)` y `setDistance(m)`, que vuelven a plantar los tiles sin shader nuevo.
  - `setConditions({dryness})` gradúa la estación seca de 0 a 1.
  - El perfil puede tener `dryLeaves`, la fracción del follaje que se mantiene en la estación seca, para las semicaducifolias.
- **Low poly.**
  - `createLowPolyField` devuelve `setGrowth(g)` y `setSeason(s)`, que cambian solo la geometría en caché, y acepta `prepare`.
  - En `flora-brasil/lowpoly/webgpu`, `setLowPolyClimate(material,{dryness,wetness})` amarillea y moja la escena.
  - Para eso, cada geometría debe pasar por `prepareLowPolyClimate`. Esta registra cuánto amarillea la especie: mucho en los pastos y en las caducifolias, poco en las siempreverdes.

## Paquete GLB

```sh
npm run glb
```

El comando escribe `dist-glb/<grupo>/<espécie>_<sufixo>.glb`, con los sufijos `v1`, `v2`, `v3`, `seca` y `jovem`, y escribe también `dist-glb/catalogo.json`. Las alturas están en metros, con la base en `y = 0`, y el color va en `COLOR_0`. En Blender, el importador conecta el color a un nodo de atributo; Godot y Unity leen el color del vértice con un material que lo use.

Las vitrinas de este README salen de Blender 4.5 sin interfaz:

```sh
blender -b --factory-startup --python scripts/vitrine_blender.py -- --pasta dist-glb --grupo cerrado --saida cerrado.png --normalizar
```

Sin `--grupo`, entran todas las especies. Sin `--normalizar`, cada planta mantiene la escala real.

| Comando | Resultado |
| --- | --- |
| `npm test` | Toda la suite, incluida la original de WeedsJS. |
| `npm run test:brasil` | Solo la flora brasileña; `BIOMA=caatinga npm run test:brasil` filtra un grupo. |
| `npm run glb` | Genera el paquete GLB en `dist-glb/`. |
| `npm run fotos:brasil` | Captura la página del laboratorio con Playwright (`--grupo`, `--modo`, `--vista`, `--gl`). |
| `node scripts/peso-brasil.mjs` | Tabla de triángulos por nivel de detalle y por especie. |
| `node scripts/tabelas-readme.mjs` | Regenera las tablas de abajo a partir de los datos. |

## Especies

Las alturas son las del perfil, para la planta adulta. La columna de triángulos da el menor y el mayor de los cinco GLB.

### Cultivos anuales

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

### Cultivos perennes

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
| --- | --- | --- | --- | --- |
| Café | *Coffea arabica* | 2,5 m | `cafe` | 2011–3590 |
| Laranjeira | *Citrus sinensis* | 5 m | `laranjeira` | 810–1690 |
| Eucalipto | *Eucalyptus × urograndis* | 22 m | `eucalipto` | 1415–1799 |
| Bananeira | *Musa × paradisiaca* | 4 m | `bananeira` | 663–1409 |
| Ingá | *Inga edulis* | 10 m | `inga` | 410–1198 |
| Jaqueira | *Artocarpus heterophyllus* | 15 m | `jaqueira` | 935–1235 |

### Pastizal y Pampa

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
| --- | --- | --- | --- | --- |
| Mandacaru | *Cereus jamacaru* | 4,2 m | `mandacaru` | 481–1053 |
| Carnaúba | *Copernicia prunifera* | 9 m | `carnauba` | 1723–2159 |
| Xique-xique | *Pilosocereus gounellei* | 1,4 m | `xiqueXique` | 803–1451 |
| Coroa-de-frade | *Melocactus zehntneri* | 0,36 m | `coroaDeFrade` | 292–330 |
| Macambira | *Bromelia laciniosa* | 0,85 m | `macambira` | 430–952 |
| Jurema-preta | *Mimosa tenuiflora* | 4,6 m | `juremaPreta` | 1020–3035 |
| Umbuzeiro | *Spondias tuberosa* | 5 m | `umbuzeiro` | 950–2555 |
| Juazeiro | *Sarcomphalus joazeiro* | 7 m | `juazeiro` | 775–1055 |

### Mata Atlántica

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

### Amazonia

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
| --- | --- | --- | --- | --- |
| Aguapé | *Pontederia crassipes* | 0,45 m | `aguape` | 240–546 |
| Camalote | *Pontederia azurea* | 0,55 m | `camalote` | 1050–1364 |
| Carandá | *Copernicia alba* | 12 m | `caranda` | 1042–1260 |
| Acuri | *Attalea phalerata* | 8 m | `acuri` | 1281–1925 |
| Piúva | *Handroanthus impetiginosus* | 12 m | `piuva` | 672–792 |
| Taboa | *Typha domingensis* | 2,2 m | `taboa` | 132–294 |

### Patio y huerta

| Especie | Nombre científico | Altura | `id` | Triángulos low poly |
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

### Paisajes

| Paisaje | Especies |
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

## Validación agronómica

Las especies y los paisajes se revisaron con *Agroecologia*, de Gliessman, y *Manejo ecológico do solo*, de Primavesi, además de conocimiento botánico general. El informe está en [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md). La validación corrigió nombres científicos (piúva, embaúba-prateada, eucalipto), comportamiento en la estación seca (algodão, alface, marcela) y espaciados (milho, laranja, guaraná, cupinzeiro). También rehízo seis paisajes: la terra firme quedó sin açaí-do-pará, la cabruca sin castanheira, y la vereda pasó a usar pasto de suelo húmedo. Cada paisaje recibió su suelo típico, que da el color del suelo en el laboratorio. Una segunda ronda agregó las 13 especies que faltaban (ingá en el café bajo sombra, jequitibá-rosa, cedro-rosa y jaqueira en la cabruca, açaí-solteiro en la terra firme, acuri en la cordilheira, abóbora en la roça, erva-mate, imbuia y pinheiro-bravo en el bosque de araucarias, capim-caninha en el Pampa, capim-rabo-de-burro en la vereda y la helicônia-ereta de la Mata Atlántica) y cambió la composición de doce paisajes.

El perfil acepta `dryLeaves` (0 a 1) para las semicaducifolias: es la fracción de las hojas que se mantiene en la estación seca. Pequizeiro, barbatimão, seringueira y jequitibá-rosa cambian solo parte de la copa.

El perfil acepta `dryBloom: true` para árboles que florecen sin hojas en la estación seca. Con él, el ipê-amarelo y la piúva muestran flores solo en `winter` y quedan solo con hojas en las otras estaciones.

## Estructura del proyecto

```
flora-brasil/
├── src/              motor de vegetación (WeedsJS) y lo que corre sobre él
│   ├── brasil/       perfiles, taxonomía, formas realistas y paisajes brasileños
│   └── lowpoly/      constructor low poly, campo instanciado y material con clima
├── lab/              laboratorio (brasil.html, brasil.js, sons.js), fondos y sonidos
├── scripts/          build del sitio, paquete GLB, vitrinas, sonidos y video
├── test/             suite node:test, incluida la original del motor
└── docs/             API del motor, validación agronómica, vitrinas y medios
```

## Cómo contribuir

Cada grupo tiene dos archivos: `src/brasil/<grupo>.js`, con el perfil, la taxonomía y la forma realista, y `src/lowpoly/especies/<grupo>.js`, con la forma low poly. Las formas comunes, como tronco, copa, palmera, roseta y macolla, están en `src/brasil/formas.js` y `src/lowpoly/formas.js`. El contrato de cada módulo está en [src/brasil/LEIA-ME.md](src/brasil/LEIA-ME.md). La suite `test/brasil.test.mjs` verifica perfil, taxonomía, las dos formas, altura dentro del perfil, límite de triángulos y el armado de los paisajes.

## Preguntas frecuentes

**¿Qué es Flora Brasil?**
Una biblioteca JavaScript que genera plantas brasileñas en 3D para escenas de Three.js, con 79 especies en estilo realista y low poly, 39 paisajes listos y un paquete de 395 modelos GLB para Blender, Godot y Unity.

**¿Puedo usarla en un proyecto comercial?**
Sí. El código está bajo licencia MIT. Conserve el archivo [LICENSE](LICENSE), que incluye el aviso de copyright de Flora Brasil y el de WeedsJS.

**¿Necesito WebGPU?**
No. El modo realista usa el `WebGPURenderer` de Three.js, que pasa a WebGL 2 cuando el navegador no tiene WebGPU. El modo low poly funciona con el `WebGLRenderer` común.

**¿Los modelos GLB funcionan en Blender, Godot y Unity?**
Sí. Cada GLB tiene la base en `y = 0`, altura en metros y color por vértice en `COLOR_0`, sin texturas. Los 395 archivos están en [kkyqr.itch.io/flora-brasil](https://kkyqr.itch.io/flora-brasil) y salen de `npm run glb`.

**¿Las especies son correctas desde el punto de vista agronómico?**
Las especies, los espaciados, el comportamiento en la estación seca y la composición de los paisajes se revisaron con Gliessman y Primavesi. El informe está en [docs/VALIDACAO-AGRONOMICA.md](docs/VALIDACAO-AGRONOMICA.md).

**¿Qué relación tiene con WeedsJS?**
WeedsJS, de maxliebscher, es el motor de vegetación del modo realista. La flora brasileña, los paisajes, el low poly, el clima, el sonido y el laboratorio son de Flora Brasil. Vea [Autoría y créditos](#autoría-y-créditos).

**¿Cuánto pesa el laboratorio?**
La página publicada tiene unos 3 MB, con los fondos incrustados. Los sonidos suman 11 MB y solo se descargan cuando se activa el sonido.

## Limitaciones conocidas

- Todavía faltan especies opcionales citadas en la validación: la eritrina (*Erythrina poeppigiana*) como segunda sombra del café y la gameleira en la cabruca.
- En el modo realista, las copas de algunos árboles quedan ralas o achatadas de cerca, y los frutos quedan pequeños en la vista de especie. La seringueira low poly tiene una forma genérica.
- Los árboles grandes no usan el nivel `stand` de WeedsJS, que deshace la copa. El laboratorio usa `lod:'fog'` en todo, que es más costoso que el raleo original. Con 40 m de distancia, los paisajes corren a unos 165 fps en una RTX 3060 de notebook. Con 150 m y cantidad alta, baje uno de los dos si cae.
- En low poly, la estación seca cambia el color de a poco, pero la geometría solo tiene tres estados: completa, fin de las lluvias y estación seca. La caída hoja por hoja existe solo en el modo realista.
- La lluvia es visual: moja, oscurece y trae viento, pero no forma charcos ni escurre por el suelo.

## Autoría y créditos

Flora Brasil es un proyecto de Kayque Rotondo: la idea, las 79 especies brasileñas y sus formas, los 39 paisajes y su validación agronómica, el modo low poly, el paquete GLB, el laboratorio con clima, hora del día y modo Explorar, y los sonidos.

El motor de vegetación del modo realista es [WeedsJS](https://github.com/maxliebscher/WeedsJS), de maxliebscher, bajo licencia MIT. De WeedsJS vienen:

- el armado de las plantas en geometría instanciada en la GPU (hojas, tallos, troncos y frutos);
- el viento, el crecimiento, las estaciones y el contacto que dobla las plantas cuando alguien pasa;
- los campos y comunidades en bloques que siguen a la cámara, con niveles de detalle;
- el laboratorio de plantas que sirvió de punto de partida para el de este proyecto.

La flora europea de WeedsJS sigue en el código y funciona como antes. Su documentación está en [docs/WEEDSJS.md](docs/WEEDSJS.md) y [docs/API.md](docs/API.md). WeedsJS no tiene relación oficial con este proyecto.

## Licencia

[MIT](LICENSE). Copyright (c) 2026 maxliebscher (WeedsJS) y Copyright (c) 2026 Kayque Rotondo (Flora Brasil). [Three.js](https://github.com/mrdoob/three.js) es dependencia par (peer dependency).
