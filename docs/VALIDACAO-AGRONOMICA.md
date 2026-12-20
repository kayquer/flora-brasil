# Validação agronômica e ecológica da flora brasileira

Revisão dos dados das 66 espécies e 39 paisagens de `src/brasil/` (dezembro de 2026). Só foram alterados dados: números e flags dos perfis, nomes, taxa, composição das comunidades e textos de `paisagens.js`, onde também entrou o campo `solo`. Geometria, motor, `lab/`, `src/lowpoly/` e testes não foram tocados.

**Segunda rodada (dezembro de 2026): espécies novas.** As pendências de geometria viraram 13 espécies novas nos dois estilos (realista e low poly), e a helicônia pendente passou para o grupo Amazônia. O catálogo foi de 66 para **79 espécies**; as paisagens continuam 39, doze delas com composição nova. Entrou também o campo de perfil `dryLeaves` para as semidecíduas. Ver "Espécies novas" e as tabelas de paisagens.

## Resumo

- **66 espécies**: 52 ok, 13 corrigidas (2 delas ainda com pendência: helicônia e piúva), 1 pendente (ipê-amarelo, por limitação do motor).
- **39 paisagens**: 6 com composição alterada, 20 com texto ajustado (uma renomeada), todas com `solo` novo.
- **Correções de nome científico**: piúva (*Handroanthus impetiginosus*), embaúba-prateada (*Cecropia hololeuca*), helicônia (gênero *Heliconia*), eucalipto (híbrido *E. urophylla × E. grandis*), camalote (escopo `species`).
- **Correções de sazonalidade**: piúva caducifólia; algodão fica no campo na seca, sem folha; alface não some na seca; marcela não perde folha.
- **Correções de espaçamento**: milho (~60 mil plantas/ha), laranjeira (~500 plantas/ha), guaraná (5 × 5 m), cupinzeiro (~250/ha).
- **Composição**: o "lago de igapó" virou lago de várzea (vitória-régia é de água branca); a cabruca deixou de ter castanheira (amazônica); a terra firme perdeu o açaí-do-pará (de várzea); a vereda perdeu o barba-de-bode (capim de chão seco); o pasto sujo ganhou a lobeira; o banhado passou a ser dominado por capim e taboa; a cordilheira ganhou o ipê-amarelo.
- **Principal pendência de motor**: o motor realista apaga todas as flores em `winter`, então o ipê-amarelo e a piúva nunca aparecem floridos na seca. A forma low poly já faz isso certo.
- **Segunda rodada**: 13 espécies novas (ingá, jaqueira, jequitibá-rosa, cedro-rosa, imbuia, pinheiro-bravo, erva-mate, helicônia-ereta, açaí-solteiro, acuri, capim-caninha, capim-rabo-de-burro, abóbora); helicônia pendente movida para a Amazônia como *H. rostrata*; `dryLeaves` no pequizeiro (0,5), barbatimão (0,45), seringueira (0,4) e jequitibá-rosa (0,45).
- **Testes**: ver a última seção.

## Critérios e fontes

Siglas usadas na coluna "Fonte":

| Sigla | Obra e trecho |
|---|---|
| G-4 | Gliessman, *Agroecologia*, Cap. 4 (Luz): consórcios em camadas, C4 em cima e C3 embaixo, milho-feijão-moranga, café e cacau sob árvores, poda sazonal da sombra do café (*Erythrina*). Skill `gliessman-agroecologia`, ch04. |
| G-10 | Gliessman, Cap. 10 (Fogo): renovação de cacau com bananeira no sub-bosque, milho-feijão, depois mandioca e mamão. ch08. |
| G-13 | Gliessman, Cap. 13 (Populações): culturas anuais são estrategistas r; perturbação alta favorece ruderais; perenes perturbam menos. ch11. |
| P-II | Primavesi, *Manejo Ecológico do Solo*, Cap. II: plantas indicadoras (barba-de-bode, capim-cabeludo e sapé indicam solo queimado, ácido, pobre em Ca e P). ch02. |
| P-III | Primavesi, Cap. III: solo tropical caulinítico, laterização com seca marcada, podzolização em areia sob floresta, salinização no semiárido. ch03. |
| P-VII | Primavesi, Cap. VII: bioestrutura; no colonião até 80% do solo fica descoberto. ch07. |
| P-X.1 | Primavesi, Cap. X, parte 1 (solo pastoril): sete causas de invasoras, pastejo contínuo, laje, capins cespitosos em pasto subutilizado. ch11. |
| P-X.2 | Primavesi, Cap. X, parte 2: "não existe o solo do cerrado" (de litólicos a latossolos e gleis); Amazônia com faixas de seringueira e castanheira subplantadas com cacau ou guaraná. ch12. |
| G-5 | Gliessman, Caps. 5 e 7 (Temperatura e vento): o dossel arbóreo modera o microclima (cacau sombreado × pasto aberto em Tabasco). ch05. |
| G-9 | Gliessman, Cap. 11 (Fatores bióticos): interferências de remoção e adição; mutualismo com *Rhizobium*; a moranga do consórcio como "herbicida" (sombra mais lixiviação de inibidores). ch09. |
| P-II.i | Primavesi, Cap. II: plantas indicadoras; capins tipo *Andropogon* indicam solo pobre com drenagem ruim. ch02. |
| P-IX | Primavesi, Cap. IX, 1ª parte: cobertura viva nas águas (espaçamento menor, consórcio, cultura protetora) e sombreamento de 30 a 40%, que aproveita o adubo sem expor o solo. ch09. |
| P-X.1i | Primavesi, Cap. X, parte 1: sétima causa de invasora do pasto, água estagnada parte do ano (capim-caninha); o rabo-de-burro indica laje que represa água. ch11. |
| CG | Conhecimento geral botânico e agronômico (Flora e Funga do Brasil, recomendações técnicas usuais da Embrapa e institutos estaduais). Sem fonte específica citada. |

Sobre espaçamento: as comunidades brasileiras espalham cada espécie numa grade de lado `spacing` (`crops.js`, `pitch=spacing/density`), sem linhas. Por isso o número que importa para a densidade é `spacing ≈ √(área por planta)`. Em `profile()`, `spacing = pitch × 0,91`, salvo quando o perfil fixa `spacing`. As alturas foram conferidas contra a geometria medida (o teste exige de 45% a 180%).

## Espécies

### Lavouras (`lavouras.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Cana-de-açúcar | *Saccharum* spp. (híbrido) | ok | 3,5 m e linhas de 1,5 m batem. Semiperene (soca), fica na seca, que é a época de colheita. | CG |
| Soja | *Glycine max* | ok | 0,9 m e 0,5 m entre linhas batem. Na linha o real é 0,05 a 0,07 m; o `spacing` 0,22 dá ~200 mil plantas/ha contra 250 a 350 mil, simplificação aceitável. Anual, some na seca. | CG, G-13 |
| Milho | *Zea mays* | corrigido | Rótulo de "Milho safrinha" para "Milho" (a mesma planta está na roça familiar). `spacing` 0,30 → 0,40 (de ~110 mil para ~60 mil plantas/ha). Pendência de motor: a safrinha é colhida de junho a agosto e ainda estaria seca no campo no começo da seca. | CG |
| Feijão-carioca | *Phaseolus vulgaris* | ok | 0,45 m de porte e de entrelinha; ~240 mil plantas/ha. | CG |
| Amendoim | *Arachis hypogaea* | ok | Rasteiro, 0,3 m. Linhas reais de 0,9 m (ou duplas); a densidade pela grade bate. | CG |
| Arroz irrigado | *Oryza sativa* | ok | 0,9 m. Linhas reais de 0,17 m no RS; a grade de 0,2 m representa touceiras. | CG, P-X.1 |
| Algodão | *Gossypium hirsutum* | corrigido | Tirado `annual`, posto `evergreen:false`. O algodão de segunda safra é colhido de julho a setembro, em plena seca, depois da desfolha: agora fica sem folha e com parte dos capulhos na seca. | CG |
| Mandioca | *Manihot esculenta* | ok | 2 m, 1,0 × 0,8 m. Ciclo de 12 a 24 meses e repouso com queda de folhas na seca: `evergreen:false` sem `annual` está certo. | CG, G-10 |

### Perenes (`perenes.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Café | *Coffea arabica* | ok | 2,5 m. `spacing` 1,46 = √(3,5 × 0,6 m), espaçamento do sul de Minas. Floresce com as primeiras chuvas (`blooms`). | CG, G-4 |
| Laranjeira | *Citrus sinensis* | corrigido | `pitch` 6 → 5 (spacing 4,55 m, ~480 plantas/ha, padrão dos pomares paulistas novos de 6,5 a 7 × 3 m). | CG |
| Eucalipto | *Eucalyptus × urograndis* (E. urophylla × E. grandis) | corrigido | De *E. grandis* para o híbrido "urograndis", base dos clones plantados no Brasil. 22 m (corte aos 6-7 anos) e 3 × 2,5 m batem. | CG |
| Bananeira | *Musa* × *paradisiaca* | ok | 4 m (Prata), 3 × 2,5 m. Erva, sem `woody`, correto. | CG |

### Pasto e Pampa (`pasto-pampa.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Braquiária | *Urochloa brizantha* | ok | Nome aceito (sin. *Brachiaria brizantha*). 0,8 m. Perene, seca na seca. | CG, P-X.1 |
| Capim-colonião | *Megathyrsus maximus* | ok | Nome aceito (sin. *Panicum maximum*). 1,8 m, touceira cespitosa. | P-VII, P-X.1 |
| Cupinzeiro | *Cornitermes cumulans* (referência) | corrigido | `pitch` 4,5 → 7 (de ~600 para ~250 montículos/ha; pasto degradado tem de 50 a 300). | CG |
| Campo nativo | Poaceae (família) | ok | Tapete baixo pastejado, 0,22 m. | CG |
| Macega-estaladeira | *Saccharum angustifolium* | corrigido | Rótulo "Macega" → "Macega-estaladeira", o nome popular desta espécie de campo úmido. No Pampa seco a "macega" também é o capim-caninha (*Andropogon lateralis*), que falta no catálogo. | CG, P-X.1 |
| Butiá | *Butia odorata* | ok | Butiazais do RS e Uruguai (*B. capitata* é do Cerrado). 4,2 m. | CG |
| Marcela | *Achyrocline satureioides* | corrigido | Faltava `evergreen`: o motor tirava as folhas na estação `winter`. É subarbusto perene; agora mantém a folha. | CG |
| Corticeira-do-banhado | *Erythrina crista-galli* | ok | Perde folha no inverno e floresce de outubro a dezembro, com folhas. `evergreen:false` certo; `dormant` não tem efeito no motor brasileiro. | CG |

### Cerrado (`cerrado.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Ipê-amarelo-do-cerrado | *Handroanthus ochraceus* | pendente | Dados certos (8 m, caducifólio, floresce sem folha de julho a setembro). O motor realista apaga as flores em `winter`, então ele nunca aparece florido na seca. | CG |
| Pequizeiro | *Caryocar brasiliense* | corrigido (2ª rodada) | 8 m. Semidecíduo (troca folhas no fim da seca): `dryLeaves:.5`, mantido `evergreen:true`. No low poly a seca mantém metade das bolotas de folha, parte amarelada. | CG |
| Barbatimão | *Stryphnodendron adstringens* | corrigido (2ª rodada) | 4 m. Semidecíduo: `dryLeaves:.45`; na seca do low poly os ramos sem folha guardam só as vagens. | CG |
| Lobeira | *Solanum lycocarpum* | ok | 3 m, sempre-verde. Passou a entrar no pasto sujo. | CG, P-X.1 |
| Canela-de-ema | *Vellozia squamata* | ok | 1,2 m. Ocorre no cerrado e no campo rupestre. | CG |
| Buriti | *Mauritia flexuosa* | ok | 18 m. | CG |
| Capim-barba-de-bode | *Aristida riparia* | ok | "Barba-de-bode" é nome de várias *Aristida*; *A. riparia* é do cerrado. Indicadora de solo queimado, ácido e pobre em Ca e P: certo no cerrado típico e no campo rupestre, errado na vereda (retirado de lá). | P-II |
| Sempre-viva-pé-de-ouro | *Comanthera elegans* | ok | Sin. *Syngonanthus elegans*, Espinhaço (Diamantina). 0,38 m. | CG |

### Caatinga (`caatinga.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Mandacaru | *Cereus jamacaru* | ok | 4,2 m. | CG |
| Carnaúba | *Copernicia prunifera* | ok | 9 m, várzeas do sertão. | CG |
| Xique-xique | *Pilosocereus gounellei* | ok | 1,4 m, ramos em candelabro baixo. | CG |
| Coroa-de-frade | *Melocactus zehntneri* | ok | 0,36 m com o cefálio. | CG |
| Macambira | *Bromelia laciniosa* | ok | 0,85 m conta a haste floral; a roseta da forma tem ~0,5 m. | CG |
| Jurema-preta | *Mimosa tenuiflora* | ok | 4,6 m; geometria mais baixa (~3,1 m), dentro da faixa. Caducifólia. | CG |
| Umbuzeiro | *Spondias tuberosa* | ok | 5 m, caducifólio, floresce sem folha no fim da seca. | CG |
| Juazeiro | *Sarcomphalus joazeiro* | ok | Nome aceito (sin. *Ziziphus joazeiro*). Sempre-verde na seca, certo. | CG |

### Mata Atlântica (`mata-atlantica.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Bromélia-tanque | *Aechmea* (gênero) | ok | 0,7 m. | CG |
| Helicônia | *Heliconia* (gênero) | resolvido (2ª rodada) | Era "Helicônia-papagaio", *H. rostrata*, com cacho pendente (Amazônia ocidental). Na 2ª rodada a forma pendente foi para o grupo Amazônia como "Helicônia-pendente", *H. rostrata* (id `heliconia` mantido), e entrou `heliconiaEreta` (*H. velloziana*), de inflorescência ereta, no sub-bosque e na borda de mata. | CG |
| Samambaiaçu | *Dicksonia sellowiana* | ok | Xaxim, 4 m; típico da mata de araucária. | CG |
| Palmito-juçara | *Euterpe edulis* | ok | 10 m. | CG |
| Quaresmeira | *Pleroma granulosum* | ok | Nome aceito (sin. *Tibouchina granulosa*). Floresce de fevereiro a abril e de novo no inverno. | CG |
| Embaúba-prateada | *Cecropia hololeuca* | corrigido | Era *C. pachystachya*, a embaúba-branca, de folha verde por cima. A de folha prateada da Mata Atlântica é *C. hololeuca*. | CG |
| Araucária | *Araucaria angustifolia* | ok | 18 m. | CG |
| Begônia | *Begonia* (gênero) | ok | 0,45 m. | CG |

### Amazônia (`amazonia.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Vitória-régia | *Victoria amazonica* | ok | Dados certos. A paisagem é que estava errada (igapó): ver "Lago de várzea". | CG |
| Açaizeiro | *Euterpe oleracea* | ok | 14 m, de várzea. Saiu da terra firme. | CG |
| Castanheira-do-pará | *Bertholletia excelsa* | ok | 35 m, terra firme. Saiu da cabruca. Densidade real de 1 a 5 por hectare; a grade de 16 m é mais densa, aceitável para cena pequena. | CG, P-X.2 |
| Seringueira | *Hevea brasiliensis* | corrigido (2ª rodada) | 22 m. Troca as folhas na seca por poucas semanas (semidecídua): `dryLeaves:.4`, mantido `evergreen:true`. Saiu da cabruca (cacau com seringueira é outro sistema, o SAF plantado). | CG, P-X.2 |
| Cacaueiro | *Theobroma cacao* | ok | 6 m. Nativo do sub-bosque amazônico; entrou na terra firme. | G-4, P-X.2 |
| Guaraná | *Paullinia cupana* | corrigido | `pitch` 3 → 5: o guaranazal de Maués é plantado em 5 × 5 m. A cultivada é a var. *sorbilis*. | CG, P-X.2 |
| Sumaúma | *Ceiba pentandra* | ok | 40 m, caducifólia na seca. | CG |

### Pantanal (`pantanal.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Aguapé | *Pontederia crassipes* | ok | Nome aceito (sin. *Eichhornia crassipes*). | CG |
| Camalote | *Pontederia azurea* | corrigido | Escopo de `reference` para `species`: é uma espécie (sin. *Eichhornia azurea*). | CG |
| Carandá | *Copernicia alba* | ok | 12 m. | CG |
| Piúva | *Handroanthus impetiginosus* | corrigido / pendente | Era *H. heptaphyllus* (ipê-roxo-de-sete-folhas, do Sul e Sudeste). Posto `evergreen:false`: perde a folha e floresce de junho a agosto. A low poly já fazia isso; a realista não mostra as flores em `winter` (pendência de motor). | CG |
| Taboa | *Typha domingensis* | ok | 2,2 m. Passou a entrar também no banhado do Pampa. | CG |

### Quintal (`quintal.js`)

| Espécie | Nome científico | Veredito | O que mudou / observação | Fonte |
|---|---|---|---|---|
| Couve-manteiga | *Brassica oleracea* var. *acephala* | ok | 0,8 m. | CG |
| Alface-crespa | *Lactuca sativa* | corrigido | Tirado `annual` (posto `evergreen:true`). Na horta irrigada a alface é replantada o ano todo, e a seca fresca (maio a agosto) é a melhor época; no calor do verão ela pendoa. | CG |
| Cebolinha | *Allium fistulosum* | ok | 0,42 m. | CG |
| Pimenta-dedo-de-moça | *Capsicum baccatum* | ok | var. *pendulum*. 0,8 m; geometria ~0,55 m, dentro da faixa. | CG |
| Mamoeiro | *Carica papaya* | ok | 4 m. | CG, G-10 |
| Maracujá | *Passiflora edulis* | ok | Latada de ~1,9 m. | CG |
| Chuchu | *Sechium edule* | ok | Latada de ~2 m. | CG |
| Comigo-ninguém-pode | *Dieffenbachia seguine* | ok | | CG |
| Espada-de-são-jorge | *Dracaena trifasciata* | ok | Nome aceito (sin. *Sansevieria trifasciata*). | CG |
| Mangueira | *Mangifera indica* | ok | 10 m em quintal. | CG |

### Espécies novas (2ª rodada)

Todas têm perfil, taxonomia, forma realista com três variantes e versão `compact`, e construtor low poly com três variantes, crescimento e estação. Alturas da geometria dentro da faixa de 45% a 180% do perfil exigida pelo teste.

| id | Espécie | Nome científico | Grupo | Perfil e seca | Paisagens | Fonte |
|---|---|---|---|---|---|---|
| `heliconiaEreta` | Helicônia-ereta | *Heliconia velloziana* | Mata Atlântica | 2,4 m, sempre-verde; cacho ereto de brácteas vermelhas em dístico | Sub-bosque, borda de mata | CG |
| `heliconia` (movida) | Helicônia-pendente | *Heliconia rostrata* | Amazônia | 2 m; forma antiga, cacho pendente | Várzea amazônica | CG |
| `ervaMate` | Erva-mate | *Ilex paraguariensis* | Mata Atlântica | 8 m, sempre-verde; árvore de sub-bosque, frutinhos vermelho-arroxeados | Mata de araucárias | CG, G-4 |
| `imbuia` | Imbuia | *Ocotea porosa* | Mata Atlântica | 18 m, sempre-verde | Mata de araucárias | CG |
| `pinheiroBravo` | Pinheiro-bravo | *Podocarpus lambertii* | Mata Atlântica | 12 m, conífera sempre-verde, copa cônica a arredondada (não em taça) | Mata de araucárias | CG |
| `jequitibaRosa` | Jequitibá-rosa | *Cariniana legalis* | Mata Atlântica | 35 m, emergente, semidecíduo: `dryLeaves:.45` | Cacau cabruca | CG, G-4, G-5 |
| `cedro` | Cedro-rosa | *Cedrela fissilis* | Mata Atlântica | 25 m, caducifólio (`evergreen:false`); na seca só galhos e cápsulas abertas | Cacau cabruca | CG, G-4 |
| `inga` | Ingá | *Inga edulis* | Perenes | 10 m, `pitch` 10, sempre-verde, floresce; copa larga e baixa, vagens longas | Café sombreado | G-4, G-9, P-IX |
| `jaqueira` | Jaqueira | *Artocarpus heterophyllus* | Perenes | 15 m, sempre-verde; jacas no tronco (caulifloria). Exótica, comum como sombra na cabruca | Cacau cabruca | CG, G-4 |
| `acaiSolteiro` | Açaí-solteiro | *Euterpe precatoria* | Amazônia | 18 m, estipe único sobre cone de raízes-escora | Terra firme | CG, P-X.2 |
| `acuri` | Acuri | *Attalea phalerata* | Pantanal | 8 m, estipe com bainhas velhas, folhas pinadas quase eretas, cocos alaranjados | Cordilheira | CG |
| `capimCaninha` | Capim-caninha | *Andropogon lateralis* | Pasto e Pampa | 0,9 m, perene cespitoso, palha na seca; racemos digitados | Campo do Pampa, banhado | P-X.1i, P-II.i |
| `capimRaboDeBurro` | Capim-rabo-de-burro | *Andropogon bicornis* | Cerrado | 1,4 m, habitat `vereda`, palha na seca; inflorescência plumosa em vassoura | Vereda | P-X.1i, P-II.i |
| `abobora` | Abóbora | *Cucurbita moschata* | Lavouras | 0,5 m, anual (`annual:true`), ramas de 3 a 4 m (`pitch` 3); some na seca no realista, rama seca com frutos no low poly | Roça familiar | G-4, G-9, P-IX |

Observações de manejo:

- **Ingá no café** (G-4, P-IX): é a sombra que o Gliessman descreve, podada conforme a estação (forte no início das chuvas, leve no fim), e a sombra de 30 a 40% da Primavesi aproveita o adubo sem expor o solo. Leguminosa nodulada (G-9, mutualismo com *Rhizobium*) e com folhiço que cobre o chão. O espaçamento de 10 m dá sombra parcial sobre o café de 2,5 m. A eritrina (*Erythrina poeppigiana*), opcional, não entrou.
- **Cabruca** (G-4, G-5): cacau sob árvores altas raleadas; o dossel modera temperatura e umidade. A jaqueira é exótica, mas é sombra frequente nas cabrucas baianas; a gameleira, opcional, não entrou.
- **Roça** (G-4, G-9, P-IX): milho C4 em cima, feijão no meio e abóbora C3 cobrindo o chão; a abóbora é a cobertura viva das águas e o "herbicida" do consórcio.
- **Capins indicadores** (P-X.1i, P-II.i): o capim-caninha aponta água estagnada parte do ano, o que combina com o banhado e as baixadas do Pampa; o rabo-de-burro aponta laje que represa água, o que combina com o chão encharcado da vereda.
- **Mata de araucárias**: erva-mate no sub-bosque, imbuia e pinheiro-bravo no dossel abaixo das araucárias. As skills não tratam dessa formação; a composição vem de conhecimento geral (CG).

## Paisagens

Cada paisagem recebeu `solo: {nome, cor}`. O helper `p()` aceita agora um quinto parâmetro opcional e congela também o objeto do solo. As cores são de solo úmido-seco visto de perto, um pouco dessaturadas; as de várzea, brejo e banhado são mais escuras (matéria orgânica e redução do ferro), e as de areia quartzosa, claras.

### Amazônia

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Lago de várzea (chave `igapo`) | vitória-régia (sem mudança) | **Nome e texto corrigidos.** A vitória-régia vive nos lagos de água branca, ricos em sedimento, da várzea; o igapó de água preta é pobre e quase não tem flutuantes. O horizonte foi reescrito: **o fundo pintado de `igapo` precisa ser gerado de novo.** A chave ficou para não quebrar referências. | Gleissolo de várzea (lodo do fundo), `0x6e675a` | CG, P-III |
| Várzea amazônica | açaí, seringueira, sumaúma, helicônia-pendente (2ª rodada: entrou a helicônia) | Acrescentadas as sumaúmas e, na 2ª rodada, as helicônias pendentes nas clareiras. | Gleissolo de várzea, `0x7a7060` | CG |
| Floresta de terra firme | castanheira, açaí-solteiro, seringueira, cacaueiro, sumaúma (era castanheira, sumaúma, açaí) | Açaí-do-pará é de várzea; o da terra firme é *E. precatoria*, que entrou na 2ª rodada. Entraram também a seringueira e o cacau nativo do sub-bosque. Texto ajustado. | Latossolo amarelo, `0xa88c60` | CG, P-X.2 |

### Mata Atlântica

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Sub-bosque da Mata Atlântica | bromélia, helicônia-ereta, begônia, samambaiaçu (2ª rodada: a helicônia pendente virou a ereta) | "helicônias de cacho erguido". | Cambissolo de encosta, coberto de folhas, `0x6e5440` | CG |
| Borda de mata | embaúba, quaresmeira, juçara, helicônia-ereta (2ª rodada: troca da helicônia) | ok | Latossolo vermelho-amarelo, `0x9c6c48` | CG |
| Mata de araucárias | araucária, imbuia, pinheiro-bravo, erva-mate, samambaiaçu, bromélia (2ª rodada; era araucária, samambaiaçu, bromélia) | "terras altas e frias do Sul"; texto cita imbuias, pinheiros-bravos e a erva-mate no sub-bosque. | Latossolo bruno, `0x5e4a3a` | CG |

### Cerrado

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Cerrado típico | sem mudança | Especifica que o ipê floresce sem folha na seca (o motor realista ainda não mostra). | Latossolo vermelho, `0x9a5c40` | P-II, P-X.2 |
| Campo rupestre | sem mudança | "Campos de altitude" é outra vegetação (sobre granito, na Mata Atlântica). Trocado por "campos sobre afloramentos de quartzito nas serras". | Neossolo litólico (areia branca de quartzito), `0xb8ae9a` | CG |
| Vereda de buritis | campo nativo, capim-rabo-de-burro, macega-estaladeira, buriti (2ª rodada: entrou o rabo-de-burro; antes era barba-de-bode, buriti) | Barba-de-bode é capim de chão seco e queimado; a vereda tem campo úmido de gramíneas e ciperáceas. O rabo-de-burro indica água represada. | Gleissolo turfoso de vereda, `0x423c33` | P-II, P-X.2, P-X.1i |

### Caatinga

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Caatinga arbustiva | sem mudança | ok | Neossolo litólico (chão raso e pedregoso), `0x9c8468` | P-III |
| Caatinga arbórea | sem mudança | ok | Luvissolo crômico, `0x9a6c4c` | CG |
| Carnaubal | sem mudança | "várzeas dos rios do sertão". | Neossolo flúvico (aluvião de várzea), `0x8c7e68` | CG |

### Pantanal

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Baía pantaneira | sem mudança | "coberta de" → "com bancos de" aguapés e camalotes (menos exagero). | Gleissolo (lodo sobre areia no fundo da baía), `0x5e574b` | CG |
| Brejo de taboa | sem mudança | ok | Gleissolo de brejo, `0x4f4b41` | CG |
| Carandazal | sem mudança | "Campo alagável". | Planossolo argiloso, `0x7a7262` | CG |
| Cordilheira | piúva, acuri, ipê-amarelo, carandá (2ª rodada: entrou o acuri; antes era piúva, carandá) | Cordilheira é cordão de cerradão; o carandá é do campo alagável e fica só na borda. O acuri, palmeira típica da cordilheira, entrou na 2ª rodada. | Neossolo quartzarênico (areia da cordilheira), `0xa89474` | CG |

### Pampa

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Campo do Pampa | campo nativo, capim-caninha, marcela (2ª rodada; era campo nativo, marcela, macega) | "campo nativo pastejado": o Pampa é natural, mas mantido pelo pastejo. A macega do campo seco é o capim-caninha; a macega-estaladeira é de campo úmido e ficou só no banhado. | Argissolo bruno-avermelhado, `0x7a5842` | CG, P-X.1, P-X.1i |
| Butiazal | sem mudança | Os butiazais de *B. odorata* estão em campos arenosos da planície costeira. | Areia quartzosa da planície costeira, `0xb0a284` | CG |
| Banhado | macega, taboa, corticeira, campo nativo, capim-caninha (2ª rodada: entrou a caninha; antes era corticeira, macega, campo) | Banhado é dominado por capins altos, juncos e taboa; a corticeira fica na beira. A caninha indica água estagnada parte do ano. Texto ajustado. | Gleissolo de banhado, `0x55503f` | CG |

### Lavouras

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Canavial | sem mudança | ok | Latossolo vermelho (terra roxa), `0x864c38` | CG |
| Lavoura de soja | sem mudança | ok | Latossolo vermelho-amarelo, `0xa0683f` | CG |
| Milho safrinha | sem mudança | Acrescentado "colhida no começo da seca". | Latossolo vermelho, `0x96563c` | CG |
| Roça familiar | milho, feijão, abóbora, mandioca (2ª rodada: entrou a abóbora) | Consórcio de dossel em camadas: milho C4 em cima, feijão C3 embaixo, abóbora cobrindo o chão, mandioca que fica na seca. Texto cita o trio milho-feijão-abóbora. | Argissolo vermelho-amarelo, `0xa06e4a` | G-4, G-10 |
| Arroz irrigado | sem mudança | ok | Planossolo de várzea, `0x6e665a` | CG, P-X.1 |
| Algodoal | sem mudança (perfil corrigido) | "já na seca". | Latossolo vermelho-amarelo, `0xa86e46` | CG |
| Lavoura de amendoim | sem mudança | ok (é comum na reforma do canavial paulista) | Argissolo arenoso, `0xb07c54` | CG |

### Pomares e culturas perenes

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Cafezal | sem mudança | ok | Latossolo vermelho-amarelo, `0x9e6a46` | CG |
| Pomar de laranja | sem mudança | ok | Argissolo vermelho-amarelo arenoso, `0xaa764e` | CG |
| Plantio de eucalipto | sem mudança | ok | Latossolo vermelho-amarelo, `0x9a6c4a` | CG |
| Bananal | sem mudança | Acrescentado "como no Vale do Ribeira". | Cambissolo de encosta, `0x846448` | CG |
| Guaranazal | sem mudança (perfil com 5 × 5 m) | ok | Latossolo amarelo, `0xa48858` | CG, P-X.2 |

### Agroflorestas

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Café sombreado | café, ingá, bananeira (2ª rodada: entrou o ingá; altura da comunidade 3 → 6) | "à sombra de ingás e bananeiras". Pelo Gliessman, o café sombreado tem árvore de sombra podada conforme a estação (*Erythrina*, ingá). | Latossolo vermelho-amarelo com folhiço, `0x7e5a40` | G-4, G-9, P-IX |
| Cacau cabruca | cacaueiro, jequitibá-rosa, jaqueira, cedro-rosa, embaúba, juçara (2ª rodada; antes cacaueiro, embaúba, juçara, seringueira; originalmente cacaueiro, seringueira, castanheira); altura da comunidade 20 → 30 | Cabruca é cacau sob a Mata Atlântica raleada do sul da Bahia. Castanheira é amazônica e saiu; na 2ª rodada a seringueira também saiu (cacau com seringueira é SAF plantado, não cabruca). A gameleira, opcional, não entrou. Texto cita jequitibás, cedros e jaqueiras. | Argissolo vermelho-amarelo com folhiço, `0x7c5640` | G-4, G-10, P-X.2 |

### Pastagens

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Pasto de braquiária | sem mudança (cupinzeiro menos denso) | ok | Latossolo vermelho-amarelo, `0xa06a46` | CG |
| Pasto sujo | braquiária, colonião, macega, lobeira, cupinzeiro (era colonião, braquiária, cupinzeiro, macega) | Pasto sujo é braquiária degradada com touceiras cespitosas e arbustos invasores; a lobeira é a invasora típica do pasto de cerrado. Texto reescrito. | Argissolo compactado pelo pisoteio, `0xa27654` | P-X.1, P-VII, G-13 |

### Quintal e horta

| Paisagem | Composição | Texto | Solo | Fonte |
|---|---|---|---|---|
| Horta caseira | sem mudança (alface não some mais na seca) | ok | Terra de canteiro adubada com composto, `0x5a4434` | CG |
| Quintal brasileiro | sem mudança | ok | Terra vermelha de quintal (Argissolo), `0x8e6448` | CG |
| Latada de maracujá e chuchu | sem mudança | ok | Terra de quintal adubada, `0x6c4e38` | CG |
| Vasos na varanda | sem mudança | ok | Substrato de vaso, `0x4a3a2e` | CG |

Classificação natural × cultivada: sem mudança. Os biomas são naturais; lavouras, perenes, agroflorestas, pastagens plantadas e quintal são cultivados. O Pampa é natural, embora mantido pelo pastejo.

## Pendências que exigem geometria

As oito pendências da 1ª rodada foram resolvidas na 2ª (ver "Espécies novas"): helicônia ereta separada da pendente, ingá no café, jequitibá-rosa, cedro-rosa e jaqueira na cabruca, acuri, açaí-solteiro, capim-caninha e capim-rabo-de-burro, abóbora, e erva-mate, imbuia e pinheiro-bravo (o podocarpo). Ficam só as opcionais:

1. **Eritrina** (*Erythrina poeppigiana*) como segunda árvore de sombra do café, a da poda sazonal descrita por Gliessman (G-4).
2. **Gameleira** (*Ficus* sp.) na cabruca.
3. **Ciperáceas de campo úmido** (por exemplo *Rhynchospora*) para a vereda; o campo úmido hoje é feito só de gramíneas.

## Pendências de motor (fora do escopo, sem alteração)

1. **Ipês floridos na seca**: em `geometry.js` (linha ~214, `if(winter){ if(part===3||part===9)return false`) e em `crops.js` (linha ~111), as flores (órgão 3) somem em `winter` para todas as espécies. Ipê-amarelo e piúva florescem justamente na seca, sem folha. Sugestão: uma flag de perfil, por exemplo `dryBloom:true`, que mantenha o órgão 3 em `winter`. A forma low poly já faz certo.
2. **Anual de safrinha**: o motor só tem "presente" ou "ausente" na seca. O milho safrinha (colhido de junho a agosto) ficaria seco no campo no começo da seca. Mantido `annual:true`.
3. **Semidecíduas**: resolvido na 2ª rodada com o campo de perfil `dryLeaves` (fração das folhas que fica na seca máxima; lido por `winterLeaves` em `seasons.js`). Valores: pequizeiro 0,5, barbatimão 0,45, seringueira 0,4, jequitibá-rosa 0,45. Todos mantêm `evergreen:true` (o amarelado de outono segue o das sempre-verdes). No low poly, a seca mantém só essa fração dos tufos de folha, sorteados pelo `rng` (determinístico).
4. **Densidade na linha**: as comunidades não têm linhas de plantio; soja, arroz e feijão estão um pouco menos densos que o real para não multiplicar instâncias.

## Testes

- `BIOMA=<grupo> node --test test/brasil.test.mjs` para lavouras, perenes, pastoPampa, cerrado, mataAtlantica, amazonia, pantanal e quintal: 5 de 5 em cada grupo, 0 falhas.
- `node --test test/brasil.test.mjs` completo: 5 testes, 5 passaram, 0 falharam.
- Conferência à parte: as 39 paisagens têm `solo` com `nome` e `cor` inteira, objeto congelado, e cada chave tem comunidade correspondente.
- Nenhuma altura de perfil foi alterada, então a faixa de 45% a 180% da geometria continua valendo.

2ª rodada (79 espécies):

- `BIOMA=<grupo> node --test test/brasil.test.mjs` para mataAtlantica, perenes, amazonia, pantanal, pastoPampa, cerrado e lavouras: 5 de 5 em cada grupo, 0 falhas.
- `node --test test/brasil.test.mjs`: 5 testes, 5 passaram. `node --test test/geometry.test.mjs`: 15 testes, 15 passaram (inclui o regex de nome científico).
- `npm test` completo: 214 testes, 214 passaram, 0 falharam.
- `npm run glb`: 395 GLBs (79 espécies × 5) e `catalogo.json` com 79 entradas. Os GLBs antigos da helicônia em `dist-glb/mataAtlantica/` foram apagados; ela sai agora em `dist-glb/amazonia/`.
