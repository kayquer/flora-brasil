// Ficha de cada paisagem: nome para gente, se é natural ou cultivada, a que
// bioma pertence, uma frase de contexto, o que aparece no horizonte (usado
// para gerar o fundo pintado) e o solo típico. As chaves são as de
// brasilCommunities.
//
// solo: {nome, cor}. nome é o solo típico em linguagem acessível (classes do
// SiBCS simplificadas); cor é a do solo visto de perto sob luz do dia, um
// pouco dessaturada (0xRRGGBB), usada no chão 3D. Em paisagens com lâmina
// d'água é o solo do fundo e da beira. Validação em docs/VALIDACAO-AGRONOMICA.md.

export const tiposPaisagem=Object.freeze({
  natural:'Biomas naturais',
  cultivada:'Paisagens cultivadas'
})

// Ordem de exibição dos grupos dentro de cada tipo.
export const gruposPaisagem=Object.freeze({
  amazonia:{tipo:'natural',nome:'Amazônia'},
  mataAtlantica:{tipo:'natural',nome:'Mata Atlântica'},
  cerrado:{tipo:'natural',nome:'Cerrado'},
  caatinga:{tipo:'natural',nome:'Caatinga'},
  pantanal:{tipo:'natural',nome:'Pantanal'},
  pampa:{tipo:'natural',nome:'Pampa'},
  lavouras:{tipo:'cultivada',nome:'Lavouras'},
  perenes:{tipo:'cultivada',nome:'Pomares e culturas perenes'},
  agroflorestas:{tipo:'cultivada',nome:'Agroflorestas'},
  pastagens:{tipo:'cultivada',nome:'Pastagens'},
  quintal:{tipo:'cultivada',nome:'Quintal e horta'}
})

const p=(grupo,nome,descricao,horizonte,solo)=>Object.freeze({grupo,tipo:gruposPaisagem[grupo].tipo,nome,descricao,horizonte,
  ...(solo?{solo:Object.freeze({...solo})}:{})})

export const paisagens=Object.freeze({
  // Amazônia
  // A chave segue 'igapo' por compatibilidade, mas a vitória-régia vive nos
  // lagos de água branca da várzea, não no igapó de água preta.
  igapo:p('amazonia','Lago de várzea',
    'Lago de água barrenta na várzea amazônica, onde boiam as folhas redondas da vitória-régia.',
    'a calm muddy whitewater floodplain lake in the Amazon with giant water lily pads, flooded forest edge, humid haze',
    {nome:'Gleissolo de várzea (lodo do fundo)',cor:0x6e675a}),
  varzea:p('amazonia','Várzea amazônica',
    'Floresta que o rio de água barrenta alaga todo ano, com açaizais, seringueiras, sumaúmas e helicônias pendentes nas clareiras.',
    'Amazon whitewater floodplain forest along a muddy river, açaí palms and tall trees, humid haze',
    {nome:'Gleissolo de várzea',cor:0x7a7060}),
  terraFirme:p('amazonia','Floresta de terra firme',
    'Mata alta que a cheia não alcança: castanheiras acima do dossel, açaí-solteiro e cacau nativo na sombra.',
    'dense Amazon terra firme rainforest canopy with emergent Brazil-nut trees, misty air',
    {nome:'Latossolo amarelo',cor:0xa88c60}),
  // Mata Atlântica
  subBosqueAtlantico:p('mataAtlantica','Sub-bosque da Mata Atlântica',
    'O andar de baixo da floresta úmida: bromélias, helicônias de cacho erguido e samambaiaçus na sombra.',
    'Atlantic Forest hills covered in dense humid forest, mist in the valleys, coastal mountains',
    {nome:'Cambissolo de encosta, coberto de folhas',cor:0x6e5440}),
  bordaDeMata:p('mataAtlantica','Borda de mata',
    'Onde a floresta encontra a clareira: embaúbas prateadas, quaresmeiras roxas e juçaras.',
    'edge of Brazilian Atlantic Forest on rolling green hills, purple quaresmeira trees flowering, Serra do Mar',
    {nome:'Latossolo vermelho-amarelo',cor:0x9c6c48}),
  mataDeAraucaria:p('mataAtlantica','Mata de araucárias',
    'Floresta das terras altas e frias do Sul: o perfil em taça dos pinheiros-do-paraná sobre imbuias e pinheiros-bravos, com erva-mate no sub-bosque.',
    'southern Brazil highland plateau with Araucaria pine silhouettes on grassy hills, cool clear air',
    {nome:'Latossolo bruno (terra escura do planalto)',cor:0x5e4a3a}),
  // Cerrado
  cerradoTipico:p('cerrado','Cerrado típico',
    'Árvores tortas de casca grossa espalhadas sobre o capim; na seca, os ipês-amarelos florescem sem folha.',
    'Brazilian cerrado savanna with scattered twisted trees on golden grass, flat-topped chapada tableland far away',
    {nome:'Latossolo vermelho',cor:0x9a5c40}),
  campoRupestre:p('cerrado','Campo rupestre',
    'Campos sobre afloramentos de quartzito nas serras, com sempre-vivas e canelas-de-ema entre as pedras.',
    'rocky quartzite highland of Serra do Espinhaço, pale outcrops and sparse grassland, wide sky',
    {nome:'Neossolo litólico (areia branca de quartzito)',cor:0xb8ae9a}),
  vereda:p('cerrado','Vereda de buritis',
    'Brejo de nascente no meio do Cerrado, com capim alagado, rabo-de-burro e fileiras de buritis seguindo a água.',
    'cerrado vereda wetland with rows of tall buriti palms along a green marshy valley',
    {nome:'Gleissolo turfoso de vereda',cor:0x423c33}),
  // Caatinga
  caatingaArbustiva:p('caatinga','Caatinga arbustiva',
    'Mato baixo e espinhento do semiárido, com cactos colunares e macambiras.',
    'Brazilian caatinga semi-arid scrub with columnar cacti and grey thorny shrubs, rocky inselbergs in the distance',
    {nome:'Neossolo litólico (chão raso e pedregoso)',cor:0x9c8468}),
  caatingaArborea:p('caatinga','Caatinga arbórea',
    'Caatinga mais alta, com umbuzeiros e juazeiros que dão sombra no sertão.',
    'Brazilian sertão with taller caatinga trees, umbu and juazeiro, dry hills and a hazy hot sky',
    {nome:'Luvissolo crômico',cor:0x9a6c4c}),
  carnaubal:p('caatinga','Carnaubal',
    'Várzeas dos rios do sertão tomadas pela carnaúba, a palmeira da cera.',
    'carnauba palm groves on a flat sertão river plain in northeastern Brazil, bright dry light',
    {nome:'Neossolo flúvico (aluvião de várzea)',cor:0x8c7e68}),
  // Pantanal
  baiaPantaneira:p('pantanal','Baía pantaneira',
    'Lagoa rasa do Pantanal com bancos de aguapés e camalotes.',
    'Pantanal shallow lagoon with floating water hyacinth, flat horizon with distant tree islands, big sky',
    {nome:'Gleissolo (lodo sobre areia no fundo da baía)',cor:0x5e574b}),
  brejoDeTaboa:p('pantanal','Brejo de taboa',
    'Beira alagada onde a taboa forma paredões verdes.',
    'Pantanal marsh with dense cattail reeds, flat wetland horizon, egrets far away',
    {nome:'Gleissolo de brejo',cor:0x4f4b41}),
  carandazal:p('pantanal','Carandazal',
    'Campo alagável do Pantanal salpicado de palmeiras carandá.',
    'Pantanal grassland with scattered caranda palms, flat floodplain to the horizon',
    {nome:'Planossolo argiloso',cor:0x7a7262}),
  cordilheira:p('pantanal','Cordilheira',
    'Faixa de terra mais alta que não alaga, com piúvas, acuris, ipês-amarelos e, na borda, carandás.',
    'Pantanal raised forest strip (cordilheira) with pink-flowering piúva trees above a flat floodplain',
    {nome:'Neossolo quartzarênico (areia da cordilheira)',cor:0xa89474}),
  // Pampa
  pampa:p('pampa','Campo do Pampa',
    'Coxilhas de campo nativo pastejado, com marcela e touceiras de capim-caninha.',
    'rolling green Pampa grassland hills (coxilhas) in southern Brazil, open sky, a few distant trees',
    {nome:'Argissolo bruno-avermelhado',cor:0x7a5842}),
  butiazal:p('pampa','Butiazal',
    'Campo arenoso do Sul pontilhado de butiás, a palmeira do Pampa.',
    'butiá palm grove on rolling Pampa grassland in southern Brazil, soft light',
    {nome:'Areia quartzosa da planície costeira',cor:0xb0a284}),
  banhado:p('pampa','Banhado',
    'Área úmida do Pampa, com macega alta, taboa, capim-caninha e corticeiras de flor vermelha na beira.',
    'southern Brazil banhado wetland with reeds and red-flowering corticeira trees, flat grassland',
    {nome:'Gleissolo de banhado',cor:0x55503f}),
  // Lavouras
  canavial:p('lavouras','Canavial',
    'Talhões de cana-de-açúcar a perder de vista, como no interior paulista.',
    'endless sugarcane fields on gentle hills in São Paulo state, a distant sugar mill chimney',
    {nome:'Latossolo vermelho (terra roxa)',cor:0x864c38}),
  sojal:p('lavouras','Lavoura de soja',
    'Soja em linhas no plantio direto, sobre a palha da safra anterior.',
    'vast flat soybean fields in Mato Grosso, big sky, a distant silo',
    {nome:'Latossolo vermelho-amarelo',cor:0xa0683f}),
  milharalSafrinha:p('lavouras','Milho safrinha',
    'A segunda safra do ano, plantada logo depois da colheita da soja e colhida no começo da seca.',
    'large cornfields on flat Brazilian plateau, distant grain silos and a line of trees',
    {nome:'Latossolo vermelho',cor:0x96563c}),
  rocaFamiliar:p('lavouras','Roça familiar',
    'Milho, feijão e abóbora consorciados na mesma área, com mandioca ao lado, como na roça de pequeno produtor.',
    'small family farm fields in rural Brazil, a simple farmhouse and fruit trees far away, hills',
    {nome:'Argissolo vermelho-amarelo',cor:0xa06e4a}),
  arrozal:p('lavouras','Arroz irrigado',
    'Quadras de arroz alagadas, típicas das várzeas do Rio Grande do Sul.',
    'flooded rice paddies with levees in Rio Grande do Sul lowlands, flat horizon, reflections',
    {nome:'Planossolo de várzea',cor:0x6e665a}),
  algodoal:p('lavouras','Algodoal',
    'Lavoura de algodão no cerrado, com os capulhos abertos antes da colheita, já na seca.',
    'cotton fields with white bolls on the flat cerrado plateau, distant tree line',
    {nome:'Latossolo vermelho-amarelo',cor:0xa86e46}),
  amendoinzal:p('lavouras','Lavoura de amendoim',
    'Amendoim rasteiro, muitas vezes plantado na reforma do canavial.',
    'low groundnut fields on red soil in São Paulo countryside, sugarcane fields beyond',
    {nome:'Argissolo arenoso',cor:0xb07c54}),
  // Perenes
  cafezal:p('perenes','Cafezal',
    'Linhas de café a pleno sol, nas encostas do sul de Minas.',
    'coffee plantation rows on rolling hills of southern Minas Gerais, a white farmhouse far away',
    {nome:'Latossolo vermelho-amarelo',cor:0x9e6a46}),
  laranjal:p('perenes','Pomar de laranja',
    'Laranjeiras em linha, como nos pomares do cinturão citrícola paulista.',
    'citrus orchard rows on gentle hills in São Paulo state, blue sky',
    {nome:'Argissolo vermelho-amarelo arenoso',cor:0xaa764e}),
  eucaliptal:p('perenes','Plantio de eucalipto',
    'Floresta plantada, com fileiras retas de troncos claros.',
    'eucalyptus plantation with straight rows of pale trunks on hills, uniform canopy',
    {nome:'Latossolo vermelho-amarelo',cor:0x9a6c4a}),
  bananal:p('perenes','Bananal',
    'Touceiras de bananeira nas encostas quentes e úmidas, como no Vale do Ribeira.',
    'banana plantation on humid green hillsides near the Brazilian coast, misty mountains',
    {nome:'Cambissolo de encosta',cor:0x846448}),
  guaranazal:p('perenes','Guaranazal',
    'Guaraná cultivado na Amazônia, como em Maués.',
    'guaraná plantation clearing surrounded by Amazon forest edge, humid sky',
    {nome:'Latossolo amarelo',cor:0xa48858}),
  // Agroflorestas
  cafezalSombreado:p('agroflorestas','Café sombreado',
    'Café crescendo à sombra de ingás e bananeiras, num sistema agroflorestal.',
    'shaded coffee agroforestry under banana and native trees on Brazilian hills, dappled light',
    {nome:'Latossolo vermelho-amarelo com folhiço',cor:0x7e5a40}),
  cabrucaCacau:p('agroflorestas','Cacau cabruca',
    'Cacau sob jequitibás, cedros e jaqueiras da Mata Atlântica raleada, como no sul da Bahia.',
    'cacao cabruca agroforest in southern Bahia under tall native Atlantic Forest trees, humid',
    {nome:'Argissolo vermelho-amarelo com folhiço',cor:0x7c5640}),
  // Pastagens
  pastoBraquiaria:p('pastagens','Pasto de braquiária',
    'Pastagem plantada com braquiária, pontilhada de cupinzeiros.',
    'Brazilian cattle pasture of brachiaria grass on rolling hills, termite mounds, a few lone trees',
    {nome:'Latossolo vermelho-amarelo',cor:0xa06a46}),
  pastoSujo:p('pastagens','Pasto sujo',
    'Pasto degradado: braquiária falhada, touceiras de colonião e macega, lobeiras e muito cupim.',
    'old weedy pasture in rural Brazil with tall grass clumps and scattered shrubs, hills',
    {nome:'Argissolo compactado pelo pisoteio',cor:0xa27654}),
  // Quintal
  hortaCaseira:p('quintal','Horta caseira',
    'Canteiros de alface, cebolinha e couve, com a pimenta num canto.',
    'backyard vegetable garden in a Brazilian small town, wooden fence, simple houses and trees beyond',
    {nome:'Terra de canteiro adubada com composto',cor:0x5a4434}),
  quintalBrasileiro:p('quintal','Quintal brasileiro',
    'Mangueira, mamoeiro e couve no fundo do quintal, como em tanta casa do interior.',
    'Brazilian countryside backyard with mango trees, a simple painted house and clothesline, warm light',
    {nome:'Terra vermelha de quintal (Argissolo)',cor:0x8e6448}),
  latada:p('quintal','Latada de maracujá e chuchu',
    'Trepadeiras sobre uma latada de madeira, dando sombra e fruto.',
    'rural Brazilian backyard with wooden trellises and vines, farmhouse and hills beyond',
    {nome:'Terra de quintal adubada',cor:0x6c4e38}),
  vasos:p('quintal','Vasos na varanda',
    'Comigo-ninguém-pode e espada-de-são-jorge, as plantas de vaso da avó.',
    'veranda of a Brazilian house with tiled floor, plants in pots, garden and trees beyond, soft light',
    {nome:'Substrato de vaso',cor:0x4a3a2e})
})

// Grupos na ordem de exibição, cada um com as paisagens dele.
export function paisagensPorGrupo(){
  const out=[]
  for(const [id,g] of Object.entries(gruposPaisagem))
    out.push({id,...g,paisagens:Object.keys(paisagens).filter(k=>paisagens[k].grupo===id)})
  return out
}
