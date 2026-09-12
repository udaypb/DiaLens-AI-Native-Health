// Picking must never write to the scene. In particular, hidden organ groups stay hidden.
type PickNode={visible:boolean;parent:PickNode|null;userData:{system?:string}};
export function pickableMeshes<T extends PickNode>(meshes:readonly T[],organFocused:boolean):T[]{
 return meshes.filter(mesh=>{
  if(!organFocused&&mesh.userData.system==='integumentary')return false;
  for(let node:PickNode|null=mesh;node;node=node.parent)if(!node.visible)return false;
  return true;
 });
}
export function organCameraDistance(radius:number,verticalFov:number,aspect:number):number{
 const vertical=verticalFov*Math.PI/360;
 const limitingAngle=Math.atan(Math.tan(vertical)*Math.min(1,Math.max(.1,aspect)));
 return Math.max(.08,radius/Math.sin(limitingAngle)*1.15);
}

/** Bind once to geometry; camera movement and later augmentation must not rebind a tag. */
export function stableStructureAnchor<T extends {radius:number}>(samples:readonly T[],existing?:T):T|undefined{
 return existing ?? samples.reduce<T|undefined>((best,sample)=>!best||sample.radius>best.radius?sample:best,undefined);
}

/** Fit the complete reference body, including a margin for its deformation. */
export function fullBodyCameraDistance(verticalFov:number,aspect:number):number{
 const tangent=Math.tan(verticalFov*Math.PI/360);
 return Math.max(.98/tangent,.48/(tangent*Math.max(.1,aspect)))*1.16+.22;
}
