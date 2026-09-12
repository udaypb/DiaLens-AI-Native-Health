import * as THREE from 'three';

/** An isolated ID scene uses the same vertex deformation as the visible anatomy.
 * No patient data, live materials, layer visibility or camera state are mutated. */
export function createAnatomyPicker(renderer:THREE.WebGLRenderer,patch:(material:THREE.MeshBasicMaterial)=>void){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
 // The window widens in steps: an exact hit in the smallest window always wins, while
 // intricate thin pieces (vessels, nerves, cusps) stay clickable a few pixels off.
 const windows=[7,15,27],size=windows[windows.length-1];
 const target=new THREE.WebGLRenderTarget(size,size,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
 target.texture.colorSpace=THREE.NoColorSpace;
 const pixels=new Uint8Array(size*size*4),proxies=new Map<THREE.Mesh,{mesh:THREE.Mesh;normal:THREE.MeshBasicMaterial;morphed:THREE.MeshBasicMaterial}>();
 const color=new THREE.Color();
 return {
  pick(meshes:THREE.Mesh[],source:THREE.PerspectiveCamera,x:number,y:number,width:number,height:number,morph:boolean){
   const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();renderer.getClearColor(color);
   for(const proxy of proxies.values())proxy.mesh.visible=false;
   meshes.forEach((original,index)=>{
    let proxy=proxies.get(original);
    if(!proxy){
     const normal=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false,blending:THREE.NoBlending});
     const morphed=normal.clone();patch(morphed);
     const mesh=new THREE.Mesh(original.geometry,normal);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
     proxy={mesh,normal,morphed};proxies.set(original,proxy);scene.add(mesh);
    }
    const id=index+1,material=morph?proxy.morphed:proxy.normal;
    material.color.setRGB((id&255)/255,((id>>8)&255)/255,((id>>16)&255)/255);
    original.updateWorldMatrix(true,false);proxy.mesh.matrix.copy(original.matrixWorld);proxy.mesh.material=material;proxy.mesh.visible=true;
   });
   camera.copy(source);
   try{
    if(!meshes.length)return undefined;
    renderer.setRenderTarget(target);renderer.setClearColor(0,0);
    for(const window of windows){
     const half=(window-1)/2,scale=size/window;
     camera.setViewOffset(width,height,Math.round(x)-half,Math.round(y)-half,window,window);
     renderer.clear();renderer.render(scene,camera);
     renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
     let best:THREE.Mesh|undefined,distance=Infinity;
     for(let py=0;py<size;py++)for(let px=0;px<size;px++){
      const offset=(py*size+px)*4,id=pixels[offset]+(pixels[offset+1]<<8)+(pixels[offset+2]<<16);
      if(!id||id>meshes.length)continue;
      const d=((px+.5)/scale-(half+.5))**2+((py+.5)/scale-(half+.5))**2;
      if(d<distance){best=meshes[id-1];distance=d;}
     }
     if(best)return best;
    }
    return undefined;
   }finally{renderer.setRenderTarget(previous);renderer.setClearColor(color,alpha);}
  },
  dispose(){target.dispose();for(const p of proxies.values()){p.normal.dispose();p.morphed.dispose();}proxies.clear();scene.clear();}
 };
}
