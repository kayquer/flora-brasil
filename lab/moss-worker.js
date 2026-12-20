import {mossHabitat} from './moss-habitats.js'

// The implicit demo surfaces are computed off the UI thread. Only typed
// arrays cross the boundary. No renderer or canvas is needed here.
self.onmessage=({data:{site,seed}})=>{
  try{
    const result=mossHabitat(site,seed)
    self.postMessage(result,Object.values(result).map(a=>a.buffer))
  }catch(error){self.postMessage({error:error.message})}
}
