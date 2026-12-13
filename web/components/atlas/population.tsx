'use client';
import {useEffect,useState} from 'react';
import {BarChart,Bar,ResponsiveContainer,XAxis,YAxis,Tooltip,CartesianGrid,Legend} from 'recharts';
import {metrics,normalized,type Measurement} from '@/lib/health';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';

type Cohort={metric:string;sex:string;ageLow:number;ageHigh:number;n:number;p10:number;p25:number;median:number;p75:number;p90:number};

function clampPct(value:number,min:number,max:number):number{
 if(!Number.isFinite(value)||max<=min)return 50;
 return Math.max(3,Math.min(97,((value-min)/(max-min))*100));
}

function VisualBandBar({
 leftLabel,
 rightLabel,
 bandLeftPct,
 bandWidthPct,
 markerPct,
 markerText,
 ticks,
}:{
 leftLabel?:string;
 rightLabel?:string;
 bandLeftPct:number;
 bandWidthPct:number;
 markerPct?:number;
 markerText?:string;
 ticks:{pct:number;label:string;value:string;title?:string}[];
}){
 return <div style={{padding:'14px 14px 10px',borderRadius:'12px',background:'#f7fafb',border:'1px solid #e1eaed'}}>
  <div style={{position:'relative',height:'18px',marginBottom:'8px',borderRadius:'999px',background:'#e8eff2'}}>
   <div style={{position:'absolute',top:0,bottom:0,left:`${bandLeftPct}%`,width:`${bandWidthPct}%`,borderRadius:'999px',background:'linear-gradient(90deg,#9ec7ba,#6ba398)'}}/>
   {ticks.map(t=><div key={t.label} style={{position:'absolute',top:'-2px',bottom:'-2px',left:`${t.pct}%`,width:'2px',background:'#ffffffcc',transform:'translateX(-50%)'}}/>)}
   {markerPct!==undefined&&<div title={markerText} style={{position:'absolute',top:'50%',left:`${markerPct}%`,width:'14px',height:'14px',borderRadius:'50%',background:'#264a55',border:'2.5px solid #fff',boxShadow:'0 2px 6px #1a333b44',transform:'translate(-50%,-50%)'}}/>}
  </div>
  <div style={{display:'flex',justifyContent:'space-between',gap:'6px',fontSize:'11px',color:'#5b727d'}}>
   {ticks.map(t=><div key={t.label} title={t.title} style={{textAlign:'center',flex:1}}>
    <div style={{fontSize:'9px',textTransform:'uppercase',letterSpacing:'0.5px',color:'#8599a3'}}>{t.label}</div>
    <strong style={{fontSize:'12px',color:'#264a55'}}>{t.value}</strong>
   </div>)}
  </div>
  {(leftLabel||rightLabel)&&<div style={{display:'flex',justifyContent:'space-between',fontSize:'10px',color:'#7d929c',marginTop:'6px'}}><span>{leftLabel}</span><span>{rightLabel}</span></div>}
 </div>;
}

export default function Population({
 metric,
 latestByMetricMap,
 onSelectMetric,
 initialAge='35',
 initialSex='female',
}:{
 metric:string;
 latestByMetricMap:Record<string,Measurement|undefined>;
 onSelectMetric:(id:string)=>void;
 initialAge?:string;
 initialSex?:'male'|'female';
}){
 const [age,setAge]=useState(initialAge),[sex,setSex]=useState(initialSex),[query,setQuery]=useState(''),[onlyMeasured,setOnlyMeasured]=useState(false),[cohorts,setCohorts]=useState<Cohort[]>([]),[global,setGlobal]=useState<any[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[country,setCountry]=useState('USA');
 useEffect(()=>{fetch('/data/nhanes.json').then(r=>r.json()).then((d:any)=>setCohorts(d.cohorts)).catch(()=>setError('Cohort data could not load.'));fetch('/data/who-bmi.json').then(r=>r.json()).then((d:any)=>setGlobal(d.value)).catch(()=>{})},[]);

 const latest=latestByMetricMap[metric];
 const cohort=cohorts.find(c=>c.metric===metric&&c.sex===sex&&Number(age)>=c.ageLow&&Number(age)<=c.ageHigh);
 const current=latest?normalized(latest):undefined;
 const compatible=current?.unit.toLowerCase()===metrics[metric].unit.toLowerCase();

 const rows=Object.entries(metrics).filter(([id,m])=>{
  if(onlyMeasured&&!latestByMetricMap[id])return false;
  if(!query.trim())return true;
  return m.name.toLowerCase().includes(query.trim().toLowerCase())||id.toLowerCase().includes(query.trim().toLowerCase());
 });

 const [typLow,typHigh]=metrics[metric].typical;
 const typSpan=Math.max(1e-4,typHigh-typLow);
 const typMin=typLow-typSpan*0.4;
 const typMax=typHigh+typSpan*0.4;

 const countryName=(code:string)=>({'USA':'United States','IND':'India','GBR':'United Kingdom','JPN':'Japan','BRA':'Brazil','AUS':'Australia','CAN':'Canada','DEU':'Germany','FRA':'France','CHN':'China','ZAF':'South Africa'} as Record<string,string>)[code]||code;
 const countries=[...new Set(global.map(r=>r.SpatialDim))].sort();
 const selectedCountries=[country,...['USA','IND','JPN','BRA','GBR'].filter(c=>c!==country)].slice(0,6);
 const worldwide=selectedCountries.map(c=>{const rows=global.filter(r=>r.SpatialDim===c);const year=Math.max(...rows.map(r=>r.TimeDim));return {name:countryName(c),year,male:rows.find(r=>r.TimeDim===year&&r.Dim1==='SEX_MLE')?.NumericValue,female:rows.find(r=>r.TimeDim===year&&r.Dim1==='SEX_FMLE')?.NumericValue}}).filter(r=>Number.isFinite(r.year));

 async function refresh(){setBusy(true);setError('');try{const r=await fetch('/api/population',{signal:AbortSignal.timeout(15000),credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();const data:any=await r.json();if(!Array.isArray(data.value)||!data.value.length)throw Error();setGlobal(data.value)}catch{setError('WHO could not be reached. The dated local snapshot remains available.')}finally{setBusy(false)}}

 return <section className="population pop-split">
  <div className="pop-sidebar">
   <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
    <input type="search" aria-label="Filter measurements" placeholder="Filter metrics…" value={query} onChange={e=>setQuery(e.target.value)} style={{flex:1,minWidth:0,padding:'6px 10px',borderRadius:'8px',border:'1px solid #d8e2e6',fontSize:'12px',background:'#fff'}}/>
    <button type="button" className={onlyMeasured?'primary':'secondary'} style={{minHeight:'30px',padding:'4px 9px',fontSize:'11px',whiteSpace:'nowrap'}} onClick={()=>setOnlyMeasured(v=>!v)}>{onlyMeasured?'Measured':'All ('+Object.keys(metrics).length+')'}</button>
   </div>
   <div className="pop-list">
    {rows.map(([id,m])=>{
     const raw=latestByMetricMap[id];const norm=raw?normalized(raw):undefined;
     const c=cohorts.find(x=>x.metric===id&&x.sex===sex&&Number(age)>=x.ageLow&&Number(age)<=x.ageHigh);
     const [lo,hi]=m.typical;
     const minR=c?c.p10:lo-(hi-lo)*0.35;
     const maxR=c?c.p90:hi+(hi-lo)*0.35;
     const bandStart=c?clampPct(c.p25,minR,maxR):clampPct(lo,minR,maxR);
     const bandEnd=c?clampPct(c.p75,minR,maxR):clampPct(hi,minR,maxR);
     const dotPct=norm?clampPct(norm.value,minR,maxR):undefined;
     const active=id===metric;
     return <button type="button" key={id} onClick={()=>onSelectMetric(id)} className={'pop-row '+(active?'active':'')}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:'6px'}}>
       <strong>{m.name}</strong>
       <span>{norm?`${norm.value.toFixed(1)} ${norm.unit}`:'—'}</span>
      </div>
      <div className="pop-mini-bar">
       <i style={{left:`${bandStart}%`,width:`${Math.max(8,bandEnd-bandStart)}%`}}/>
       {dotPct!==undefined&&<b style={{left:`${dotPct}%`}}/>}
      </div>
     </button>;
    })}
    {!rows.length&&<p className="fine" style={{textAlign:'center',padding:'12px'}}>No matching measurements.</p>}
   </div>
  </div>

  <div className="pop-detail">
   {rows.length===0?<div className="pop-empty"><p className="empty-note">No measurements match your current filter. Clear the search or switch back to all metrics to compare population bands.</p></div>:<Tabs defaultValue="peers" style={{display:'flex',flexDirection:'column',gap:'8px'}}>
    <div style={{display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:'8px',marginBottom:'10px'}}>
     <TabsList style={{margin:0}}><TabsTrigger value="peers">Population &amp; reference</TabsTrigger><TabsTrigger value="world">Around the world</TabsTrigger></TabsList>
     <div style={{display:'flex',gap:'8px',alignItems:'center',fontSize:'12px',color:'#58707c'}}>
      <label style={{display:'inline-flex',alignItems:'center',gap:'4px'}}>Age <input type="number" min="20" max="79" value={age} onChange={e=>setAge(e.target.value)} style={{width:'52px',padding:'4px 6px',borderRadius:'6px',border:'1px solid #d8e2e6',background:'#fff',fontSize:'12px'}}/></label>
      <label style={{display:'inline-flex',alignItems:'center',gap:'4px'}}>Sex <select value={sex} onChange={e=>setSex(e.target.value as 'male'|'female')} style={{padding:'4px 6px',borderRadius:'6px',border:'1px solid #d8e2e6',background:'#fff',fontSize:'12px'}}><option value="female">Female</option><option value="male">Male</option></select></label>
     </div>
    </div>

    <TabsContent value="peers">
     <div className="cohort-title" style={{marginBottom:'10px'}}>
      <strong>{metrics[metric].name}</strong>
      <span>{cohort?`CDC NHANES · ${cohort.ageLow}–${cohort.ageHigh} yrs · ${sex} · n = ${cohort.n}`:`General educational reference · ${metrics[metric].unit}`}</span>
     </div>

     {cohort?<VisualBandBar
      bandLeftPct={clampPct(cohort.p25,cohort.p10,cohort.p90)}
      bandWidthPct={Math.max(8,clampPct(cohort.p75,cohort.p10,cohort.p90)-clampPct(cohort.p25,cohort.p10,cohort.p90))}
      markerPct={current&&compatible?clampPct(current.value,cohort.p10,cohort.p90):undefined}
      markerText={current&&compatible?`Your latest: ${current.value.toFixed(2)} ${current.unit}`:undefined}
      ticks={[
       {pct:0,label:'P10',value:cohort.p10.toFixed(1),title:'10th percentile — 10% of this reference cohort falls below this value'},
       {pct:clampPct(cohort.p25,cohort.p10,cohort.p90),label:'P25',value:cohort.p25.toFixed(1),title:'25th percentile — lower edge of the middle 50% of this cohort'},
       {pct:clampPct(cohort.median,cohort.p10,cohort.p90),label:'Median',value:cohort.median.toFixed(1),title:'50th percentile — half of this reference cohort is below and half is above'},
       {pct:clampPct(cohort.p75,cohort.p10,cohort.p90),label:'P75',value:cohort.p75.toFixed(1),title:'75th percentile — upper edge of the middle 50% of this cohort'},
       {pct:100,label:'P90',value:cohort.p90.toFixed(1),title:'90th percentile — 90% of this reference cohort falls below this value'},
      ]}
      leftLabel={`${metrics[metric].unit} · Shaded bar = middle 50% (P25–P75)`}
      rightLabel={current&&compatible?'● = Your latest':undefined}
     />:<VisualBandBar
      bandLeftPct={clampPct(typLow,typMin,typMax)}
      bandWidthPct={Math.max(10,clampPct(typHigh,typMin,typMax)-clampPct(typLow,typMin,typMax))}
      markerPct={current&&compatible?clampPct(current.value,typMin,typMax):undefined}
      markerText={current&&compatible?`Your latest: ${current.value.toFixed(2)} ${current.unit}`:undefined}
      ticks={[
       {pct:15,label:'Band Low',value:String(typLow)},
       {pct:50,label:'Midpoint',value:((typLow+typHigh)/2).toFixed(1)},
       {pct:85,label:'Band High',value:String(typHigh)},
      ]}
      leftLabel={`${metrics[metric].unit} · General reference band (no NHANES cohort)`}
      rightLabel={current&&compatible?'● = Your latest':undefined}
     />}

     {current&&compatible&&<p className="comparison-result" style={{marginTop:'10px'}}>Your latest: <strong>{current.value.toFixed(2)} {current.unit}</strong> · {cohort?(current.value<cohort.p10?'Below this cohort’s 10th percentile':current.value>cohort.p90?'Above this cohort’s 90th percentile':'Within this cohort’s 10th–90th percentile'):(current.value<typLow?'Below typical reference band':current.value>typHigh?'Above typical reference band':'Within typical reference band')}.</p>}
     <p className="fine">Descriptive context only, not personalized treatment targets. {cohort?'Source: CDC NHANES 2017–2018 (US adults 20–79).':'General adult reference interval.'}</p>
    </TabsContent>

    <TabsContent value="world">
     {metric!=='bmi'&&<p className="fine" style={{margin:'0 0 8px',padding:'6px 10px',borderRadius:'8px',background:'#f4f8f9',border:'1px solid #dce6ea'}}>Global WHO comparative data is currently available for BMI only (showing mean adult BMI below).</p>}
     <div className="world-header"><div><strong>Mean adult BMI by country</strong><p className="fine">WHO GHO · kg/m² · Adults 18+</p></div><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(c=><option key={c} value={c}>{countryName(c)}</option>)}</select></label><button className="secondary" disabled={busy} onClick={()=>void refresh()}>{busy?'Refreshing…':'Refresh WHO'}</button></div>
     {worldwide.length?<div className="world-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={worldwide}><CartesianGrid stroke="#e1e8e9" vertical={false}/><XAxis dataKey="name" stroke="#91a8aa" fontSize={11} tickLine={false}/><YAxis domain={[0,'auto']} stroke="#91a8aa" fontSize={11} width={35}/><Tooltip contentStyle={{background:'#ffffff',border:'1px solid #dce6e7',borderRadius:8}}/><Legend/><Bar name="Female" dataKey="female" fill="#91b9a7" radius={[4,4,0,0]}/><Bar name="Male" dataKey="male" fill="#739daf" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>:<p className="empty-note">No snapshot available. Refresh to request public WHO data.</p>}
     <p className="fine">Country-level ecological averages only (not individual targets); survey years vary by country: {worldwide.map(r=>`${r.name} (${r.year})`).join(' · ')}.</p>
    </TabsContent>
   </Tabs>}
   {error&&<p role="status" className="error-message">{error}</p>}
  </div>
 </section>;
}
