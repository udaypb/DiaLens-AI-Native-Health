'use client';
import {useMemo} from 'react';
import {BarChart,Bar,Cell,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {Maximize2,Activity,HeartPulse,Sparkles,Upload,ChartNoAxesCombined,FlaskConical,Users,ListChecks,User} from 'lucide-react';
import type {ReactNode} from 'react';
import {metrics,normalized,type Measurement} from '@/lib/health';
import {organs,statusColor,statusLabel,type OrganId,type OrganState} from '@/lib/organ';
import {ageAtDate,computeBmiForAge,defaultProfile,type UserProfile} from '@/lib/profile';

interface HealthSummaryProps{
 organStates:Record<OrganId,OrganState>;
 measurements:Measurement[];
 freshness:Record<OrganId,number>|undefined;
 userAge?:number;
 profile?:UserProfile;
 mobileScrubber?:ReactNode;
 onFocusOrgan:(id:OrganId)=>void;
 onSelectMetric:(metric:string)=>void;
 onFullScreen3D:()=>void;
 onAddRecord:()=>void;
 onOpenInsights:()=>void;
 onOpenTrends:()=>void;
 onOpenCompare:()=>void;
 onOpenBiomarkers?:()=>void;
 onOpenManager?:()=>void;
 onEditProfile?:()=>void;
 onOpenLab:()=>void;
}

export function HealthSummary({
 organStates,
 measurements,
 freshness,
 userAge,
 profile,
 mobileScrubber,
 onFocusOrgan,
 onSelectMetric,
 onFullScreen3D,
 onAddRecord,
 onOpenInsights,
 onOpenTrends,
 onOpenCompare,
 onOpenBiomarkers,
 onOpenManager,
 onEditProfile,
 onOpenLab,
}:HealthSummaryProps){
 const trackedOrgans=useMemo(
  ()=>organs
   .map(o=>{
    const st=organStates[o.id];
    return {
     id:o.id,
     name:o.name.replace(' & gallbladder','').replace(' & urinary tract','').replace(' & joints',''),
     fullName:o.name,
     status:st.status,
     score:st.score!==undefined?Math.round(st.score*100):null,
     signals:st.signals.length,
     fresh:freshness?.[o.id]??1,
    };
   })
   .filter(o=>o.score!==null),
  [organStates,freshness],
 );

 const overallScore=useMemo(()=>{
  if(!trackedOrgans.length)return null;
  const sum=trackedOrgans.reduce((acc,o)=>acc+(o.score??0),0);
  return Math.round(sum/trackedOrgans.length);
 },[trackedOrgans]);

 const topMetrics=useMemo(()=>{
  const byMetric=new Map<string,Measurement[]>();
  for(const m of measurements){
   if(!metrics[m.metric])continue;
   const norm=normalized(m);
   const arr=byMetric.get(m.metric)??[];
   arr.push(norm);
   byMetric.set(m.metric,arr);
  }
  return [...byMetric.entries()]
   .map(([id,list])=>{
    const sorted=[...list].sort((a,b)=>a.date.localeCompare(b.date));
    const latest=sorted.at(-1)!;
    const prev=sorted.length>1?sorted.at(-2):undefined;
    const [low,high]=latest.low!==undefined&&latest.high!==undefined?[latest.low,latest.high]:metrics[id].typical;
    const inBand=latest.value>=low&&latest.value<=high;
    return {id,name:metrics[id].name,latest,prev,series:sorted.slice(-6),inBand,low,high};
   })
   .slice(0,6);
 },[measurements]);

 const latestBmiRecord=useMemo(()=>{
  const list=measurements.filter(m=>m.metric==='bmi').map(normalized).sort((a,b)=>a.date.localeCompare(b.date));
  return list.at(-1)?.value;
 },[measurements]);

 const effectiveProfile=profile??defaultProfile();
 const effectiveAge=userAge??ageAtDate(effectiveProfile,new Date().toISOString().slice(0,10));
 const bmiSummary=useMemo(
  ()=>computeBmiForAge(effectiveProfile,effectiveAge,latestBmiRecord),
  [effectiveProfile,effectiveAge,latestBmiRecord],
 );

 return <section className="health-summary-card" aria-label="Health summary dashboard">
  <div className="summary-top">
   <div className="summary-hero">
    <div
     className="summary-ring"
     title="Unweighted educational average of tracked organ signal scores (0–100)"
     style={{
      background:overallScore!==null
       ?`conic-gradient(#5e9c86 ${overallScore}%, #e6eef1 0)`
       :'#e6eef1',
     }}
    >
     <div>
      <strong>{overallScore??'—'}</strong>
      <small>INDEX</small>
     </div>
    </div>
    <div>
     <span className="eyebrow"><HeartPulse size={12}/> OVERVIEW</span>
     <h2>Organ health overview</h2>
     <p className="summary-sub">
      {trackedOrgans.length} of {organs.length} organs with reviewed signals
      {userAge!==undefined?` · Age ${userAge}`:''}
     </p>
    </div>
   </div>
   <div className="summary-hero-actions">
    <button type="button" className="primary summary-insights-cta" onClick={onOpenInsights}>
     <ChartNoAxesCombined size={15}/>
     <span>Health insights</span>
    </button>
    <button type="button" className="secondary summary-expand" onClick={onFullScreen3D}>
     <Maximize2 size={14}/>
     <span>Full 3D</span>
    </button>
   </div>
  </div>

  <div className="summary-profile-strip" aria-label="General health and BMI for age">
   <div className="summary-profile-stats">
    <div className="summary-profile-item">
     <span>Age &amp; sex</span>
     <strong>Age {effectiveAge} · {effectiveProfile.referenceSex==='female'?'Female':'Male'} ref</strong>
    </div>
    <div className="summary-profile-item">
     <span>Height &amp; weight</span>
     <strong>
      {effectiveProfile.heightCm?`${effectiveProfile.heightCm} cm`:'— cm'} · {effectiveProfile.weightKg?`${effectiveProfile.weightKg} kg`:'— kg'}
     </strong>
    </div>
    <div className="summary-profile-item" data-status={bmiSummary.status}>
     <span>BMI for age</span>
     <strong>
      {bmiSummary.bmi!==null?`${bmiSummary.bmi} kg/m²`:'Not set'}
      <em> · {bmiSummary.category}</em>
     </strong>
    </div>
   </div>
   <div className="summary-profile-meta">
    <small>{bmiSummary.ageNote}</small>
    {onEditProfile&&(
     <button type="button" className="text-button" onClick={onEditProfile}>
      <User size={13}/> {effectiveProfile.heightCm&&effectiveProfile.weightKg?'Edit profile':'Add height & weight'}
     </button>
    )}
   </div>
  </div>

  {mobileScrubber&&<div className="summary-mobile-scrubber">{mobileScrubber}</div>}

  <div className="summary-chart-box">
   <div className="summary-box-head">
    <strong><Activity size={13}/> Organ signal scores</strong>
    <span>Select a bar to view organ card</span>
   </div>
   {trackedOrgans.length?<div style={{width:'100%',height:'165px'}}>
    <ResponsiveContainer width="100%" height="100%">
     <BarChart data={trackedOrgans} margin={{top:8,right:8,left:-24,bottom:4}}>
      <XAxis dataKey="name" tick={{fontSize:10,fill:'#5a707c'}} axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={40}/>
      <YAxis domain={[0,100]} tick={{fontSize:10,fill:'#8ba0aa'}} axisLine={false} tickLine={false}/>
      <Tooltip
       cursor={{fill:'#eef4f6'}}
       contentStyle={{background:'#fff',border:'1px solid #d8e5e8',borderRadius:'10px',fontSize:'12px'}}
       labelFormatter={(_,payload)=>(payload?.[0]?.payload as {fullName?:string}|undefined)?.fullName??''}
       formatter={(val:unknown)=>[`${String(val)} / 100`,'Score']}
      />
      <Bar dataKey="score" radius={[6,6,0,0]} cursor="pointer" onClick={(entry)=>{const id=(entry as unknown as {id?:OrganId})?.id;if(id)onFocusOrgan(id)}}>
       {trackedOrgans.map(o=><Cell key={o.id} fill={statusColor[o.status]} fillOpacity={Math.max(0.45,o.fresh)}/>)}
      </Bar>
     </BarChart>
    </ResponsiveContainer>
   </div>:<p className="fine">Add a lab report or organ note to populate organ scores.</p>}
  </div>

  <div className="summary-metrics-box">
   <div className="summary-box-head">
    <strong><Sparkles size={13}/> Latest key biomarkers</strong>
    {onOpenBiomarkers?<button type="button" className="text-button" onClick={onOpenBiomarkers}>View all biomarkers →</button>:<span>{topMetrics.length} shown</span>}
   </div>
   <div className="summary-metric-grid">
    {topMetrics.map(m=>{
     const vals=m.series.map(s=>s.value);
     const min=Math.min(...vals,m.low),max=Math.max(...vals,m.high);
     const span=Math.max(1e-4,max-min);
     const pts=vals.map((v,i)=>{
      const x=vals.length>1?(i/(vals.length-1))*100:50;
      const y=26-((v-min)/span)*22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
     }).join(' ');
     const delta=m.prev?m.latest.value-m.prev.value:0;
     return <button type="button" key={m.id} className="summary-metric-tile" onClick={()=>onSelectMetric(m.id)}>
      <div className="tile-head">
       <span>{m.name}</span>
       <i style={{background:m.inBand?'#5e9c86':'#c2a25a'}} title={m.inBand?statusLabel.good:statusLabel.watch}/>
      </div>
      <div className="tile-val">
       <strong>{Number(m.latest.value.toFixed(2))}</strong>
       <small>{m.latest.unit}</small>
       {m.prev&&<em data-pos={delta<=0}>{delta>0?'+':''}{Number(delta.toFixed(2))}</em>}
      </div>
      <svg viewBox="0 0 100 30" className="tile-spark" aria-hidden="true">
       <polyline fill="none" stroke={m.inBand?'#5e9c86':'#c2a25a'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={pts}/>
      </svg>
     </button>;
    })}
   </div>
  </div>

  <div className="summary-actions-row" role="group" aria-label="Quick actions">
   <button type="button" className="primary" onClick={onAddRecord}><Upload size={13}/> Add record</button>
   <button type="button" className="secondary" onClick={onOpenTrends}><Activity size={13}/> Trends</button>
   <button type="button" className="secondary" onClick={onOpenCompare}><Users size={13}/> Compare</button>
   <button type="button" className="secondary" onClick={onOpenLab}><FlaskConical size={13}/> Body lab</button>
   {onOpenManager&&<button type="button" className="secondary" onClick={onOpenManager}><ListChecks size={13}/> Biomarker manager</button>}
  </div>

  <div className="summary-organs-box">
   <div className="summary-box-head">
    <strong><HeartPulse size={13}/> Organs</strong>
    <span>Tap an organ to view its card</span>
   </div>
   <div className="summary-organ-chips">
    {organs.map(o=>{
     const st=organStates[o.id];
     return <button type="button" key={o.id} className="summary-organ-chip" data-status={st.status} title={`${o.name} · ${statusLabel[st.status]}`} onClick={()=>onFocusOrgan(o.id)}>
      <i style={{background:statusColor[st.status]}}/>
      <span>{o.name}</span>
     </button>;
    })}
   </div>
  </div>

  <p className="fine" style={{margin:0}}>Educational summary of reviewed records and reference bands — not a medical diagnosis.</p>
 </section>;
}

export default HealthSummary;
