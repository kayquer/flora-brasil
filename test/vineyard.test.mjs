import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group,OrthographicCamera,PerspectiveCamera} from 'three/webgpu'
import {createVineyard,vineyardProfile,vineyardLayout} from '../src/vineyard.js'
import {createGrassWind} from '../src/foliage.js'

const styles=['arch','y','lyre']
const close=(a,b)=>Math.abs(a-b)<1e-5
function overhead(){
  const c=new OrthographicCamera(-12,12,12,-12,.01,90)
  c.up.set(0,0,-1)
  c.position.set(0,15,0)
  c.lookAt(0,0,0)
  return c
}
function records(mesh){
  if(!mesh.visible)return []
  const g=mesh.geometry,{root}=g.attributes
  assert.ok(g.instanceCount>0&&g.instanceCount<=root.count)
  return Array.from({length:g.instanceCount},(_,i)=>{
    const anchor=new Vector3().fromBufferAttribute(root,i)
    assert.ok(g.boundingBox.containsPoint(anchor)&&g.boundingSphere.containsPoint(anchor))
    return [...root.array.subarray(i*12,i*12+12)]
  })
}
function plants(plot){
  return plot.group.children.slice(2).flatMap(records).sort((a,b)=>a[0]-b[0]||a[2]-b[2])
}
function points(g,kind,field='position'){
  const {spur}=g.attributes,p=[]
  for(let i=0;i<spur.count;i++){
    if(spur.getW(i)===kind)p.push(new Vector3().fromBufferAttribute(g.attributes[field],i))
  }
  return p
}

test('one cane over two wires, a longitudinal fork and a transverse lyre have distinct geometry',()=>{
  assert.ok(Object.isFrozen(vineyardProfile))
  for(const training of styles){
    const plot=createVineyard({training})
    const [post,wire,...vines]=plot.group.children
    const width=Math.max(...points(post.geometry,5).map(p=>p.x))
    assert.ok(training==='lyre'?width>.64:width<.06)
    const wires=points(wire.geometry,8)
    const support=(x,y)=>wires.some(p=>Math.abs(p.x-x)<.005&&Math.abs(p.y-y)<.005)
    for(const {geometry:g} of vines){
      const branches=points(g,6),spurs=points(g,1,'spur')
      const berries=points(g,3)
      assert.ok(berries.length>90&&points(g,2).length>480)
      if(training==='arch'){
        assert.ok(support(.081,.70)&&support(0,.947))
        assert.ok(branches.some(p=>p.z>.85&&p.y<.70)&&branches.some(p=>p.y>.96))
        assert.ok(spurs.every(p=>p.z>0&&Math.abs(p.x)<.03))
      }else if(training==='y'){
        assert.ok(support(.081,.70)&&support(0,.92))
        assert.ok(branches.some(p=>p.y<.55)&&branches.every(p=>Math.abs(p.x)<.06))
        for(const s of [-1,1]){
          assert.ok(spurs.some(p=>p.z*s>.45&&p.y>.73))
          assert.ok(branches.some(p=>p.z*s>.56&&p.y<.70))
          assert.ok(berries.some(p=>s*p.z>.20))
        }
      }else{
        assert.ok(branches.some(p=>p.y<.47))
        for(const s of [-1,1]){
          assert.ok(support(.35*s,.70)&&support(s*(.35+.87*Math.tan(Math.PI/10)),1.57))
          assert.ok(spurs.some(p=>p.x*s>.33)&&berries.some(p=>p.x*s>.39))
          assert.ok(points(g,1).some(p=>s*p.x>.58&&p.y>1.5))
        }
      }
    }
    plot.dispose()
  }
})

test('stocks have a rooted shank, asymmetric swollen head and distinct bevelled pruning cuts',()=>{
  for(const training of styles){
    const plot=createVineyard({training}),height=vineyardLayout({training}).headHeight
    const cuts=new Set()
    for(const {geometry:g} of plot.group.children.slice(2)){
      const stock=points(g,0),faces=points(g,10),spurs=points(g,9)
      assert.ok(stock.some(p=>p.y<-.02)&&spurs.length&&faces.length)
      assert.ok(faces.some(p=>p.y>height+.035))
      assert.ok(spurs.some(p=>p.z>.085))
      const girth=region=>{
        const values=stock.filter(region).map(p=>p.x)
        return Math.max(...values)-Math.min(...values)
      }
      const shaft=girth(p=>p.y>height*.20&&p.y<height*.3)
      const crown=girth(p=>p.y>.85*height)
      assert.ok(shaft>.034&&crown>shaft*1.34)
      if(g.index.count>60000)cuts.add(faces.length)
    }
    assert.ok(cuts.size>1)
    plot.dispose()
  }
})

test('double arches turn smoothly over the wire and return to the lower tie on both sides',()=>{
  const plot=createVineyard({training:'y'})
  const {spacing,span,vinesPerBay,postHeight}=plot.layout
  assert.ok(close(spacing,1.40)&&vinesPerBay===3&&close(span,4.20))
  const posts=points(plot.group.children[0].geometry,5)
  assert.ok(close(Math.min(...posts.map(p=>p.y)),-.70))
  assert.ok(close(Math.max(...posts.map(p=>p.y)),postHeight)&&close(postHeight,1.80))
  const crests=[]
  for(const {geometry:g} of plot.group.children.slice(2)){
    const wood=points(g,6),stride=wood.length/38
    assert.ok(stride===8||stride===5)
    // Each closed tube has one duplicate at the UV seam. Average the
    // unique vertices to recover the actual centreline from each LOD.
    for(let arm=0;arm<2;arm++){
      const side=arm===0?-1:1,axis=[]
      for(let j=0;j<18;j++){
        const point=new Vector3()
        for(let k=0;k<stride-1;k++)point.add(wood[(arm*19+j)*stride+k])
        axis.push(point.divideScalar(stride-1))
      }
      assert.ok(close(axis[0].y,.54)&&close(axis[0].z,0))
      assert.ok(close(axis[8].y,.933)&&Math.abs(axis[8].z)>.29)
      assert.ok(close(axis[16].y,.70)&&close(axis[16].z,.60*side))
      assert.ok(axis.at(-1).y<.69)
      crests.push(Math.abs(axis[8].z))
      let length=0
      for(let j=1;j<axis.length;j++){
        const d=axis[j].clone().sub(axis[j-1])
        assert.ok(d.z*side>0&&d.y*(j<=8?1:-1)>0)
        length+=d.length()
        if(j>1)assert.ok(d.angleTo(axis[j-1].clone().sub(axis[j-2]))<Math.PI/7)
      }
      assert.ok(length>.89&&length<1)
    }
  }
  assert.ok(Math.max(...crests)-Math.min(...crests)>.035)
  plot.dispose()
})

test('neighbouring canes and end ties clear each other and the posts across a sloping row',()=>{
  for(const [density,seed] of [[1,713],[1.4,91],[.75,144],[.35,99],[1.1,701]]){
    const plot=createVineyard({training:'y',seed,density,extent:9.1,jitter:1,
      heightAt:(x,z)=>.16*Math.sin(.53*z)+.045*x})
    plot.update(overhead(),0)
    const {spacing,span}=plot.layout
    const [posts,wires,...meshes]=plot.group.children
    const rows=new Map(),lengths=records(wires)
    for(const mesh of meshes){
      const arms=points(mesh.geometry,6)
      const left=-Math.min(...arms.map(p=>p.z)),right=Math.max(...arms.map(p=>p.z))
      for(const [x,,z,,,,,back,,,,ahead] of records(mesh)){
        if(!rows.has(x))rows.set(x,[])
        rows.get(x).push({z,lo:z-left*back,hi:z+right*ahead})
      }
    }
    let count=0
    const stakes=records(posts)
    for(const [x,row] of rows){
      row.sort((a,b)=>a.z-b.z)
      const bays=lengths.filter(a=>close(a[0],x))
      assert.ok(bays.every(a=>a[3]<=span+.0001))
      for(let i=0;i<row.length;i++){
        const {z,lo,hi}=row[i]
        assert.ok(bays.some(([, ,origin,length])=>lo>origin+.11&&hi<origin+length-.11))
        for(const [px,,pz] of stakes)if(Math.abs(px-x)<.05){
          assert.ok(pz+.045<lo-.059||pz-.045>hi+.059)
        }
        if(i){
          const prev=row[i-1]
          assert.ok(Math.abs((z-prev.z)-spacing)<.070)
          assert.ok(lo-prev.hi>.17,'a gap remains between both full cane meshes')
          count++
        }
      }
    }
    assert.ok(count>0)
    plot.dispose()
  }
})

test('all template triangles are finite with consistent winding and bounded cost',()=>{
  for(const training of styles){
    const plot=createVineyard({training})
    const a=new Vector3(),b=a.clone(),c=a.clone(),n=a.clone(),w=a.clone()
    for(const {geometry:{index,attributes:{position:p,normal}}} of plot.group.children){
      assert.ok(p.array.every(Number.isFinite))
      assert.ok(index.count<=3*48000)
      for(let i=0;i<p.count;i++)assert.ok(close(n.fromBufferAttribute(normal,i).length(),1))
      for(let i=0;i<index.count;i+=3){
        const j=index.getX(i),k=index.getX(i+1),l=index.getX(i+2)
        a.fromBufferAttribute(p,j)
        b.fromBufferAttribute(p,k).sub(a)
        c.fromBufferAttribute(p,l).sub(a)
        n.fromBufferAttribute(normal,j).add(w.fromBufferAttribute(normal,k)).add(w.fromBufferAttribute(normal,l))
        assert.ok(b.cross(c).dot(n)>0,'inverted or degenerate face')
      }
    }
    plot.dispose()
  }
})

test('terrain samples own each foot, each post, and the grade under each trained vine',()=>{
  const heightAt=(x,z)=>.054*x+.17*Math.sin(z*.82)
  for(const training of styles){
    const plot=createVineyard({training,heightAt,extent:6.6,jitter:0,variation:0,
      heightScaleAt:(x,z)=>z<0?1.2:1,windExposureAt:x=>x>0?.25:1})
    plot.update(overhead(),0)
    const [posts,wires]=plot.group.children.map(records)
    const seen=new Set()
    for(const [x,y,z] of posts){
      assert.ok(close(y,heightAt(x,z)))
      assert.ok(!seen.has(x+','+z))
      seen.add(x+','+z)
    }
    for(const [x,y,z,length,dy] of wires){
      for(const [end,level] of [[z,y],[z+length,y+dy]]){
        assert.ok(posts.some(([px,py,pz])=>Math.abs(px-x)<.05&&close(level,py)&&close(end,pz)))
      }
    }
    const rows=training==='lyre'?4:6,pitch=training==='lyre'?3.2:2.25
    const all=plants(plot)
    assert.equal(all.length,rows*(training==='y'?8:12))
    assert.equal(seen.size,rows*5)
    for(const [x,y,z,size,grade,slope,,,wind] of all){
      assert.ok(close(y,heightAt(x,z)))
      assert.ok(close(size,z<0?1.2:1)&&wind===(x>0?.25:1))
      assert.ok(close((x/pitch-.5)%1,0))
      const [wx,wy,wz,length,dy]=wires.find(([wx,,wz,l])=>close(x,wx)&&z>wz&&z<wz+l)
      assert.ok(close(wx,x)&&close(wy+(z-wz)*slope,y+grade)&&close(slope,dy/length))
      assert.ok(z-wz>.20,'the head needs clearance from the first trellis post')
    }
    plot.dispose()
  }
})

test('uniform changes keep instances stable, omit unformed organs and preserve dormant wood',()=>{
  const plot=createVineyard(),camera=overhead(),wind=createGrassWind(.8,.3)
  plot.update(camera,0)
  const versions=()=>plot.group.children.map(m=>m.geometry.attributes.root.data.version)
  const initial=versions(),before=plants(plot)
  for(const stage of [0,.38,.72,1]){
    plot.setGrowth(stage)
    plot.setConditions({maturity:stage,drought:1-stage,wetness:stage*.33})
    plot.update(camera,stage,wind.advance(.03,.25,-.6),{x:1.2,z:0,strength:.8},'surface')
    assert.deepEqual(initial,versions())
    assert.deepEqual(before,plants(plot))
    for(const {geometry:g} of plot.group.children.slice(2)){
      const [wood,leaves,fruit]=g.userData.ranges
      assert.ok(wood>0&&wood<leaves&&leaves<fruit&&fruit===g.index.count)
      assert.equal(g.drawRange.count,stage===0?wood:stage<.43?leaves:fruit)
    }
  }
  plot.dispose()
})

test('streaming returns the same plants under a transformed parent and releases every batch',()=>{
  const camera=overhead(),rig=new Group()
  const plot=createVineyard({training:'y',extent:500,distance:11,heightAt:(x,z)=>x*.003+z*.01,
    densityAt:(x,z)=>x<-.65&&z>0?0:1})
  rig.add(camera,plot.group)
  plot.update(camera,0)
  const initial=plants(plot)
  assert.ok(initial.length>80&&initial.every(([x,,z])=>x>-.65||z<=0))
  rig.position.set(32,3,-74)
  rig.rotation.y=.78
  rig.scale.setScalar(1.37)
  // Orthographic cameras strip parent scale from the view matrix.
  camera.zoom=1/rig.scale.x
  camera.updateProjectionMatrix()
  plot.setHeight(2.2)
  for(let i=1;i<=12;i++){
    camera.position.set(15*i,15,-9*i)
    plot.update(camera,i)
  }
  camera.position.set(0,15,0)
  plot.update(camera,14)
  const restored=plants(plot)
  assert.equal(restored.length,initial.length)
  assert.deepEqual(restored,initial)
  let freed=0
  for(const m of plot.group.children)m.geometry.addEventListener('dispose',()=>freed++)
  plot.dispose()
  plot.dispose()
  plot.update(camera,15)
  assert.equal(freed,11)
  assert.equal(plot.group.parent,null)
  assert.equal(plot.group.children.length,0)
})

test('field views have bounded draws and fewer triangles on the lower tier',()=>{
  for(const training of styles){
    const camera=new PerspectiveCamera(54,16/9,.025,110)
    camera.position.set(0,1.10,1.6)
    camera.lookAt(0,1.12,-4)
    let budget=500000
    for(const quality of [1,0]){
      const plot=createVineyard({training,quality})
      plot.update(camera,0)
      const meshes=plot.group.children.filter(m=>m.visible)
      const count=meshes.reduce((sum,{geometry:g})=>sum+g.drawRange.count*g.instanceCount/3,0)
      assert.ok(meshes.length<=11&&count>0&&count<budget)
      budget=count
      plot.dispose()
    }
  }
})

test('invalid layouts and callbacks fail clearly, masked bays leave no supports',()=>{
  for(const options of [{training:'other'},{rowSpacing:0},{density:0},{extent:NaN},{jitter:2},
    {heightAt:2},{variation:-.1},{growth:1.5},{windDirection:[0,0]}]){
    assert.throws(()=>createVineyard(options))
  }
  const plot=createVineyard({densityAt:()=>0})
  plot.update(overhead(),0)
  assert.ok(plot.group.children.every(m=>!m.visible))
  assert.throws(()=>plot.setGrowth(-1))
  assert.throws(()=>plot.setConditions({maturity:1.2}))
  assert.throws(()=>plot.setHeight(0))
  plot.dispose()
})
