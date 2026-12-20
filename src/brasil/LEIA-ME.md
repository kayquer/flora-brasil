# Flora brasileira — contrato dos módulos de bioma

Cada grupo de espécies tem dois arquivos:

| Arquivo | Conteúdo |
|---|---|
| `src/brasil/<grupo>.js` | `profiles`, `taxa`, `shapes` (forma realista) e `communities` |
| `src/lowpoly/especies/<grupo>.js` | `lowpoly` (forma low poly) |

Grupos (chave em `brasilModules` → arquivo): `lavouras` → lavouras.js, `perenes` → perenes.js,
`pastoPampa` → pasto-pampa.js, `cerrado` → cerrado.js, `caatinga` → caatinga.js,
`mataAtlantica` → mata-atlantica.js, `amazonia` → amazonia.js, `pantanal` → pantanal.js,
`quintal` → quintal.js. O exemplo completo é `caatinga.js` (mandacaru e carnaúba).

## Perfil (`perfil.js`)

- `profile(bioma, label, habitat, height, pitch, clearance, flex, detail, mid, green, gold, blooms, traits)`
  para ervas, arbustos e cultivos. `pitch` é o espaçamento entre plantas (m), `clearance` o raio livre,
  `flex` a flexão ao vento (capim .3 a .5, arbusto .1, árvore .03), `detail`/`mid` as distâncias (m)
  em que entram os níveis perto/médio.
- `tree(bioma, label, habitat, height, pitch, green, gold, traits)` para árvores e palmeiras.
- `habitat` é livre (use o nome do grupo ou um subambiente como `'vereda'`). Valores com
  comportamento especial no motor: `'pasture'` (basal, rente ao chão). Evite `'pond'`, `'primeval'`,
  `'wall'`: eles mudam regras internas do motor.
- Traits úteis: `woody`, `evergreen` (use `evergreen:false` nas caducifólias da seca: o motor recolhe
  folhas e flores em `winter` e mantém tronco e galhos), `dryLeaves` (0 a 1, semidecíduas: fração do
  tamanho das folhas que fica na seca máxima; sem o campo, sempre-verde fica com ~0,88 e caducifólia
  com 0; a forma low poly lê `profile.dryLeaves` e, em `winter`, mantém só essa fração dos tufos de
  folha, escolhidos pelo `rng`), `annual` (some na seca), `floating`
  (flutua na água), `harvest:'pick'|'lift'` (só se implementar colheita), `spring` (só aparece na
  estação 'spring').
- Estações do motor: `peak`, `spring`, `summer`, `autumn`, `winter`. **Na flora brasileira,
  `winter` é a seca e `summer` as chuvas.** A forma realista não recebe a estação (o motor seca e
  desbota sozinho); a forma low poly recebe `season` e deve reagir: caducifólias da seca sem folha ou
  com folha amarelada em `winter`, ipês floridos em `winter`, capim palha na seca.
- `taxa`: `species('Genus epithet')`, `genus('Genus')`, `family('Poaceae')`, `reference(...)`,
  `hybrid(...)`. Use o nome aceito hoje (Flora e Funga do Brasil / POWO).

## Forma realista (`shapes[id](b, rng, h, variant, compact)`)

- `b` é o `plantBuilder` de `src/plants.js`: `stalk`, `blade`, `thread`, `petal`, `heart`, `scale`,
  `point`, `triangle`, `strip`, `fan`. Leia `src/plants.js` (linhas 88–330) antes de começar.
- `h` = `{vec,direction,across,step,paint,leaf,grain,flower,pod,awn,pi,turn}`.
  `h.paint(corFresca, corMadura, translucidez, órgão)`; órgãos 0 caule, 1 folha, 2 cabeça,
  3 flor, 4 fruto, 5 arista/espinho, 6 palha, 7 grão, 8 sabugo, 9 folha alta.
- `variant` vai de 0 a 2: três indivíduos diferentes de verdade (altura, número de braços, inclinação).
- `compact=true` pede uma versão reduzida para longe: menos folhas, sem espinhos e detalhes miúdos.
- Níveis: 0 = longe (silhueta, sempre desenhado), 1 = médio, 2 = perto. Ponha tronco, colmos e as
  massas de folha principais no nível 0 e os detalhes nos níveis 1 e 2.
- `birth`: quando o órgão nasce no crescimento (-.2 sempre; folhas ~0–.3; flor ~.5; fruto ~.6–.7).
- Formas prontas em `formas.js`: `trunk`, `branch`, `tube`, `canopy`, `leafCluster`, `berry`,
  `pinnateFrond`, `fanFrond`, `palm`, `cactusColumn`, `rosette`, `tussock`, `broadLeaf`, `curve`,
  `along`, `tangent`. Pode criar funções locais no seu módulo; não edite `formas.js`.
- Raiz em (0,0,0), +Y para cima, metros. A altura do modelo deve bater com `profile.height`
  (o teste aceita de 45% a 180%).

## Forma low poly (`lowpoly[id](lb, rng, {variant, growth, season, profile})`)

- `lb` é o `lowBuilder` de `src/lowpoly/construtor.js`: `tri`, `quad`, `prism`, `cone`, `blob`,
  `leaf`, `blade`, `disc`, `box`. Cor por face em hex (0xRRGGBB), faces chapadas.
- Formas prontas em `src/lowpoly/formas.js`: `lowTrunk`, `lowBranch`, `lowCanopy`, `lowFrond`,
  `lowFan`, `lowPalm`, `lowColumn`, `lowRosette`, `lowTussock`, `lowBroadLeaf`, `path`, `at`, `dir`.
- Orçamento: até 1500 triângulos para ervas e arbustos, até 4000 para árvores (`woody:true`).
  Mire em bem menos: capim de 40 a 200 e árvore de 300 a 1500.
- `growth < 1`: o motor já escala a planta. Omita flores e frutos quando `growth < .7`.
- A mesma silhueta da forma realista, com paleta plana e saturada sem exagero (estilo dos kits
  Cidade e Fauna Ameaçada).

## Comunidades (`communities`)

`community(altura, umidade, perturbação, maturidade, capim, [ids])`: só espécies brasileiras. As
comunidades viram paisagens em `createBiome({biome})` e `createLowPolyField({biome})`. Use ids em
português (sem colidir com `pond`, `pasture` e outros do motor).

## Verificação

```sh
BIOMA=<grupo> node --test test/brasil.test.mjs          # testes do grupo
node scripts/fotos-brasil.mjs --grupo <grupo> --saida test-results/brasil-<grupo>
node scripts/fotos-brasil.mjs --grupo <grupo> --vista bioma --saida test-results/brasil-<grupo>
```

Abra os PNG e compare com a planta real: silhueta, proporção, cor e o traço que identifica a
espécie (as costelas do cacto, o cacho da bananeira, a copa em taça da araucária).
