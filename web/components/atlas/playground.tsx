'use client';
import {RotateCcw,X} from 'lucide-react';
import {Slider} from '@/components/ui/slider';
import {metrics} from '@/lib/health';
import {organById,organs,statusLabel,type OrganState,type OrganId} from '@/lib/organ';
const step:Record<string,number>={hba1c:.1,glucose:1,ldl:1,hdl:1,cholesterol:1,triglycerides:5,alt:1,ast:1,creatinine:.02,egfr:1,hemoglobin:.1,tsh:.05,vitaminD:1,bmi:.1,systolicBp:1,diastolicBp:1,restingHr:1,hrv:1,spo2:.5,sleepHours:.2,vo2Max:1,steps:500};
const bounds:Record<string,[number,number]>={hba1c:[3.5,12],glucose:[40,300],ldl:[30,250],hdl:[20,120],cholesterol:[80,350],triglycerides:[30,500],alt:[5,200],ast:[5,200],creatinine:[.2,3],egfr:[15,130],hemoglobin:[7,20],tsh:[.05,10],vitaminD:[5,80],bmi:[15,45],systolicBp:[80,200],diastolicBp:[45,130],restingHr:[35,130],hrv:[10,140],spo2:[85,100],sleepHours:[3,12],vo2Max:[15,75],steps:[500,25000]};
type Props={open:boolean;values:Record<string,number>;defaults:Record<string,number>;simulated:Record<string,number>|null;reported:string[];states:Record<OrganId,OrganState>;morph:{bulk:number;posture:number;muscle:number;knee:number};onToggle:()=>void;onValue:(metric:string,value:number)=>void;onReset:()=>void;onOrgan:(organ:string)=>void;onSignal:(metric:string)=>void};
export default function Playground({open,values,defaults,simulated,reported,states,morph,onToggle,onValue,onReset,onOrgan,onSignal}:Props){
 if(!open)return null;
 return <div className="lab-dock open">
  <div className="lab-panel">
   <header><div><span className="window-eyebrow">SIMULATION · EDUCATIONAL</span><h3>Body lab</h3><p>Adjust signals and watch organs and posture respond.</p></div><button className="icon-button" aria-label="Close Body lab" onClick={onToggle}><X size={16}/></button></header>
   <div className="lab-organs" aria-label="Organ status">
    {organs.map(o=>{const state=states[o.id];return <button key={o.id} data-status={state.status} onClick={()=>onOrgan(o.id)} title={organById(o.id)?.name+': '+statusLabel[state.status]}><i/>{o.name}</button>})}
   </div>
   <div className="lab-metrics">
    {Object.entries(metrics).map(([id,m])=>{
     const value=values[id]??(m.typical[0]+m.typical[1])/2;
     const [low,high]=bounds[id]||[Math.max(0,m.typical[0]*0.5),m.typical[1]*1.5];
     const metricStep=step[id]??1;
     const inBand=value>=m.typical[0]&&value<=m.typical[1];
     const touched=simulated&&simulated[id]!==undefined&&simulated[id]!==defaults[id];
     return <div className="lab-metric" key={id}>
      <button className="lab-name" onClick={()=>onSignal(id)} title={'What '+m.name+' means'}><span>{m.name}</span>{!reported.includes(id)&&<em>no report</em>}{touched&&<i aria-label="Simulated value"/>}</button>
      <div className="lab-line" data-band={inBand?'in':'out'}><Slider aria-label={m.name+' simulation value'} value={[value]} min={low} max={high} step={metricStep} onValueChange={v=>onValue(id,Array.isArray(v)?v[0]:v)}/><div className="lab-band" style={{left:((m.typical[0]-low)/(high-low)*100)+'%',width:((m.typical[1]-m.typical[0])/(high-low)*100)+'%'}}/></div>
      <b>{Number(value.toFixed(2))}<small> {m.unit}</small></b>
     </div>;
    })}
   </div>
   <div className="lab-morph" aria-hidden="true"><span>Posture</span><i style={{width:morph.posture*100+'%'}}/><span>Bulk</span><i style={{width:morph.bulk*100+'%'}}/><span>Muscle</span><i style={{width:morph.muscle*100+'%'}}/></div>
   <footer><button className="secondary" onClick={onReset}><RotateCcw size={14}/><span>Reset simulated values</span></button><p className="fine">Interactive 3D preview only — never alters your saved records. Statuses use your report ranges when supplied, otherwise general reference bands. Not a diagnosis or a target.</p></footer>
  </div>
 </div>;
}
