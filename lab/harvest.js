import * as T from 'three/webgpu'
import {createBiome,biomeProfiles,plantCatalog,random} from 'flora-brasil'

// Portrait shift uses frame width. On wide screens, rightExtent marks
// the rightmost fruit measured from the centre in units of frame height.
const view=(label,eye,target,lens,portraitLens,shift=0,rightExtent=0)=>
  ({label,eye,target,lens,portraitLens,shift,rightExtent})
const vegetables={
  summer:view('Tomatoes & peppers',[-.675,.712,1.21],[-.208,.605,.277],30,54,.164,.531),
  climbing:view('Climbing vines',[.641,1.34,.039],[.16,1.184,-1.13],45,82,.024,.513),
  squash:view('Pumpkins',[1.361,.767,2.911],[.722,.182,1.379],32,66,0,.605),
  greens:view('Cabbages',[-1.146,.709,2.039],[-1.535,.181,1.222],33,51,0),
  overhead:view('Whole bed',[.72,6.45,3.54],[0,.25,0],39)
}
const fruitGarden={
  patch:view('Strawberry patch',[-.505,.254,1.874],[-.373,.117,1.453],31.5,60,.014,.39),
  berries:view('Berry bushes',[.058,.855,1.206],[.044,.836,.377],34.8,68,.22),
  canes:view('Raspberries',[1.168,1.062,-.336],[1.273,1.009,-.771],31,49,-.16),
  figs:view('Figs',[-1.733,1.083,-.879],[-1.339,1.03,-1.133],32.9,54,.012,.416),
  overhead:view('Whole bed',[.31,6.73,3.89],[0,.39,0],39)
}
const rootBed={
  cross:view('Roots & tubers',[-.681,.301,2.638],[-.416,-.001,.659],30,60,-0.282),
  taproots:view('Carrots & beets',[-1.279,.104,1.598],[-1.158,-.047,.667],35,62,0.107),
  tubers:view('Potatoes',[.118,.211,1.583],[.267,-.088,.661],32,50,-0.024),
  sugar:view('Sugar beets',[1.698,.162,1.706],[1.485,-.014,.629],33,54,0.139),
  overhead:view('Whole bed',[.06,4.474,2.21],[0,.12,0],37)
}
function plot(key,title,focusViews,seed){
  const {height,length,rowSpacing,rows,maturity,cutaway}=biomeProfiles[key]
  const species=[...new Set(rows.flat())],views={}
  const distance=length*.98+rowSpacing*.41
  for(const [id,label,x,y,z,reach,elevation] of focusViews){
    views[id]=view(label,[x-.15*reach,y+elevation,z+reach],[x,y,z],34,56)
  }
  views.overhead=view('Whole bed',[.16,distance,distance*.68],[0,.24*height,0],39)
  return {title,species,views,...Object.values(views)[0],range:distance+7,shadow:length*.63,age:maturity,seed,cutaway}
}

export const harvestSites={
  saxonGarden:plot('saxonGarden','Saxon kitchen garden',[
    ['garden','Kitchen garden',-.17,.396,0,3.433,1.66],
    ['roots','Roots & parsley',.416,.041,.82,1.12,.154],
    ['kale','Cabbages',.49,.272,0,1.52,.823]
  ],618),
  bulbBed:plot('bulbBed','Alliums',[
    ['onion','Onion bulbs',.02,.089,.49,.864,.194],
    ['garlic','Garlic cloves',-1.11,.041,.49,.72,.106],
    ['leek','Leek fans',1.14,.238,.49,1.21,.351],
    ['chives','Chive flowers',.51,.324,0,.79,.51]
  ],265),
  turnipBed:plot('turnipBed','Turnips & radishes',[
    ['turnips','May turnips',-1.71,.031,.61,.873,.104],
    ['radishes','Radishes',-.48,-.01,.61,.875,.194],
    ['beets','Swedes & beets',1.35,.091,.61,1.49,.18]
  ],532),
  heritageRoots:plot('heritageRoots','Heritage roots',[
    ['skirret','Skirret roots',-.51,.063,.69,1.34,.174],
    ['parsnips','Parsnips',-1.63,.036,.69,1.14,.144],
    ['salsify','Black salsify',.58,.027,.69,1.07,.162],
    ['horseradish','Horseradish',1.64,.15,.69,1.41,.218]
  ],279),
  brassicas:plot('brassicas','Brassicas',[
    ['savoy','Savoy & red cabbage',-.61,.241,.78,1.63,.76],
    ['curds','Cauliflower',1.45,.31,.78,1.26,.94],
    ['sprouts','Brussels sprouts',-1.17,.469,-.78,1.226,.46],
    ['kale','Curly kale',1.09,.444,-.78,1.46,.81]
  ],778),
  leafBed:plot('leafBed','Garden greens',[
    ['chard','Chard & spinach',-.51,.217,.65,1.54,.681],
    ['orache','Garden orache',-1.11,.77,-.67,1.34,.49],
    ['henry','Good King Henry',1.14,.41,-.67,1.28,.52]
  ],98),
  saladBed:plot('saladBed','Salad rows',[
    ['lettuce','Butterhead lettuce',.04,.111,.47,.74,.36],
    ['endive','Curly endive',.74,.139,0,.81,.45],
    ['corn','Corn salad',-.83,.056,.47,.42,.21]
  ],458),
  potHerbs:plot('potHerbs','Kitchen herbs',[
    ['parsley','Parsley & chervil',-.52,.206,.65,1.12,.46],
    ['dill','Dill umbels',1.32,.831,.65,.904,.31],
    ['lovage','Lovage & coriander',.81,.778,-.55,1.95,.89]
  ],205),
  perennialBed:plot('perennialBed','Perennial vegetables',[
    ['stalks','Rhubarb stalks',.01,.389,1.26,2.185,.777],
    ['globe','Globe artichokes',.74,.824,0,1.514,.716],
    ['spears','Asparagus spears',-1.61,.269,1.26,1.08,.354]
  ],312),
  vegetables:{title:'Vegetable garden',species:['tomato','bellPepper','bean','cucumber','cabbage','pumpkin'],
    views:vegetables,...vegetables.summer,range:14,shadow:3.34,age:.835,seed:52},
  fruitGarden:{title:'Fruit garden',species:['strawberry','raspberry','gooseberry','blueberry','fig'],
    views:fruitGarden,...fruitGarden.patch,range:13,shadow:3.21,age:.909,seed:327},
  rootBed:{cutaway:true,title:'Root vegetables',species:['carrot','beetroot','potato','beet'],
    views:rootBed,...rootBed.cross,range:10.4,shadow:2.31,age:.734,seed:151}
}

const {smoothstep,lerp}=T.MathUtils
const tau=2*Math.PI

// One wrapping patch supplies both the albedo grain and the subtle relief.
// Work in linear light and let mipmaps remove grain under foreshortening.
function loam(){
  const n=384,rng=random(2684),data=new Uint8Array(n*n*4)
  const noise=Float32Array.from({length:4096},()=>rng()-.5)
  function sample(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const a=noise[(i&63)+64*(j&63)],b=noise[((i+1)&63)+64*(j&63)]
    const c=noise[(i&63)+64*((j+1)&63)],d=noise[((i+1)&63)+64*((j+1)&63)]
    return lerp(lerp(a,b,u),lerp(c,d,u),v)
  }
  // Aggregate sizes taper from broken lumps to fine grit. The rim is
  // part of the same height field as the albedo, with a thin dry crest.
  const relief=new Float32Array(n*n)
  for(const [count,size] of [[552,13.2],[3275,4.91],[7120,1.9]]){
    for(let i=0;i<count;i++){
      const x=rng()*n,y=rng()*n,r=size*(.34+.66*rng()**2)
      const length=r*(.45+.56*rng()),a=rng()*tau,c=Math.cos(a),s=Math.sin(a)
      const power=(.107+.181*rng())*(size<3?.69:1)
      const reach=r*1.25
      for(let j=Math.max(0,Math.floor(y-reach));j<=Math.min(y+reach,n-1);j++){
        for(let k=Math.max(0,Math.floor(x-reach));k<=Math.min(x+reach,n-1);k++){
          const dx=k-x,dy=j-y,u=(c*dx+s*dy)/r,v=(c*dy-s*dx)/length
          const d=u*u+v*v+.44*sample(k*.21,j*.21)+.117*u*v
          if(d>1.17)continue
          const h=power*(.921-.921*smoothstep(d,.09,1)-.37*smoothstep(d,.53,.98)+.37*smoothstep(d,1,1.17))
          relief[k+n*j]+=h
        }
      }
    }
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=4*(i+n*j)
    const broad=sample(i/61,j/61)+.765*sample(i/26,j/26)
    const grain=sample(i/6,j/6)*.423+sample(i/3,j/3)*.51+sample(i/2,j/2)*.34
    const ridge=relief[k/4],v=Math.min(1,Math.max(.063,
      .49+.246*broad+.301*grain+.254*sample(i,j)+.964*ridge))
    data[k]=v*255;data[k+1]=Math.min(255,v*(235-grain*24+32*ridge))
    data[k+2]=Math.min(255,v*(213-grain*31+54*ridge));data[k+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}

// The vertical face curves back under a thin lip of soil. Its top ring
// shares the last vertices of the surface, just in front of the crowns.
function earth(plan,ground,cut){
  const n=cut?186:105,m=cut?56:60,face=cut?36:0,depth=plan.rowSpacing
  const p=[],uv=[],colors=[],index=[]
  const color=new T.Color(),mulch=new T.Color(0x80563b),dry=new T.Color(0xbc925f)
  const turf=new T.Color(0x5d7237),sub=new T.Color(0x734834)
  const span=plan.length*.5
  const last=depth-.022
  const shade=[]
  for(const [name,list] of Object.entries(plan.roots)){
    const radius=Math.min(.616,plantCatalog[name].height*.332+.056)
    for(const root of list)shade.push({...root,inverse:1/(radius*radius)})
  }
  const stretch=u=>u+Math.sign(u)*Math.max(0,Math.abs(u)-.74)**3*64
  for(let j=0;j<=m+face;j++){
    const t=j>m?(j-m)/face:0
    for(let i=0;i<=n;i++){
      const x=stretch(2*i/n-1)*(span+1.12)
      let z=cut?last-stretch(Math.max(0,1-j/m))*depth*3.86:stretch(j*2/m-1)*depth*3.39
      const w=.63*Math.sin(x*11.18-z*5.61)+.37*Math.sin(x*16.89+z*9.39)
      const rough=.01*Math.sin(32.83*x+13.57*z)*Math.cos(29.13*z-31.71*x)
      let y=ground(x,z)
      // Expose an irregular lip of topsoil without moving the crowns.
      if(cut){
        const edgeRough=.0062*Math.sin(61.72*x)+.0041*Math.sin(132.9*x+1.66)
        const lip=smoothstep(j,m-2,m)
        y+=edgeRough*lip
        z+=lip*(.012*w+.65*edgeRough)
      }
      if(j<=m){
        const edge=Math.max(Math.abs(x)-span,Math.abs(z)-depth-.23)
        const crest=Math.cos(tau*z/depth)*.5+.5
        let shadow=0
        for(const root of shade){
          const d=((x-root.x)**2+(z-root.z)**2)*root.inverse
          if(d<1)shadow=Math.max(shadow,(1-d)**2)
        }
        color.copy(dry).lerp(mulch,.14+.86*crest)
          .lerp(turf,smoothstep(edge+w*.151,.10,.53))
          .multiplyScalar((1+w*.089+rough*8)*(.894-.076*crest)*(1-shadow*.603))
      }else{
        const grain=Math.cos(x*16.57+t*32.43)*Math.sin(38.91*x-t*14.43)
        const layers=.45+.28*Math.sin(t*84+x*3.4+w*2.7)+.27*Math.cos(t*217-x*4)
        y-=t*(.804+.021*w)+Math.max(0,t-.65)**2*4.6
        // Tuck the back of the cut just behind the roots. A shallower
        // pocket keeps the vegetable and its soft cast shadow together.
        const bowl=.061+.022*w+.009*grain+.029*Math.cos(21.3*x+6.46*t)
        const shelf=smoothstep(t,0,.059)
        z-=shelf*bowl+t*.119
        z+=Math.max(0,t-.704)**2*218
        const seam=.53+.47*smoothstep(t+.015*w,.04,.16)
        color.copy(mulch).lerp(sub,.51+.42*layers).lerp(dry,smoothstep(t+w*.048,.237,.614)*.57)
          .multiplyScalar(seam*(.855+.219*grain+.123*w)*(1-.945*smoothstep(t,.243,.709)))
      }
      p.push(x,y,z);uv.push(x*1.63,(j>m?last+t*1.04+Math.max(0,t-.704)**2*218:z)*1.63)
      colors.push(color.r,color.g,color.b)
      if(j&&i){
        const a=i+j*(n+1)
        index.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
      }
    }
  }
  // A sparse layer of straw under the strawberries gives a low camera
  // a sense of scale. Bake it into the soil mesh and share its material.
  if(plan.biome==='fruitGarden'){
    const rng=random(plan.seed+1023)
    const straw=new T.Color(),stalk=new T.Color(0xd0a76a)
    for(let i=0;i<1370;i++){
      const x=plan.length*(rng()-.5),z=depth+(rng()-.5)*.81
      const angle=tau*rng(),c=Math.cos(angle),s=Math.sin(angle)
      const width=.0012+.0029*rng(),run=.014+.052*rng()
      const v=p.length/3,lean=.005*(rng()-.5)
      straw.copy(mulch).lerp(stalk,rng()*.887).multiplyScalar(.656+.476*rng())
      for(let j=0;j<=2;j++){
        const a=x+c*run*j*.5,b=z+s*run*j*.5
        const rise=ground(a,b)+.0023+(j===1?.0032+lean:0)
        for(const sign of [-1,1]){
          const offset=sign*width*(j===0?.37:1)
          p.push(a-s*offset,rise+.0011*sign,b+c*offset)
          colors.push(straw.r,straw.g,straw.b)
          uv.push(a*1.63-s*offset,b*1.63+c*offset)
        }
      }
      index.push(v,v+1,v+2,v+2,v+1,v+3,v+2,v+3,v+4,v+4,v+3,v+5)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  const map=loam()
  const surface=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00226,vertexColors:true,
    side:T.DoubleSide,roughness:.976})
  const mesh=new T.Mesh(geo,surface)
  mesh.receiveShadow=true
  return mesh
}

function poles(plan,ground){
  const supports=[]
  for(const [species,roots] of Object.entries(plan.roots)){
    const {profile,height}=plantCatalog[species]
    if(!profile.pole)continue
    for(const root of roots){
      const base=ground(root.x,root.z)
      supports.push({root,radius:profile.pole,foot:base-.08,tip:base+height*root.scale+.052})
    }
  }
  if(!supports.length)return
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(.82,1,1,8,1,false),
    new T.MeshStandardMaterial({color:0xb38b57,roughness:.89}),supports.length)
  for(const [i,{root,radius,foot,tip}] of supports.entries()){
    const matrix=new T.Matrix4().makeScale(radius,tip-foot,radius)
    mesh.setMatrixAt(i,matrix.setPosition(root.x,.5*(foot+tip),root.z))
  }
  mesh.receiveShadow=true
  return mesh
}

export function buildHarvest(biome,options={}){
  const source=harvestSites[biome],cut=source.cutaway&&(options.underground??true)
  const {age=source.age,quality=1,seed=source.seed,season,growth,fruit}=options
  const d=biomeProfiles[biome].rowSpacing,half=biomeProfiles[biome].length*.5
  function ground(x,z){
    const edge=Math.max(Math.abs(x)-half,Math.abs(z)-d-.21)
    const bed=1-smoothstep(edge,.05,.51)
    const runner=biome==='fruitGarden'&&z>.76
    const ridge=runner||biome==='vegetables'&&z>.66&&x>0?.994:.5+.5*Math.cos(tau*z/d)
    return -.087+(.037+.067*ridge)*bed+(runner?.004:.013)*Math.cos(4.29*x+2.01*z)+
      .004*Math.sin(16.13*x-6.89*z)+(.53+.29*Math.sin(x*1.54+z*.37))*smoothstep(edge,.5,4)
  }
  const world=createBiome({biome,seed,quality,maturity:age,season,growth,fruit,
    heightAt:ground,underground:cut,castShadow:quality===1})
  const group=new T.Group()
  group.add(world.group)
  const floor=earth(world.plan,ground,cut),stakes=poles(world.plan,ground)
  group.add(floor)
  if(stakes){stakes.castShadow=quality===1;group.add(stakes)}
  // Test a small set of crown volumes only on a tap. The wind moves
  // thousands of vertices in the shader, so no geometry readback is needed.
  function plantAt(ray){
    const base=new T.Vector3(),top=new T.Vector3(),hit=new T.Vector3()
    let score=Infinity,best
    for(const [name,list] of Object.entries(world.plan.roots)){
      const {height,profile}=plantCatalog[name]
      for(const [index,root] of list.entries()){
        const {x,z,scale}=root,y=ground(x,z)
        const h=height*scale
        const reach=name==='pumpkin'?.73:profile.pole?.319:Math.min(.653,(profile.spacing??.45)*.55)
        const radius=scale*reach
        base.set(x,y+(cut&&z>d*.5?-.204:.12*h),z)
        top.set(x,y+h*.892,z)
        const distance=ray.distanceSqToSegment(base,top,hit)
        if(distance>radius*radius)continue
        // Inside a neighbouring crown, reject its rim if the stem is
        // more than 45 degrees off the tap direction.
        const along=ray.origin.distanceToSquared(hit)
        if(distance>=along)continue
        const cost=Math.sqrt(along)+.56*distance/(radius*radius)
        if(cost<score){score=cost;best={name,index}}
      }
    }
    return best
  }
  return {group,plantAt,plan:world.plan,update:world.update,setGrowth:world.setGrowth,setConditions:world.setConditions,
    setFruitAt:world.setFruitAt,setAge:maturity=>world.setConditions({maturity}),
    dispose(){
      group.removeFromParent()
      world.dispose()
      for(const obj of [floor,stakes])if(obj){
        obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose()
        obj.dispose?.()
      }
      group.clear()
    }}
}
