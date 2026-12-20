// Sons do laboratório: ambiente em camadas (bioma, noite, vento, folhas,
// chuva, água), trovões, passos no modo Explorar e músicas lo-fi.
//
// Os arquivos ficam em sons/ ao lado da página e só são baixados quando o
// som é ligado. Com Web Audio as camadas emendam o loop sem falha; se a
// página foi aberta do disco (file://), o fetch falha e as camadas viram
// elementos <audio> comuns, com a mesma interface.

const sat=x=>Math.min(1,Math.max(0,x))

// Bioma de cada grupo de paisagem.
const FUNDO_DIA={amazonia:'amazonia-dia',mataAtlantica:'mata-dia',cerrado:'cerrado-dia',caatinga:'cerrado-dia',
  pantanal:'pantanal-dia',pampa:'campo-dia',lavouras:'campo-dia',perenes:'campo-dia',agroflorestas:'mata-dia',
  pastagens:'campo-dia',quintal:'campo-dia'}
const ABERTOS=new Set(['pampa','lavouras','pastagens'])
const FLORESTAS=new Set(['amazonia','mataAtlantica','agroflorestas','perenes'])
const LOOPS=['amazonia-dia','mata-dia','cerrado-dia','pantanal-dia','campo-dia','noite','vento-leve','vento-forte',
  'folhas','garoa','chuva','temporal','agua']
export const MUSICAS={bossa:'Bossa',baiao:'Baião',choro:'Choro'}

export function criaSom({base='sons/'}={}){
  let ctx=null,mestre=null,web=true
  let ligado=false,volume=.8
  const buffers=new Map(),camadas=new Map()

  function abre(){
    if(ctx)return
    ctx=new (window.AudioContext||window.webkitAudioContext)()
    mestre=ctx.createGain();mestre.gain.value=volume
    mestre.connect(ctx.destination)
  }
  function carrega(nome){
    if(!buffers.has(nome))buffers.set(nome,fetch(base+nome+'.ogg')
      .then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()})
      .then(b=>ctx.decodeAudioData(b))
      .catch(()=>{web=false;return null}))
    return buffers.get(nome)
  }

  // Uma camada em loop: começa muda, num ponto aleatório, e segue o alvo.
  function camada(nome){
    if(camadas.has(nome))return camadas.get(nome)
    const c={alvo:0,atual:0,pronta:false}
    camadas.set(nome,c)
    carrega(nome).then(buf=>{
      if(buf){
        c.ganho=ctx.createGain();c.ganho.gain.value=0;c.ganho.connect(mestre)
        c.fonte=ctx.createBufferSource();c.fonte.buffer=buf;c.fonte.loop=true
        c.fonte.connect(c.ganho);c.fonte.start(0,Math.random()*buf.duration)
      }else{
        c.el=new Audio(base+nome+'.ogg');c.el.loop=true;c.el.volume=0
        if(ligado)c.el.play().catch(()=>{})
      }
      c.pronta=true
    })
    return c
  }
  function aplica(c,g){
    if(g===c.atual||(Math.abs(g-c.atual)<.004&&g!==0))return
    c.atual=g
    if(c.ganho)c.ganho.gain.setTargetAtTime(g,ctx.currentTime,.35)
    else if(c.el)c.el.volume=sat(g*volume)
  }

  function umaVez(nome,ganho,taxa=1){
    if(!ligado||!ctx)return
    carrega(nome).then(buf=>{
      if(!ligado)return
      if(buf){
        const g=ctx.createGain();g.gain.value=ganho;g.connect(mestre)
        const f=ctx.createBufferSource();f.buffer=buf;f.playbackRate.value=taxa
        f.connect(g);f.start()
        f.onended=()=>g.disconnect()
      }else{
        const el=new Audio(base+nome+'.ogg');el.volume=sat(ganho*volume);el.playbackRate=taxa
        el.play().catch(()=>{})
      }
    })
  }

  // Música: <audio> em streaming, com fade por quadro; vale também sem o ambiente.
  let musica=null,faixa=null
  function tocaMusica(id){
    faixa=id||null
    if(musica&&musica.dataset.id!==faixa){saindo.push(musica);musica=null}
    if(!faixa||musica)return
    const volta=saindo.findIndex(el=>el.dataset.id===faixa)
    if(volta>=0){musica=saindo.splice(volta,1)[0];return}
    musica=new Audio(base+'musica-'+faixa+'.mp3');musica.loop=true;musica.volume=0;musica.dataset.id=faixa
    musica.play().catch(()=>{})
  }
  const saindo=[]

  let trovaoEm=-1,passoAcc=0
  return {
    get ligado(){return ligado},
    get musica(){return faixa},
    get volume(){return volume},
    liga(v){
      ligado=!!v
      if(ligado){
        abre();ctx.resume()
        for(const c of camadas.values())if(c.el)c.el.play().catch(()=>{})
      }else{
        for(const c of camadas.values()){aplica(c,0);if(c.el)c.el.pause()}
        if(ctx)setTimeout(()=>{if(!ligado)ctx.suspend()},900)
      }
    },
    setVolume(v){
      volume=sat(v)
      if(mestre)mestre.gain.setTargetAtTime(volume,ctx.currentTime,.1)
      for(const c of camadas.values())if(c.el)c.el.volume=sat(c.atual*volume)
    },
    tocaMusica,
    // Chamado quando cai um raio: o trovão chega um pouco depois.
    relampago(){if(ligado)trovaoEm=.5+Math.random()*2.2},
    // Passos no modo Explorar: dist é o quanto a câmera andou no chão neste quadro.
    anda(dist,correndo,superficie){
      if(!ligado||dist<=0){passoAcc=Math.min(passoAcc,.3);return}
      passoAcc+=dist
      const passo=correndo?1.25:.78
      if(passoAcc>=passo){
        passoAcc-=passo
        umaVez('passos-'+superficie,correndo?.75:.55,.88+Math.random()*.24)
      }
    },
    superficie({grupo,seca,agua}){
      if(agua)return 'agua'
      return FLORESTAS.has(grupo)||seca>.45?'folhas':'terra'
    },
    // Uma vez por quadro, com o estado da cena.
    atualiza(dt,{grupo,dia,noite,chuva,vento,agua}){
      // Música: entra e sai devagar.
      if(musica){
        const v=musica.volume+(volume*.55-musica.volume)*Math.min(1,dt*1.5)
        musica.volume=sat(v)
      }
      for(let i=saindo.length-1;i>=0;i--){
        const el=saindo[i];el.volume=sat(el.volume-dt*.5)
        if(el.volume<=.01){el.pause();saindo.splice(i,1)}
      }
      if(!ligado||!ctx)return
      if(trovaoEm>0){
        trovaoEm-=dt
        if(trovaoEm<=0)umaVez(Math.random()<.55?'trovao-1':'trovao-2',.9,.9+Math.random()*.2)
      }
      const molhado=[0,.35,.75,1][chuva]
      const fundo=FUNDO_DIA[grupo]??'campo-dia'
      const arvores=ABERTOS.has(grupo)?.35:1
      const alvo={
        [fundo]:.6*dia*(1-.65*molhado),
        noite:.55*noite*(1-.6*molhado),
        'vento-leve':.38*sat(vento/.8)*(1-.4*molhado),
        'vento-forte':.55*sat((vento-.6)/.9)+(chuva===3?.3:0),
        folhas:.42*sat(vento/1.2)*arvores,
        garoa:chuva===1?.55:0,
        chuva:chuva===2?.7:0,
        temporal:chuva===3?.8:0,
        agua:agua?.42:0
      }
      for(const nome of LOOPS){
        const g=alvo[nome]??0
        if(g<=.001&&!camadas.has(nome))continue
        const c=camada(nome)
        if(c.pronta)aplica(c,g)
      }
    }
  }
}
