'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {gunzipSync} from 'fflate';
import {createAnatomyPicker} from '@/lib/anatomy-picker';
import {pickableMeshes,organCameraDistance,stableStructureAnchor,fullBodyCameraDistance,localizedSelectionRadius} from '@/lib/anatomy-render';
import {organContexts} from '@/lib/organ-detail';
import {createOrganPhysicalMaterial,updateOrganPulse} from '@/lib/organ-materials';
import {loadOrganGlb,disposeOrganAssets} from '@/lib/organ-assets';
import {metrics,systems} from '@/lib/health';
import {filterStructures,organById,organParts,organs,statusColor,statusLabel,structureSearchText,type OrganId,type OrganStatus,type Signal} from '@/lib/organ';
type AtlasFile={system:string;url:string;bytes:number};
type AtlasPart={name:string;system:string;bounds:[[number,number,number],[number,number,number]];positions:number;normals:number;indices:number;vertexCount:number;indexCount:number};
type AtlasCatalog={parts:AtlasPart[];files:AtlasFile[]};
type Morph={bulk:number;posture:number;muscle:number;knee:number};
type Tone={status:OrganStatus;score?:number;freshness?:number};
type Props={showTags:boolean;visible:string[];selected:string;part:string;covered:string[];explode:number;rotate:boolean;view:string;sex:'male'|'female';organ:string;tones:Record<string,Tone>;signals:Signal[];morph:Morph;partsHidden:string[];hoverPart:string;onPinPart:(id:string)=>void;onHoverPart:(id:string)=>void;onSelect:(system:string,name?:string)=>void;onOrgan:(organ:string)=>void;onReveal:(system:string)=>void;onSignal:(metric:string)=>void};
type GroupSample={mesh:THREE.Mesh;center:THREE.Vector3;radius:number};
type GroupAcc={sum:THREE.Vector3;offset:THREE.Vector3;n:number;radius:number;samples:GroupSample[];anchor?:GroupSample};
export default function Body(props:Props){
 const host=useRef<HTMLDivElement>(null),live=useRef(props),api=useRef<{update:()=>void;camera:(s:string)=>void;focus:(s:string)=>void}|null>(null);useLayoutEffect(()=>{live.current=props});
 const structureLines=useRef(new Map<string,SVGLineElement>());
 const structureEls=useRef(new Map<string,HTMLButtonElement>());
 const labelEls=useRef(new Map<string,HTMLElement>()),lineEls=useRef(new Map<string,SVGLineElement>()),emptyEl=useRef<HTMLDivElement>(null),labelHover=useRef(new Set<string>()),partLabelEl=useRef<HTMLDivElement>(null),partLineEl=useRef<SVGLineElement>(null),hoverLabelEl=useRef<HTMLDivElement>(null),hoverLineEl=useRef<SVGLineElement>(null);
 const [status,setStatus]=useState('Loading anatomy...'),[failed,setFailed]=useState(false),[progress,setProgress]=useState(0),[retry,setRetry]=useState(0);
 const [structures,setStructures]=useState<{id:string;name:string;system:string;searchText:string}[]>([]),[query,setQuery]=useState(''),[selectedId,setSelectedId]=useState(''),[finderOpen,setFinderOpen]=useState(false);
 const selectStructure=useRef<(id:string)=>void>(()=>{});
 const finderRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!finderOpen)return;const onDown=(e:PointerEvent)=>{if(finderRef.current&&!finderRef.current.contains(e.target as Node))setFinderOpen(false)};document.addEventListener('pointerdown',onDown);return()=>document.removeEventListener('pointerdown',onDown)},[finderOpen]);
 useEffect(()=>{api.current?.update()},[props.visible,props.selected,props.part,props.explode,props.covered,props.organ,props.sex,props.tones,props.signals,props.partsHidden,props.hoverPart]);
 useEffect(()=>{api.current?.camera(props.view)},[props.view]);
 useEffect(()=>{api.current?.focus(props.organ)},[props.organ]);
 useEffect(()=>{
  const el=host.current!;let disposed=false,frame=0;const abort=new AbortController();let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});if(!renderer.getContext())throw Error('WebGL is unavailable in this browser');}catch{queueMicrotask(()=>{if(!disposed){setFailed(true);setStatus('3D unavailable in this browser. Explore every system with the controls.')}});return()=>{disposed=true};}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0x000000,0);el.insertBefore(renderer.domElement,el.firstChild);renderer.domElement.setAttribute('aria-label','3D anatomy. Drag to orbit, right-drag or two-finger drag to pan, pinch or scroll to zoom. Tap a structure to inspect it.');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.01,100);camera.position.set(.34,.94,3.4);
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.85,0);controls.enableDamping=true;controls.minDistance=.35;controls.maxDistance=5;controls.enablePan=true;controls.screenSpacePanning=true;controls.panSpeed=.8;controls.autoRotateSpeed=.55;
  scene.add(new THREE.HemisphereLight(0xffffff,0xa7a29a,2.6));const light=new THREE.DirectionalLight(0xfff8ed,2.6);light.position.set(2,3,4);scene.add(light);scene.add(light.target);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.00001;light.shadow.normalBias=.00015;const rim=new THREE.DirectionalLight(0xe1efff,1.5);rim.position.set(-2,1,-2);scene.add(rim);
  // Studio image-based lighting + filmic tone mapping: makes physical organ materials read as moist, solid tissue.
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;room.dispose();pmrem.dispose();
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const groups=new Map<string,THREE.Group>(),picks:THREE.Mesh[]=[],geometries:THREE.BufferGeometry[]=[];const materials:THREE.Material[]=[];
  const baseMaterials=new Map<string,THREE.MeshStandardMaterial>(),organMats=new Map<string,THREE.MeshStandardMaterial>();
  const meshOrgan=new Map<THREE.Mesh,string>(),organSpace=new Map<string,{center:THREE.Vector3;radius:number}>();
  const partOf=new Map<THREE.Mesh,string[]>(),groupAcc=new Map<string,GroupAcc>();
  const uniforms={uBulk:{value:.3},uPosture:{value:.2},uMuscle:{value:.55},uKnee:{value:.15},uFeminine:{value:0}};
  // One deformation shared by every system so all layers stay perfectly aligned at any morph.
  const patch=(mat:THREE.MeshStandardMaterial|THREE.MeshBasicMaterial)=>{
   mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='uniform float uBulk,uPosture,uMuscle,uKnee,uFeminine;\n'+shader.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
    float by=transformed.y;
    float shoulder=smoothstep(1.30,1.45,by)*(1.0-smoothstep(1.55,1.72,by));
    float hipband=smoothstep(.78,.92,by)*(1.0-smoothstep(1.02,1.16,by));
    float waistband=smoothstep(.95,1.06,by)*(1.0-smoothstep(1.16,1.32,by));
    transformed.x*=1.0-uFeminine*.075*shoulder;
    transformed.x*=1.0+uFeminine*.115*hipband;
    transformed.x*=1.0-uFeminine*.05*waistband;
    float femc=(by-1.22)/.09;
    transformed.z+=uFeminine*.05*exp(-femc*femc);
    transformed.y*=(1.0-uFeminine*.018);
    float bellyd=(by-.95)/.22;
    float belly=exp(-bellyd*bellyd);
    float chestd=(by-1.28)/.16;
    float chestband=exp(-chestd*chestd);
    float radialLen=length(transformed.xz);
    vec2 rdir=radialLen>1e-4?transformed.xz/radialLen:vec2(1.0,0.0);
    float grow=uBulk*(belly*.34+chestband*.15);
    transformed.x+=rdir.x*grow;transformed.z+=rdir.y*grow;
    float upper=smoothstep(.9,1.12,by);
    transformed.z+=uPosture*upper*upper*.17;
    transformed.x*=1.0-uPosture*.05*shoulder;
    transformed.z+=uPosture*.05*smoothstep(1.55,1.78,by);
    float lowerleg=1.0-smoothstep(.22,.52,by);
    transformed.z-=uKnee*.11*lowerleg*lowerleg;
    transformed.y+=uKnee*.05*lowerleg*lowerleg;
    float limb=smoothstep(.35,.55,by)*(1.0-smoothstep(1.45,1.6,by));
    float thick=1.0+(uMuscle-.5)*.17*limb;
    transformed.x*=thick;transformed.z*=thick;`);
   };
   mat.customProgramCacheKey=()=>'dialens-morph';
  };
  const organMaterial=(organ:string,toneStatus:OrganStatus,system:string,focused:boolean):THREE.MeshStandardMaterial|undefined=>{
   const key=organ+'|'+toneStatus+'|'+system+(focused?'|f':'');
   let mat=organMats.get(key);
   if(!mat){const base=baseMaterials.get(system);if(!base)return undefined;mat=base.clone();patch(mat);mat.emissive=new THREE.Color(statusColor[toneStatus]);organMats.set(key,mat);materials.push(mat)}
   mat.emissiveIntensity=focused?.5:toneStatus==='unknown'?0:.22;
   return mat;
  };
  // Reference organs keep their original coordinates: camera, raycast and annotations agree.
  // PBR tissue detail uses MeshPhysicalMaterial + freshness-scaled emissive + procedural fallback.
  const physicalMats=new Map<string,THREE.MeshPhysicalMaterial>();
  const organPhysical=(organ:string,_toneStatus:OrganStatus,system:string,hovered:boolean,freshness?:number):THREE.MeshPhysicalMaterial=>{
   const fBucket=freshness===undefined?'na':Math.round(freshness*4);
   const key=organ+'|'+system+(hovered?'|h':'')+'|'+fBucket;let mat=physicalMats.get(key);
   if(!mat){
    mat=createOrganPhysicalMaterial({organ,system,hovered,freshness});
    physicalMats.set(key,mat);materials.push(mat);
   }
   return mat;
  };
  const soloOverrides=new THREE.Group();scene.add(soloOverrides);
  const soloCache=new Map<string,THREE.Group>();
  let soloAbort:AbortController|null=null;
  let activeSoloOrgan='';
  const beacons=new THREE.Group();beacons.renderOrder=999;scene.add(beacons);
  const beaconGeo=new THREE.SphereGeometry(1,14,14),ringGeo=new THREE.TorusGeometry(2,.16,8,40);geometries.push(beaconGeo,ringGeo);
  const beaconMats=new Map<string,THREE.MeshBasicMaterial>();
  const beaconMat=(toneStatus:OrganStatus,ring:boolean)=>{const key=toneStatus+(ring?'|r':'');let mat=beaconMats.get(key);if(!mat){mat=new THREE.MeshBasicMaterial({color:statusColor[toneStatus],transparent:true,opacity:ring?.45:.92,depthTest:false,toneMapped:false});beaconMats.set(key,mat);materials.push(mat)}return mat};
  // Tapped-structure highlight + floating 3D marker (our take on the reference atlas markings).
  // Neon magenta is reserved for selection: no anatomy system or tone color comes close to it.
  const highlightMats=new Map<string,THREE.MeshStandardMaterial>();
  const highlightMaterial=(system:string):THREE.MeshStandardMaterial=>{const key=system+(live.current.organ?'|solo':'|body');let mat=highlightMats.get(key);if(!mat){mat=new THREE.MeshStandardMaterial({color:'#ff2fd6',emissive:'#ff1ad9',emissiveIntensity:.9,roughness:.3,side:THREE.DoubleSide});if(!live.current.organ)patch(mat);highlightMats.set(key,mat);materials.push(mat)}return mat};
  const localHighlightMats=new Map<string,THREE.MeshStandardMaterial>();
  const localHighlightMaterial=(system:string,center:THREE.Vector3,radius:number):THREE.MeshStandardMaterial=>{const isSolo=!!live.current.organ;const key=system+(isSolo?'|solo':'|body');let mat=localHighlightMats.get(key) as THREE.MeshStandardMaterial&{userData:{selectCenter?:THREE.Vector3;selectRadius?:{value:number}}};if(!mat){mat=new THREE.MeshStandardMaterial({color:systems.find(s=>s.id===system)?.color||'#bbcaca',roughness:.48,metalness:0,side:THREE.DoubleSide});const selectCenter=new THREE.Vector3(),selectRadius={value:radius};mat.userData.selectCenter=selectCenter;mat.userData.selectRadius=selectRadius;mat.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.uniforms.uSelectCenter={value:selectCenter};shader.uniforms.uSelectRadius=selectRadius;const vertPrefix='uniform float uBulk,uPosture,uMuscle,uKnee,uFeminine;\nvarying vec3 vSelectPosition;\n';shader.vertexShader=isSolo?(vertPrefix+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=vec3(position);\nvSelectPosition=position;')):(vertPrefix+shader.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
    vSelectPosition=position;
    float by=transformed.y;
    float shoulder=smoothstep(1.30,1.45,by)*(1.0-smoothstep(1.55,1.72,by));
    float hipband=smoothstep(.78,.92,by)*(1.0-smoothstep(1.02,1.16,by));
    float waistband=smoothstep(.95,1.06,by)*(1.0-smoothstep(1.16,1.32,by));
    transformed.x*=1.0-uFeminine*.075*shoulder;
    transformed.x*=1.0+uFeminine*.115*hipband;
    transformed.x*=1.0-uFeminine*.05*waistband;
    float femc=(by-1.22)/.09;
    transformed.z+=uFeminine*.05*exp(-femc*femc);
    transformed.y*=(1.0-uFeminine*.018);
    float bellyd=(by-.95)/.22;
    float belly=exp(-bellyd*bellyd);
    float chestd=(by-1.28)/.16;
    float chestband=exp(-chestd*chestd);
    float radialLen=length(transformed.xz);
    vec2 rdir=radialLen>1e-4?transformed.xz/radialLen:vec2(1.0,0.0);
    float grow=uBulk*(belly*.34+chestband*.15);
    transformed.x+=rdir.x*grow;transformed.z+=rdir.y*grow;
    float upper=smoothstep(.9,1.12,by);
    transformed.z+=uPosture*upper*upper*.17;
    transformed.x*=1.0-uPosture*.05*shoulder;
    transformed.z+=uPosture*.05*smoothstep(1.55,1.78,by);
    float lowerleg=1.0-smoothstep(.22,.52,by);
    transformed.z-=uKnee*.11*lowerleg*lowerleg;
    transformed.y+=uKnee*.05*lowerleg*lowerleg;
    float limb=smoothstep(.35,.55,by)*(1.0-smoothstep(1.45,1.6,by));
    float thick=1.0+(uMuscle-.5)*.17*limb;
    transformed.x*=thick;transformed.z*=thick;`));shader.fragmentShader='uniform vec3 uSelectCenter;uniform float uSelectRadius;varying vec3 vSelectPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float selectFalloff=1.0-smoothstep(uSelectRadius*.42,uSelectRadius,distance(vSelectPosition,uSelectCenter));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,.08,.84),selectFalloff*.95);`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.0,.02,.82)*selectFalloff*.9;');};mat.customProgramCacheKey=()=>`dialens-local-select-${isSolo?'solo':'body'}`;localHighlightMats.set(key,mat);materials.push(mat)}mat.userData.selectCenter?.copy(center);if(mat.userData.selectRadius)mat.userData.selectRadius.value=radius;return mat};
  const hoverMats=new Map<string,THREE.MeshStandardMaterial>();
  const hoverMaterial=(system:string):THREE.MeshStandardMaterial=>{const key=system+(live.current.organ?'|solo':'|body');let mat=hoverMats.get(key);if(!mat){mat=new THREE.MeshStandardMaterial({color:'#ff8ae6',emissive:'#ff1ad9',emissiveIntensity:.22,roughness:.4,side:THREE.DoubleSide});if(!live.current.organ)patch(mat);hoverMats.set(key,mat);materials.push(mat)}return mat};
  // Selection silhouette: the marked piece's back faces pushed out along its own volume,
  // so even the thinnest vessel or cusp gets a visible neon rim.
  const outlineMatBody=new THREE.MeshBasicMaterial({color:'#ff1ad9',side:THREE.BackSide,transparent:true,opacity:.95,toneMapped:false,depthWrite:false});patch(outlineMatBody);
  const outlineMatSolo=outlineMatBody.clone(); // Clones drop the morph patch: solo organs sit at reference coordinates.
  materials.push(outlineMatBody,outlineMatSolo);
  const outlineGeo=new THREE.BufferGeometry();geometries.push(outlineGeo);
  const outline=new THREE.Mesh(outlineGeo,outlineMatSolo);outline.matrixAutoUpdate=false;outline.frustumCulled=false;outline.renderOrder=998;outline.visible=false;scene.add(outline);
  const outlineT=new THREE.Matrix4(),outlineS=new THREE.Matrix4();
  const marker=new THREE.Group();marker.renderOrder=999;marker.visible=false;scene.add(marker);
  const markerMat=new THREE.MeshBasicMaterial({color:0x568e7e,transparent:true,opacity:.95,depthTest:false,toneMapped:false});
  const markerRingMat=markerMat.clone();markerRingMat.opacity=.4;materials.push(markerMat,markerRingMat);
  const markerSelectMat=new THREE.MeshBasicMaterial({color:0xff1ad9,transparent:true,opacity:.95,depthTest:false,toneMapped:false});
  const markerSelectRingMat=markerSelectMat.clone();markerSelectRingMat.opacity=.4;materials.push(markerSelectMat,markerSelectRingMat);
  const markerDot=new THREE.Mesh(beaconGeo,markerMat);markerDot.scale.setScalar(.014);markerDot.renderOrder=1001;
  const markerRing=new THREE.Mesh(ringGeo,markerRingMat);markerRing.scale.setScalar(.014);markerRing.renderOrder=1001;
  marker.add(markerDot,markerRing);
  const pieceCenters=new Map<THREE.Mesh,THREE.Vector3>();let markedMesh:THREE.Mesh|undefined,markedName='',markedAnchor:{name:string;mesh:THREE.Mesh;local:THREE.Vector3}|undefined,hoverMesh:THREE.Mesh|undefined;
  const markedRadius=(mesh:THREE.Mesh)=>{
   const r=mesh.geometry.boundingSphere?.radius||0;
   if(live.current.organ){
    const ws=mesh.getWorldScale(new THREE.Vector3());
    const worldR=r*Math.max(ws.x,ws.y,ws.z);
    return worldR>0.03?r*0.28:0;
   }
   return localizedSelectionRadius(String(mesh.userData.system),r);
  };
  const selectedMaterial=(mesh:THREE.Mesh,system:string)=>{const radius=markedRadius(mesh);return radius&&markedAnchor?.mesh===mesh?localHighlightMaterial(system,markedAnchor.local,radius):highlightMaterial(system)};
  const beaconByMetric=new Map<string,THREE.Group>();let beaconKey='';
  let structureKey='';
  const rebuildBeacons=()=>{
   beacons.clear();beaconByMetric.clear();
   const id=live.current.organ,info=id?organSpace.get(id):undefined;if(!info)return;
   const signals=live.current.signals;
   signals.forEach((s)=>{
    const context=(organContexts[id as OrganId]||[]).find(c=>c.metrics.includes(s.metric));
    const anchor=context?.parts?.map(part=>groupAcc.get(id+':'+part)).find(Boolean);
    const g=new THREE.Group();g.position.copy(anchor?anchor.sum.clone().addScaledVector(anchor.offset,live.current.explode/100).divideScalar(anchor.n):info.center);
    const dot=new THREE.Mesh(beaconGeo,beaconMat(s.status,false));dot.renderOrder=1000;
    const ring=new THREE.Mesh(ringGeo,beaconMat(s.status,true));ring.renderOrder=1000;
    g.add(dot,ring);g.userData={metric:s.metric};beacons.add(g);beaconByMetric.set(s.metric,g);
   });
  };
  const update=()=>{
   const focusId=live.current.organ;
   if(live.current.sex==='female'&&live.current.selected==='reproductive'){
    queueMicrotask(()=>{if(live.current.sex==='female'&&live.current.selected==='reproductive')live.current.onSelect('','')});
   }
   (scene.children.find(c=>c instanceof THREE.HemisphereLight) as THREE.HemisphereLight).intensity=focusId?.8:2.6;light.intensity=focusId?1.8:2.6;rim.intensity=focusId?1.1:1.5;
   light.castShadow=!!focusId;const focusSpace=organSpace.get(focusId);if(focusSpace){const radius=focusSpace.radius*1.25;light.target.position.copy(focusSpace.center);Object.assign(light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:10});light.shadow.camera.updateProjectionMatrix()}else light.target.position.set(0,0,0);
   const focusTone=focusId?live.current.tones[focusId]:undefined;
   const markedName=live.current.part?String(live.current.part):'';
   if(focusId&&focusId!==activeSoloOrgan){
    activeSoloOrgan=focusId;
    soloAbort?.abort();
    soloAbort=new AbortController();
    const sig=soloAbort.signal;
    if(!soloCache.has(focusId)){
     void loadOrganGlb(focusId as OrganId,{signal:sig}).then(asset=>{
      if(!asset||disposed||sig.aborted)return;
      const wrapper=new THREE.Group();
      const space=organSpace.get(focusId);
      if(space){
       const box=new THREE.Box3().setFromObject(asset.scene);
       const size=box.getSize(new THREE.Vector3());
       const r=Math.max(1e-4,size.length()/2);
       const scale=space.radius/r;
       asset.scene.scale.setScalar(scale);
       const scaledCenter=new THREE.Box3().setFromObject(asset.scene).getCenter(new THREE.Vector3());
       asset.scene.position.sub(scaledCenter);
       wrapper.position.copy(space.center);
      }
      const sys=organById(focusId)?.system||'cardiac';
      const partDefs=organParts[focusId as OrganId]||[];
      asset.scene.traverse(obj=>{
       const mesh=obj as THREE.Mesh;
       if(!mesh.isMesh)return;
       const cleanName=(mesh.name||`${organById(focusId)?.name||focusId} structure`).replace(/\.\d+$/,'').replace(/_/g,' ').trim();
       mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
       const isArtery=/artery|aorta|coronary|circumflex/i.test(cleanName);
       const isVein=/vein|vena cava|sinus/i.test(cleanName);
       const meshSys=isArtery?'arterial':isVein?'venous':sys;
       if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
       const bCenter=mesh.geometry.boundingSphere?mesh.geometry.boundingSphere.center.clone():new THREE.Vector3();
       mesh.userData={system:meshSys,name:cleanName,organ:focusId,basePos:mesh.position.clone(),explodeDir:bCenter.clone()};
       pieceCenters.set(mesh,bCenter);
       meshOrgan.set(mesh,focusId);
       picks.push(mesh);
       let matched=partDefs.filter(gp=>gp.match.test(cleanName)).map(gp=>gp.id);
       if(!matched.length&&focusId==='heart'){
        if(/coronary|interventricular artery|circumflex|marginal artery/i.test(cleanName))matched=['coronary'];
        else if(/cardiac vein|coronary sinus|great cardiac|middle cardiac|small cardiac/i.test(cleanName))matched=['veins'];
        else if(/valve|cusp|leaflet|papillary|chordae/i.test(cleanName))matched=['valves'];
        else matched=['chambers'];
       }
       if(matched.length)partOf.set(mesh,matched);
      });
      wrapper.add(asset.scene);
      soloCache.set(focusId,wrapper);
      if(live.current.organ===focusId)update();
     }).catch(()=>{});
    }
   }else if(!focusId){
    activeSoloOrgan='';
    soloAbort?.abort();
   }
   const soloOverrideGroup=focusId?soloCache.get(focusId):undefined;
   soloOverrides.clear();
   if(soloOverrideGroup){
    soloOverrides.add(soloOverrideGroup);
    soloOverrideGroup.traverse(obj=>{
     const mesh=obj as THREE.Mesh;
     if(!mesh.isMesh)return;
     const sys=String(mesh.userData.system||'cardiac');
     const pIds=partOf.get(mesh)||[];
     const basePos=mesh.userData.basePos as THREE.Vector3|undefined;
     const explodeDir=mesh.userData.explodeDir as THREE.Vector3|undefined;
     if(basePos&&explodeDir)mesh.position.copy(basePos).addScaledVector(explodeDir,live.current.explode/100);
     mesh.visible=!pIds.some(gid=>live.current.partsHidden.includes(gid));
     const hovered=!markedName&&!!live.current.hoverPart&&pIds.includes(live.current.hoverPart);
     if(markedName&&mesh===markedMesh)mesh.material=selectedMaterial(mesh,sys);
     else if(mesh===hoverMesh)mesh.material=organPhysical(focusId,focusTone?.status||'unknown',sys,true,focusTone?.freshness)||hoverMaterial(sys);
     else mesh.material=organPhysical(focusId,focusTone?.status||'unknown',sys,hovered,focusTone?.freshness);
    });
   }
   for(const [id,group] of groups){
    const maleVisible=id!=='reproductive'||live.current.sex==='male';
    const base=baseMaterials.get(id);
    if(focusId){
     // Standalone organ view: use soloOverrides GLB if ready, else BodyParts3D pieces.
     let has=false;for(const c of group.children)if(meshOrgan.get(c as THREE.Mesh)===focusId){has=true;break}
     group.visible=has&&!soloOverrideGroup;
     if(base){base.opacity=1;base.transparent=false;base.depthWrite=true;base.emissive.set('#000000');base.emissiveIntensity=0}
     group.children.forEach(child=>{
      const mesh=child as THREE.Mesh;
      mesh.position.copy(mesh.userData.offset).multiplyScalar(live.current.explode/100);
      const mine=meshOrgan.get(mesh)===focusId,groups=partOf.get(mesh)||[];mesh.castShadow=mine;mesh.receiveShadow=mine;
      mesh.visible=mine&&!groups.some(gid=>live.current.partsHidden.includes(gid));
      if(!mine){mesh.material=base!;return}
      const hovered=!!live.current.hoverPart&&groups.includes(live.current.hoverPart);
      mesh.material=(organPhysical(focusId,focusTone?.status||'unknown',id,hovered,focusTone?.freshness)||organMaterial(focusId,focusTone?.status||'unknown',id,true))!;
      if(markedName&&mesh===markedMesh)mesh.material=selectedMaterial(mesh,id);
      else if(mesh===hoverMesh)mesh.material=organPhysical(focusId,focusTone?.status||'unknown',id,true,focusTone?.freshness)||hoverMaterial(id);
     });
    }else{
     group.visible=live.current.visible.includes(id)&&maleVisible;
     if(!base)continue;
     base.opacity=id==='integumentary'?.12:1;base.transparent=id==='integumentary';base.depthWrite=id!=='integumentary';
     const active=id===live.current.selected&&!markedName;
     base.emissive.set(active?'#7abeb0':'#000000');base.emissiveIntensity=active?.22:0;
     group.children.forEach(child=>{
      const mesh=child as THREE.Mesh;
      mesh.position.copy(mesh.userData.offset).multiplyScalar(live.current.explode/100);
      mesh.visible=true;mesh.castShadow=false;mesh.receiveShadow=false;
      const organ=meshOrgan.get(mesh),tone=organ?live.current.tones[organ]:undefined;
      mesh.material=(organ&&tone&&tone.status!=='unknown'?organMaterial(organ,tone.status,id,false):base)!;
      if(markedName&&mesh===markedMesh)mesh.material=selectedMaterial(mesh,id);
      else if(mesh===hoverMesh)mesh.material=hoverMaterial(id);
     });
    }
   }
   // The finder offers every modeled piece; tagging a hidden one reveals its system or organ.
   const nextKey=picks.map(m=>m.uuid).join('|');
   if(nextKey!==structureKey){structureKey=nextKey;setStructures(picks.map(m=>{const name=String(m.userData.name),system=String(m.userData.system);return {id:m.uuid,name,system,searchText:structureSearchText(name,system)}}))}
   const key=live.current.organ+'|'+live.current.explode+'|'+live.current.signals.map(s=>s.metric+s.status).join(',');
   if(key!==beaconKey||(live.current.signals.length&&!beaconByMetric.size&&organSpace.has(live.current.organ))){beaconKey=key;rebuildBeacons()}
   scheduleDraw();
  };
  let last=0,lastIdle=0;
  const scheduleDraw=()=>{if(!disposed&&!frame)frame=requestAnimationFrame(t=>draw(t))};
  controls.addEventListener('change',scheduleDraw);
  let desiredFocus=live.current.organ,appliedFocus:string|null=null,hadFocus=false,fly:{fromP:THREE.Vector3;fromT:THREE.Vector3;toP:THREE.Vector3;toT:THREE.Vector3;start:number;dur:number}|null=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const applyFocus=()=>{
   const info=desiredFocus?organSpace.get(desiredFocus):undefined;
   if(desiredFocus&&!info)return;
   if(appliedFocus===desiredFocus)return;
   appliedFocus=desiredFocus;
   controls.autoRotate=false;controls.enableDamping=false;controls.update();
   if(!info){
    controls.minDistance=.35;controls.maxDistance=Math.max(8,fullBodyCameraDistance(camera.fov,camera.aspect)*2);camera.near=.01;camera.updateProjectionMatrix();
    if(hadFocus){hadFocus=false;fly={fromP:camera.position.clone(),fromT:controls.target.clone(),toP:new THREE.Vector3(Math.sin(.22)*fullBodyCameraDistance(camera.fov,camera.aspect),.865,Math.cos(.22)*fullBodyCameraDistance(camera.fov,camera.aspect)),toT:new THREE.Vector3(0,.865,0),start:performance.now(),dur:reduced.matches?0:600};scheduleDraw()}
    return;
   }
   const dist=organCameraDistance(info.radius,camera.fov,camera.aspect);
   hadFocus=true;controls.minDistance=Math.max(.08,info.radius*.85);controls.maxDistance=Math.max(dist*4,info.radius*6);camera.near=.005;camera.updateProjectionMatrix();
   const dir=camera.position.clone().sub(controls.target).normalize();
   fly={fromP:camera.position.clone(),fromT:controls.target.clone(),toP:info.center.clone().add(dir.multiplyScalar(dist)),toT:info.center.clone(),start:performance.now(),dur:reduced.matches?0:700};
   scheduleDraw();
  };
  const resetCamera=(view:string)=>{
   controls.enabled=true;controls.autoRotate=false;controls.enableDamping=false;controls.update();
   const v=view.split(':')[0],a=v==='side'?Math.PI/2:v==='back'?Math.PI:v==='front'?0:.22;
   const info=live.current.organ?organSpace.get(live.current.organ):undefined;
   const distance=info?organCameraDistance(info.radius,camera.fov,camera.aspect):fullBodyCameraDistance(camera.fov,camera.aspect);
   const target=info?.center||new THREE.Vector3(0,.865,0);
   controls.minDistance=info?Math.max(.08,info.radius*.85):.35;controls.maxDistance=info?Math.max(distance*4,info.radius*6):Math.max(8,distance*2);camera.near=info?.005:.01;camera.updateProjectionMatrix();
   const toT=target.clone(),toP=new THREE.Vector3(target.x+Math.sin(a)*distance,target.y,target.z+Math.cos(a)*distance);
   if(reduced.matches){fly=null;controls.target.copy(toT);camera.position.copy(toP);controls.update()}
   else{fly={fromP:camera.position.clone(),fromT:controls.target.clone(),toP,toT,start:performance.now(),dur:600}}
   desiredFocus=live.current.organ;appliedFocus=desiredFocus;hadFocus=!!desiredFocus;
   scheduleDraw();
  };
  api.current={update,camera:resetCamera,focus:(id)=>{desiredFocus=id;applyFocus();scheduleDraw()}};
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);const changed=Math.abs(camera.aspect-w/h)>.01;camera.aspect=w/h;camera.updateProjectionMatrix();if(changed){if(live.current.organ){appliedFocus=null;desiredFocus=live.current.organ;applyFocus()}else resetCamera(live.current.view)}scheduleDraw()};
  const observer=new ResizeObserver(resize);observer.observe(el);resize();
  const connectLine=(line:SVGLineElement,label:HTMLElement,sx:number,sy:number)=>{
   const base=el.getBoundingClientRect(),rect=label.getBoundingClientRect();
   const left=rect.left-base.left,right=rect.right-base.left,top=rect.top-base.top,bottom=rect.bottom-base.top;
   const x=Math.abs(sx-left)<Math.abs(sx-right)?left:right;
   const y=Math.min(bottom-8,Math.max(top+8,sy));
   line.style.display='';
   line.setAttribute('x1',String(sx));line.setAttribute('y1',String(sy));
   line.setAttribute('x2',String(x));line.setAttribute('y2',String(y));
  };
  const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
  const morphedAnchor=(point:THREE.Vector3)=>{
   const p=point.clone(),bulk=uniforms.uBulk.value,posture=uniforms.uPosture.value,muscle=uniforms.uMuscle.value,knee=uniforms.uKnee.value,feminine=uniforms.uFeminine.value,by=p.y;
   const shoulder=smooth(1.30,1.45,by)*(1-smooth(1.55,1.72,by)),hipband=smooth(.78,.92,by)*(1-smooth(1.02,1.16,by)),waistband=smooth(.95,1.06,by)*(1-smooth(1.16,1.32,by));
   p.x*=1-feminine*.075*shoulder;p.x*=1+feminine*.115*hipband;p.x*=1-feminine*.05*waistband;
   const femc=(by-1.22)/.09;p.z+=feminine*.05*Math.exp(-femc*femc);p.y*=1-feminine*.018;
   const bellyd=(by-.95)/.22,belly=Math.exp(-bellyd*bellyd),chestd=(by-1.28)/.16,chestband=Math.exp(-chestd*chestd),radialLen=Math.hypot(p.x,p.z);
   const rx=radialLen>1e-4?p.x/radialLen:1,rz=radialLen>1e-4?p.z/radialLen:0,grow=bulk*(belly*.34+chestband*.15);
   p.x+=rx*grow;p.z+=rz*grow;
   const upper=smooth(.9,1.12,by);p.z+=posture*upper*upper*.17;p.x*=1-posture*.05*shoulder;p.z+=posture*.05*smooth(1.55,1.78,by);
   const lowerleg=1-smooth(.22,.52,by);p.z-=knee*.11*lowerleg*lowerleg;p.y+=knee*.05*lowerleg*lowerleg;
   const limb=smooth(.35,.55,by)*(1-smooth(1.45,1.6,by)),thick=1+(muscle-.5)*.17*limb;p.x*=thick;p.z*=thick;
   return p;
  };
  const groupAnchor=(acc:GroupAcc)=>{
   acc.anchor=stableStructureAnchor(acc.samples,acc.anchor);
   const sample=acc.anchor;
   if(!sample)return acc.sum.clone().divideScalar(Math.max(1,acc.n));
   sample.mesh.updateWorldMatrix(true,false);
   return sample.mesh.localToWorld(live.current.organ?sample.center.clone():morphedAnchor(sample.center));
  };
  const draw=(time:number)=>{frame=0;if(document.hidden)return;
   const delta=Math.min((time-last)/1000,.05);last=time;
   const k=reduced.matches?1:1-Math.exp(-8*delta);
   const m=live.current.morph;
   const dBulk=m.bulk-uniforms.uBulk.value,dPosture=m.posture-uniforms.uPosture.value,dMuscle=m.muscle-uniforms.uMuscle.value,dKnee=m.knee-uniforms.uKnee.value;
   uniforms.uBulk.value+=dBulk*k;uniforms.uPosture.value+=dPosture*k;uniforms.uMuscle.value+=dMuscle*k;uniforms.uKnee.value+=dKnee*k;
   const fem=live.current.sex==='female'?1:0,dFem=fem-uniforms.uFeminine.value;uniforms.uFeminine.value+=dFem*k;
   const morphSettling=!reduced.matches&&(Math.abs(dBulk)+Math.abs(dPosture)+Math.abs(dMuscle)+Math.abs(dKnee)+Math.abs(dFem))>0.0005;
   if(fly){const t=fly.dur?Math.min(1,(performance.now()-fly.start)/fly.dur):1;const e=1-Math.pow(1-t,3);camera.position.lerpVectors(fly.fromP,fly.toP,e);controls.target.lerpVectors(fly.fromT,fly.toT,e);controls.enabled=false;if(t>=1){fly=null;controls.enabled=true}}
   if(live.current.organ&&soloOverrides.children.length){
    const soloRoot=soloOverrides.children[0];
    updateOrganPulse(soloRoot,live.current.organ as OrganId,time/1000,reduced.matches);
    const space=organSpace.get(live.current.organ);
    const zoomRatio=camera.position.distanceTo(controls.target)/(space?.radius||0.1);
    const lodTier=zoomRatio<=1.2?2:zoomRatio<=2.2?1:0;
    soloRoot.traverse(obj=>{
     const tier=(obj.userData as {lodTier?:number}).lodTier;
     if(typeof tier==='number')obj.visible=lodTier>=tier;
    });
   }else if(live.current.organ){
    const space=organSpace.get(live.current.organ);
    if(space){
     const proxy=new THREE.Object3D();
     updateOrganPulse(proxy,live.current.organ as OrganId,time/1000,reduced.matches);
     for(const g of groups.values()){
      if(!g.visible){g.scale.setScalar(1);g.position.set(0,0,0);continue}
      g.scale.copy(proxy.scale);
      g.position.set(space.center.x*(1-proxy.scale.x),space.center.y*(1-proxy.scale.y),space.center.z*(1-proxy.scale.z));
     }
    }
   }else{
    for(const g of groups.values()){if(g.scale.x!==1||g.position.x!==0){g.scale.setScalar(1);g.position.set(0,0,0)}}
   }
   controls.autoRotate=live.current.rotate&&!reduced.matches&&!fly&&!live.current.hoverPart&&!labelHover.current.size;controls.enableDamping=!fly&&!reduced.matches;const controlsMoved=!fly&&controls.update();
   const w=el.clientWidth,h=el.clientHeight,v=new THREE.Vector3();
   const partName=live.current.part?String(live.current.part):'';
   if(partName!==markedName){markedName=partName;if(markedAnchor?.name!==partName)markedAnchor=undefined;markedMesh=markedAnchor?.mesh||(partName?(pickableMeshes(picks,true).find(p=>p.userData.name===partName)||picks.find(p=>p.userData.name===partName)):undefined);update()}
   // The selection breathes: a slow emissive pulse keeps the tagged piece unmistakable.
   const breathe=reduced.matches?1:.62+.38*Math.sin(time*.005);
   for(const mat of highlightMats.values())mat.emissiveIntensity=Math.max(.18,breathe);
   outlineMatBody.opacity=outlineMatSolo.opacity=.55+.4*(.5+.5*Math.sin(time*.005));
   outline.visible=false;
   if(partName&&markedMesh&&!markedRadius(markedMesh)){
    let node:THREE.Object3D|null=markedMesh,markedVisible=true;
    while(node){if(!node.visible){markedVisible=false;break}node=node.parent}
    if(markedVisible){
     const sphere=markedMesh.geometry.boundingSphere,center=sphere?sphere.center:(pieceCenters.get(markedMesh)||new THREE.Vector3()),radius=Math.max(.004,sphere?sphere.radius:.02);
     const grow=Math.min(2.2,1+Math.max(.0035,radius*.06)/radius);
     markedMesh.updateWorldMatrix(true,false);
     outline.geometry=markedMesh.geometry;outline.material=live.current.organ?outlineMatSolo:outlineMatBody;
     outline.matrix.copy(markedMesh.matrixWorld).multiply(outlineT.makeTranslation(center.x,center.y,center.z)).multiply(outlineS.makeScale(grow,grow,grow)).multiply(outlineT.makeTranslation(-center.x,-center.y,-center.z));
     outline.visible=true;
    }
   }
   const partLabel=partLabelEl.current,partLine=partLineEl.current;
   if(partName&&markedMesh&&pickableMeshes([markedMesh],true).length){
    marker.visible=true;
    markerDot.material=markerSelectMat;markerRing.material=markerSelectRingMat;
    const anchor=markedAnchor?.mesh===markedMesh?markedAnchor.local:(pieceCenters.get(markedMesh)||new THREE.Vector3());
    marker.position.copy(markedMesh.localToWorld(live.current.organ?anchor.clone():morphedAnchor(anchor)));
    marker.children.forEach(c=>c.scale.setScalar(live.current.organ?(organSpace.get(live.current.organ)?.radius||.1)*.018:.004));
    markerRing.lookAt(camera.position);
    marker.getWorldPosition(v);v.project(camera);
    const on=v.z<1&&Math.abs(v.x)<1.15&&Math.abs(v.y)<1.15;
    if(on){const sx=(v.x*.5+.5)*w,sy=(-v.y*.5+.5)*h,dir=sx>=w/2?1:-1,ox=80;
     if(partLabel){
      partLabel.style.display='flex';
      const width=partLabel.offsetWidth||180;
      const minX=w>=760?270:16,maxX=Math.max(minX,w-(w>=760?340:16)-width);
      let x=Math.max(minX,Math.min(maxX,dir>0?sx+ox:sx-ox-width));
      let y=Math.max(150,Math.min(h-180,sy-28));
      // Avoid overlapping the bottom-left StructureDetail card (left: max(270, 24vw), top: 380, width: 220)
      if(w>=760&&y>330&&x<Math.max(270,w*.24)+235){
       const altX=Math.min(maxX,Math.max(270,w*.24)+245);
       if(altX+width<=w-330)x=altX;else y=Math.min(y,325);
      }
      partLabel.style.transform=`translate(${x}px,${y}px) translateY(-50%)`;
     }
     if(partLine&&partLabel)connectLine(partLine,partLabel,sx,sy)
    }else{if(partLabel)partLabel.style.display='none';if(partLine)partLine.style.display='none'}
    }else{marker.visible=false;if(partLabel)partLabel.style.display='none';if(partLine)partLine.style.display='none'}
   const hovPart=live.current.hoverPart,hovInfo=hovPart&&!live.current.partsHidden.includes(hovPart)&&live.current.organ?groupAcc.get(live.current.organ+':'+hovPart):undefined;
   const hovLabel=hoverLabelEl.current,hovLine=hoverLineEl.current;
   if(hovInfo&&live.current.organ&&!partName){
    marker.visible=true;
    markerDot.material=markerMat;markerRing.material=markerRingMat;
    marker.position.copy(groupAnchor(hovInfo));
    marker.children.forEach(c=>c.scale.setScalar((organSpace.get(live.current.organ)?.radius||.1)*.025));markerRing.lookAt(camera.position);
    marker.getWorldPosition(v);v.project(camera);
    if(v.z<1){const sx=(v.x*.5+.5)*w,sy=(-v.y*.5+.5)*h,dir=sx>=w/2?1:-1,ox=116;
     const def=(organParts[live.current.organ as OrganId]||[]).find(g=>g.id===hovPart);
     if(hovLabel){hovLabel.querySelector('span')!.textContent=def?def.name:hovPart;hovLabel.style.display='flex';hovLabel.style.transform=dir>0?`translate(${sx+ox}px,${sy}px) translateY(-50%)`:`translate(${sx-ox}px,${sy}px) translate(-100%,-50%)`}
     if(hovLine&&hovLabel)connectLine(hovLine,hovLabel,sx,sy)
    }else{if(hovLabel)hovLabel.style.display='none';if(hovLine)hovLine.style.display='none'}
   }else{if(hovLabel)hovLabel.style.display='none';if(hovLine)hovLine.style.display='none'}
   for(const [id,node] of structureEls.current){
    const acc=groupAcc.get(live.current.organ+':'+id),line=structureLines.current.get(id);
    if(line)line.style.display='none';
    if(!acc||live.current.partsHidden.includes(id)){node.style.display='none';continue}
    v.copy(groupAnchor(acc)).project(camera);
    if(v.z < -1||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1){node.style.display='none';continue}
    const sx=(v.x*.5+.5)*w,sy=(-v.y*.5+.5)*h;
    const x=sx,y=sy;
    if(line){line.style.display='';line.setAttribute('x1',String(sx));line.setAttribute('y1',String(sy));line.setAttribute('x2',String(x));line.setAttribute('y2',String(y));}
    node.style.display='grid';node.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
   }
   beacons.children.forEach((g,bi)=>{
    const metric=(g.userData as {metric:string}).metric,target=1;
    g.children.forEach(c=>c.scale.setScalar((organSpace.get(live.current.organ)?.radius||.1)*.025*target));
    (g.children[1] as THREE.Mesh).lookAt(camera.position);
    const context=(organContexts[live.current.organ as OrganId]||[]).find(c=>c.metrics.includes(metric));
    const acc=context?.parts?.map(part=>groupAcc.get(live.current.organ+':'+part)).find(a=>a?.samples.some(s=>s.mesh.visible));
    g.visible=!context?.parts?.length||!!acc;
    if(acc)g.position.copy(groupAnchor(acc));
    g.getWorldPosition(v);v.project(camera);
    const label=labelEls.current.get(metric),line=lineEls.current.get(metric);
    const onScreen=g.visible&&v.z>=-1&&v.z<1&&Math.abs(v.x)<1.15&&Math.abs(v.y)<1.15;
    if(!onScreen){if(label)label.style.display='none';if(line)line.style.display='none';return}
    const sx=(v.x*.5+.5)*w,sy=(-v.y*.5+.5)*h;
    const lx=w<760?16:Math.max(270,w*.24),ly=140+bi*54;
    if(label){label.style.display='flex';label.style.transform=`translate(${lx}px,${ly}px)`}
    if(line&&label)connectLine(line,label,sx,sy)

   });
   if(!beacons.children.length&&live.current.organ&&emptyEl.current){
    const info=organSpace.get(live.current.organ);
    if(info){v.copy(info.center);v.y+=info.radius*.6;v.project(camera);
     if(v.z<1){const sx=(v.x*.5+.5)*w,sy=(-v.y*.5+.5)*h;emptyEl.current.style.display='block';emptyEl.current.style.transform=`translate(${sx}px,${sy}px) translate(-50%,-50%)`}else emptyEl.current.style.display='none';
    }else emptyEl.current.style.display='none';
   }
   beacons.visible=live.current.showTags;
   renderer.render(scene,camera);
   const organPulsing=!reduced.matches&&(live.current.organ==='heart'||live.current.organ==='lungs');
   const activeMotion=!!fly||controls.autoRotate||controlsMoved||morphSettling;
   const slowPulse=!reduced.matches&&(organPulsing||!!partName);
   if(activeMotion){scheduleDraw()}
   else if(slowPulse&&(time-lastIdle>=40||lastIdle===0)){lastIdle=time;setTimeout(()=>{if(!disposed)scheduleDraw()},40)}
  };scheduleDraw();
  const picker=createAnatomyPicker(renderer,patch);let start=[0,0],lastHover=0;
  const cast=(e:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect(),all=pickableMeshes(picks,true);
   const pick=(meshes:THREE.Mesh[])=>picker.pick(meshes,camera,e.clientX-r.left,e.clientY-r.top,r.width,r.height,!live.current.organ);
   // See through translucent skin normally; Alt-click explicitly targets its surface.
   return e.altKey?pick(all):pick(all.filter(m=>m.userData.system!=='integumentary'))||pick(all.filter(m=>m.userData.system==='integumentary'));
  };
  const select=(mesh:THREE.Mesh,e?:PointerEvent)=>{
   const positions=mesh.geometry.getAttribute('position'),point=new THREE.Vector3(),center=pieceCenters.get(mesh)||new THREE.Vector3(),anchor=center.clone();let nearest=Infinity;
   const rect=renderer.domElement.getBoundingClientRect();
   const step=Math.max(1,Math.floor(positions.count/1200));
   for(let i=0;i<positions.count;i+=step){
    point.fromBufferAttribute(positions,i);
    let distance=point.distanceToSquared(center);
    if(e){const projected=mesh.localToWorld(live.current.organ?point.clone():morphedAnchor(point)).project(camera);distance=((projected.x*.5+.5)*rect.width-(e.clientX-rect.left))**2+((-projected.y*.5+.5)*rect.height-(e.clientY-rect.top))**2;if(projected.z< -1||projected.z>1)continue;}
    if(distance<nearest){nearest=distance;anchor.copy(point)}
   }
   markedMesh=mesh;markedName=String(mesh.userData.name);markedAnchor={name:markedName,mesh,local:anchor};setSelectedId(mesh.uuid);
   update();
   live.current.onSelect(String(mesh.userData.system),markedName);
   live.current.onPinPart(live.current.organ?(partOf.get(mesh)||[])[0]||'':'');
  };
  selectStructure.current=id=>{const mesh=picks.find(m=>m.uuid===id);if(!mesh)return;
   if(!pickableMeshes([mesh],true).length){
    // A hidden target still gets tagged: jump to its organ (or back to the body) and
    // switch its system on, so every findable piece always lands on something visible.
    const organ=meshOrgan.get(mesh);
    if(organ&&organ!==live.current.organ)live.current.onOrgan(organ);
    else if(!organ&&live.current.organ)live.current.onOrgan('');
    if(!organ&&!live.current.visible.includes(String(mesh.userData.system)))live.current.onReveal(String(mesh.userData.system));
   }
   select(mesh)};
  const down=(e:PointerEvent)=>{start=[e.clientX,e.clientY];fly=null;controls.enabled=true};
  const up=(e:PointerEvent)=>{if(e.button!==0||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return;const hit=cast(e);if(!hit)return
   select(hit,e)};
  const move=(e:PointerEvent)=>{const now=performance.now();if(now-lastHover<120||e.pointerType==='touch'||e.buttons||fly)return;lastHover=now;const hit=cast(e);renderer.domElement.style.cursor=hit?'pointer':'';
   if(hit!==hoverMesh){hoverMesh=hit;update()}
   if(live.current.organ){const gid=hit?((partOf.get(hit)||[]).find(g=>!live.current.partsHidden.includes(g))||''):'';if(gid!==live.current.hoverPart)live.current.onHoverPart(gid)}
   else if(live.current.hoverPart)live.current.onHoverPart('')};
  const preventDblClick=(e:MouseEvent)=>{e.preventDefault()};
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('dblclick',preventDblClick);
  renderer.domElement.addEventListener('webglcontextlost',(e)=>{e.preventDefault();setStatus('3D paused. Reload to restore, or use the system controls.');setFailed(true)});
  void (async()=>{try{
   const catalog:AtlasCatalog=await fetch('/anatomy/atlas.json',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(60000)])}).then(r=>{if(!r.ok)throw Error();return r.json()});if(disposed)return;
   for(const o of organs){const box=new THREE.Box3();let n=0;for(const p of catalog.parts){if(organs.find(candidate=>candidate.match.test(p.name))?.id===o.id){box.union(new THREE.Box3(new THREE.Vector3(p.bounds[0][0],p.bounds[0][1],p.bounds[0][2]),new THREE.Vector3(p.bounds[1][0],p.bounds[1][1],p.bounds[1][2])));n++}}if(n)organSpace.set(o.id,{center:box.getCenter(new THREE.Vector3()),radius:Math.max(.025,box.getSize(new THREE.Vector3()).length()/2)})}
   const order=['muscular','skeletal','cardiac','respiratory','digestive','urinary','nervous'];const files=[...catalog.files].sort((a,b)=>(order.indexOf(a.system)<0?99:order.indexOf(a.system))-(order.indexOf(b.system)<0?99:order.indexOf(b.system)));const totalFiles=files.length,totalBytes=files.reduce((n,f)=>n+f.bytes,0),fractions=new Map<string,number>();let loaded=0,lastProgress=0;
   const reportProgress=(f:AtlasFile,fraction:number)=>{fractions.set(f.system,f.bytes*fraction);const now=performance.now();if(now-lastProgress>80||fraction===1){lastProgress=now;setProgress(old=>Math.max(old,Math.floor([...fractions.values()].reduce((a,b)=>a+b,0)/totalBytes*100)))}};
   const load=async(f:AtlasFile)=>{const response=await fetch(f.url,{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(60000)])});if(!response.ok)throw Error();const reader=response.body?.getReader(),chunks:Uint8Array[]=[];let received=0;const expected=Number(response.headers.get('content-length'))||f.bytes;
    if(reader){while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);received+=value.byteLength;if(!disposed)reportProgress(f,Math.min(.85,received/expected*.85))}}else{const bytes=new Uint8Array(await response.arrayBuffer());chunks.push(bytes);received=bytes.length}
    const compressed=new Uint8Array(received);let offset=0;for(const chunk of chunks){compressed.set(chunk,offset);offset+=chunk.length}reportProgress(f,.9);const binary=typeof DecompressionStream!=='undefined'?await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():gunzipSync(compressed).buffer;if(binary.byteLength!==f.bytes)throw Error('Incomplete anatomy file');if(disposed)return;
    const group=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:systems.find(s=>s.id===f.system)?.color||'#bbcaca',roughness:.65,metalness:0,side:THREE.DoubleSide});patch(mat);materials.push(mat);baseMaterials.set(f.system,mat);
    for(const p of catalog.parts.filter(p=>p.system===f.system)){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(binary,p.positions,p.vertexCount*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Int16Array(binary,p.normals,p.vertexCount*3),3,true));g.setIndex(new THREE.BufferAttribute(new Uint32Array(binary,p.indices,p.indexCount),1));g.computeBoundingSphere();
     const center=new THREE.Vector3((p.bounds[0][0]+p.bounds[1][0])/2,(p.bounds[0][1]+p.bounds[1][1])/2-.85,(p.bounds[0][2]+p.bounds[1][2])/2);center.x*=2;center.z*=2;const mesh=new THREE.Mesh(g,mat);mesh.userData={system:p.system,name:p.name,offset:center};mesh.frustumCulled=false;group.add(mesh);picks.push(mesh);geometries.push(g);if(g.boundingSphere)pieceCenters.set(mesh,g.boundingSphere.center.clone());
     const organ=organs.find(o=>o.match.test(p.name));
     if(organ){meshOrgan.set(mesh,organ.id);
      const ids=(organParts[organ.id]||[]).filter(gp=>gp.match.test(p.name)).map(gp=>gp.id);
      if(ids.length){partOf.set(mesh,ids);const sph=mesh.geometry.boundingSphere,c=sph?sph.center.clone():new THREE.Vector3(),r=sph?sph.radius:.01;
       const positions=g.getAttribute('position'),candidate=new THREE.Vector3();let nearest=Infinity;const surface=c.clone();for(let i=0;i<positions.count;i++){candidate.fromBufferAttribute(positions,i);const distance=candidate.distanceToSquared(c);if(distance<nearest){nearest=distance;surface.copy(candidate)}}c.copy(surface);
       for(const gid of ids){const key=organ.id+':'+gid,acc=groupAcc.get(key)||{sum:new THREE.Vector3(),offset:new THREE.Vector3(),n:0,radius:0,samples:[]};acc.sum.add(c);acc.offset.add(mesh.userData.offset);acc.samples.push({mesh,center:c.clone(),radius:r});acc.n++;acc.radius=Math.max(acc.radius,r);groupAcc.set(key,acc)}}
     }
    }
    groups.set(f.system,group);scene.add(group);beaconKey='';update();applyFocus();loaded++;reportProgress(f,1);setStatus(loaded===totalFiles?'':`Preparing systems · ${loaded} of ${totalFiles}`);
   };
   // Limit simultaneous decompression on phones; expose the main silhouette first.
   if(files.length)await load(files.shift()!);if(files.length)await load(files.shift()!);await Promise.all([0,1,2].map(async()=>{while(files.length&&!disposed){const f=files.shift();if(f)await load(f)}}));if(!disposed){setProgress(100);setStatus('');update();applyFocus()}
  }catch(e){if(!disposed){setFailed(true);setStatus(`Anatomy could not load · ${e instanceof Error?e.message:'Unknown loader error'}`)}}})();
  return()=>{disposed=true;abort.abort();soloAbort?.abort();disposeOrganAssets();cancelAnimationFrame(frame);controls.removeEventListener('change',scheduleDraw);observer.disconnect();controls.dispose();picker.dispose();selectStructure.current=()=>{};geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());beacons.clear();environment.dispose();renderer.dispose();renderer.domElement.remove();api.current=null};
 },[retry]);
  const filteredStructures=filterStructures(structures,query);
  return <div className="body-canvas" data-focused={!!props.organ} data-tags={props.showTags}><div className="anatomy-webgl" ref={host}/>{status&&<div className={'anatomy-loading '+(failed?'failed':'')} role={failed?'alert':'status'}><div><strong>{failed?'Anatomy could not finish loading':'Loading your anatomy'}</strong>{!failed&&<span>{progress}%</span>}</div><p>{status}</p>{failed?<button className="text-button" onClick={()=>{setProgress(0);setFailed(false);setStatus('Preparing anatomy');setRetry(r=>r+1)}}>Retry anatomy</button>:<progress aria-label="Anatomy loading progress" max={100} value={progress}/>}</div>}
  <svg className="organ-lines" aria-hidden="true">{(organParts[props.organ as OrganId]||[]).map(p=><line key={p.id} className="structure-leader" ref={el=>{if(el)structureLines.current.set(p.id,el);else structureLines.current.delete(p.id)}}/>)}{props.signals.map(s=><line key={s.metric} ref={el=>{if(el)lineEls.current.set(s.metric,el);else lineEls.current.delete(s.metric)}}/>)}{props.part&&<line className="part-line" ref={el=>{if(el)partLineEl.current=el}}/>}{props.organ&&<line ref={el=>{if(el)hoverLineEl.current=el}}/>}</svg>
  <div className={'organ-layer'+(failed?' failed':'')} aria-label={'Biomarker labels for '+(organById(props.organ)?.name||'the selected organ')}>
   {props.signals.map(s=><button key={s.metric} className="organ-label" data-status={s.status} title={`${statusLabel[s.status]} · ${s.low}–${s.high} ${s.unit} (${s.rangeOrigin}) · ${s.date}. Select for biomarker details.`} ref={el=>{if(el)labelEls.current.set(s.metric,el);else labelEls.current.delete(s.metric)}} onFocus={()=>labelHover.current.add(s.metric)} onBlur={()=>labelHover.current.delete(s.metric)} onMouseEnter={()=>labelHover.current.add(s.metric)} onMouseLeave={()=>labelHover.current.delete(s.metric)} onClick={()=>live.current.onSignal(s.metric)}><i/><span>{metrics[s.metric]?.name||s.metric}</span><em>{Number(s.value.toFixed(2))} {s.unit}</em></button>)}
   {(organParts[props.organ as OrganId]||[]).map((part,i)=><button key={props.organ+part.id} className="structure-pin" aria-label={'Inspect '+part.name} aria-pressed={props.hoverPart===part.id} title={part.name} ref={el=>{if(el)structureEls.current.set(part.id,el);else structureEls.current.delete(part.id)}} onMouseEnter={()=>props.onHoverPart(part.id)} onMouseLeave={()=>props.onHoverPart('')} onFocus={()=>props.onHoverPart(part.id)} onBlur={()=>props.onHoverPart('')} onClick={()=>props.onPinPart(part.id)}>{i+1}</button>)}
   {props.part&&!failed&&<div className="organ-label part" ref={partLabelEl}><i/><span>{props.part}</span><em>{systems.find(s=>s.id===props.selected)?.name}</em></div>}
   {props.organ&&!failed&&<div className="organ-label part hover" ref={hoverLabelEl}><i/><span>—</span></div>}
   {props.organ&&!props.signals.length&&!failed&&<div className="organ-empty" ref={emptyEl}>No report signals for this organ yet</div>}
  </div>
  <div className="structure-finder" data-open={finderOpen} ref={finderRef}><div className="structure-finder-bar" onClick={()=>{if(!structures.length)return;setFinderOpen(true);finderRef.current?.querySelector('input')?.focus()}}><input id="part-search" type="search" disabled={!structures.length} aria-label="Find a part" aria-expanded={finderOpen} aria-controls="part-search-results" placeholder={structures.length?'Find a part…':'Loading structures…'} value={query} onFocus={()=>setFinderOpen(true)} onClick={()=>setFinderOpen(true)} onChange={e=>{setQuery(e.target.value);setFinderOpen(true)}} onKeyDown={e=>{if(e.key==='Escape'){setFinderOpen(false);e.currentTarget.blur()}}}/><span>{query.trim()?filteredStructures.length:structures.length}</span></div>{finderOpen&&<div id="part-search-results" className="structure-finder-panel"><p>Neon pink marks your selection; hover shows what a tap will tag. Alt-click to select translucent skin.</p><div className="structure-results">{!structures.length?<p>Loading structures…</p>:filteredStructures.length?filteredStructures.map(s=><button key={s.id} aria-pressed={!!props.part&&selectedId===s.id} onClick={()=>{selectStructure.current(s.id);setFinderOpen(false)}}><span>{s.name}</span><small>{s.system}</small></button>):<p>No matching parts.</p>}</div></div>}</div>
 </div>
}
