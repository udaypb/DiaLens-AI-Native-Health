import * as THREE from 'three';

/**
 * Base tissue colors keyed by organ ID.
 */
export const tissueColors: Record<string, string> = {
  heart: '#943f43',
  lungs: '#bd7e80',
  brain: '#c3a59a',
  liver: '#743b39',
  pancreas: '#cb9b78',
  stomach: '#c88c85',
  intestines: '#c68e88',
  kidneys: '#914c49',
  bladder: '#bd927d',
  glands: '#b7876b',
  eyes: '#dbd9cc',
  bones: '#d8c7a8',
  muscles: '#a95a51',
};

export interface OrganMaterialMaps {
  thicknessMap?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
}

export interface OrganMaterialOptions {
  organ: string;
  system: string;
  hovered?: boolean;
  /** Optional 0..1 freshness score; scales subtle emissive intensity. */
  freshness?: number;
  maps?: OrganMaterialMaps;
  /** Enables procedural 3D noise shader fallback when texture maps are absent. Defaults to true. */
  proceduralNoise?: boolean;
}

function baseColorForOrgan(organ: string, system: string): string {
  if (system === 'arterial') return '#a64742';
  if (system === 'venous') return '#596e91';
  return tissueColors[organ] ?? '#c68e88';
}

function transmissionForOrgan(organ: string, vessel: boolean): number {
  if (organ === 'eyes') return 0.18;
  void vessel;
  return 0;
}

function applyProceduralTissueNoise(mat: THREE.MeshPhysicalMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vTissuePosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTissuePosition=position;',
      );
    shader.fragmentShader =
      `varying vec3 vTissuePosition;
      float tissueHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float tissueNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(tissueHash(i),tissueHash(i+vec3(1,0,0)),f.x),mix(tissueHash(i+vec3(0,1,0)),tissueHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(tissueHash(i+vec3(0,0,1)),tissueHash(i+vec3(1,0,1)),f.x),mix(tissueHash(i+vec3(0,1,1)),tissueHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
     ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float grain=tissueNoise(vTissuePosition*420.0);
      float fibers=tissueNoise(vTissuePosition*145.0+vec3(0.0,vTissuePosition.x*32.0,0.0));
      float mottling=tissueNoise(vTissuePosition*58.0);
      float vesselVein=smoothstep(0.62,0.82,abs(fibers-0.5)*2.0);
      diffuseColor.rgb*=0.78+0.26*mottling+0.12*grain;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.76,0.48,0.52),vesselVein*0.35);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
vec3 tissueDx=dFdx(vViewPosition),tissueDy=dFdy(vViewPosition);
vec3 tissueR1=cross(tissueDy,normal),tissueR2=cross(normal,tissueDx);
float tissueDet=dot(tissueDx,tissueR1);
float microRelief=grain*0.65+fibers*0.35;
vec3 tissueGrad=sign(tissueDet)*(dFdx(microRelief)*tissueR1+dFdy(microRelief)*tissueR2)*0.000085;
normal=normalize(abs(tissueDet)*normal-tissueGrad);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(grain-0.5)*0.16-vesselVein*0.08,0.18,0.75);',
        );
  };
  mat.customProgramCacheKey = () => 'dialens-tissue-v3';
}

/**
 * Creates a physically-based organ material with soft-tissue IOR (1.38),
 * subtle subsurface transmission/attenuation, optional PBR texture maps,
 * freshness-scaled emissive intensity, and a procedural 3D noise fallback.
 */
export function createOrganPhysicalMaterial({
  organ,
  system,
  hovered = false,
  freshness,
  maps,
  proceduralNoise = true,
}: OrganMaterialOptions): THREE.MeshPhysicalMaterial {
  const vessel = system === 'arterial' || system === 'venous';
  const colorHex = baseColorForOrgan(organ, system);

  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: vessel ? 0.31 : 0.38,
    metalness: 0,
    ior: 1.38,
    transmission: transmissionForOrgan(organ, vessel),
    thickness: organ === 'bones' ? 0.45 : vessel ? 0.35 : 0.75,
    attenuationColor: new THREE.Color(colorHex).multiplyScalar(0.82),
    attenuationDistance: 0.14,
    clearcoat: organ === 'bones' ? 0.15 : 0.58,
    clearcoatRoughness: 0.14,
    sheen: 0.36,
    sheenColor: new THREE.Color('#f3b7a6'),
    side: THREE.DoubleSide,
    envMapIntensity: 0.85,
  });

  if (maps?.thicknessMap) mat.thicknessMap = maps.thicknessMap;
  if (maps?.normalMap) mat.normalMap = maps.normalMap;
  if (maps?.roughnessMap) mat.roughnessMap = maps.roughnessMap;
  if (maps?.aoMap) mat.aoMap = maps.aoMap;

  if (proceduralNoise && !maps?.normalMap && !maps?.roughnessMap) {
    applyProceduralTissueNoise(mat);
  }

  const clampedFreshness =
    freshness === undefined ? undefined : Math.max(0, Math.min(1, freshness));
  const freshnessGlow = clampedFreshness !== undefined ? clampedFreshness * 0.06 : 0;

  mat.emissive = new THREE.Color('#568e87');
  mat.emissiveIntensity = hovered
    ? Math.max(0.12, freshnessGlow + 0.08)
    : freshnessGlow;

  return mat;
}

const HEART_HZ = 68 / 60;
const LUNGS_HZ = 14 / 60;

/**
 * Applies subtle cardiac (~68 BPM) or respiratory (~14 breaths/min) motion
 * to an organ group. Resets scale to 1 when `reducedMotion` is true.
 */
export function updateOrganPulse(
  group: THREE.Object3D,
  organId: string,
  timeSec: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion) {
    group.scale.setScalar(1);
    return;
  }

  if (organId === 'heart') {
    const phase = (timeSec * HEART_HZ) % 1;
    const systole = Math.exp(-Math.pow((phase - 0.14) / 0.07, 2));
    const diastole = 0.45 * Math.exp(-Math.pow((phase - 0.32) / 0.09, 2));
    const scale = 1 + 0.018 * (systole + diastole);
    group.scale.setScalar(scale);
    return;
  }

  if (organId === 'lungs') {
    const breath = 0.5 - 0.5 * Math.cos(timeSec * Math.PI * 2 * LUNGS_HZ);
    const scaleXZ = 1 + 0.016 * breath;
    const scaleY = 1 + 0.008 * breath;
    group.scale.set(scaleXZ, scaleY, scaleXZ);
    return;
  }

  group.scale.setScalar(1);
}
