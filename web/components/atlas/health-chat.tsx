'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {FileText,MessageSquare,Send,Sparkles,Trash2,X} from 'lucide-react';
import ChatMarkdown from '@/components/atlas/chat-markdown';
import type {HealthRecord,Measurement} from '@/lib/health';
import type {OrganId,OrganState} from '@/lib/organ';
import {classifyChatIntent,detectUrgentSymptoms,extractRelatedLinks,fallbackSummaryReply,type HealthContextInput} from '@/lib/ai-context';
import {gpuAvailable,streamHealthChat,type ChatTurn} from '@/lib/ai-parse';

export type AiEngineState='idle'|'loading'|'ready'|'unsupported'|'error';

interface ChatMessage extends ChatTurn{
 id:string;
 urgent?:boolean;
 question?:string;
}

interface HealthChatProps{
 organStates:Record<OrganId,OrganState>;
 measurements:Measurement[];
 records:HealthRecord[];
 userAge?:number;
 demo:boolean;
 aiState:AiEngineState;
 aiProgress:string;
 hasCachedModel:boolean;
 onWarmUp:()=>Promise<boolean>;
 onClearModel:()=>Promise<void>;
 onSelectMetric?:(metricId:string)=>void;
 onSelectOrgan?:(organId:OrganId)=>void;
 onOpenRecords?:()=>void;
}

const STARTER_PROMPTS=[
 'Summarize my latest markers',
 'Which markers are outside range?',
 'What affects my heart score?',
];

const PREP_ORGANS=[
 {id:'heart',label:'Heart',color:'#c9685b'},
 {id:'lungs',label:'Lungs',color:'#5c9bb0'},
 {id:'brain',label:'Brain',color:'#7d6fb5'},
 {id:'kidneys',label:'Kidneys',color:'#5e9c86'},
] as const;

function OrganGlyph({id,color}:{id:(typeof PREP_ORGANS)[number]['id'];color:string}){
 if(id==='heart'){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
   <path d="M24 40s-13-7.8-15.6-16.7C6.6 17.2 10.6 11 16.5 11c3.3 0 6 1.8 7.5 4.4C25.5 12.8 28.2 11 31.5 11 37.4 11 41.4 17.2 39.6 23.3 37 32.2 24 40 24 40z" fill={color} fillOpacity=".22" stroke={color} strokeWidth="2.4" strokeLinejoin="round"/>
   <path d="M24 15v21M18 22c2.5 1.2 4 3.4 6 6" stroke={color} strokeWidth="1.8" strokeLinecap="round" fill="none"/>
  </svg>;
 }
 if(id==='lungs'){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
   <path d="M24 9v14M24 18l-6 4M24 18l6 4" stroke={color} strokeWidth="2.2" strokeLinecap="round"/>
   <path d="M21 18c-5.5 1-11 7.5-11 15.5 0 3.2 2.2 5.5 5.4 5.5 2.7 0 5.6-1.8 5.6-5.2V18zM27 18c5.5 1 11 7.5 11 15.5 0 3.2-2.2 5.5-5.4 5.5-2.7 0-5.6-1.8-5.6-5.2V18z" fill={color} fillOpacity=".22" stroke={color} strokeWidth="2.2" strokeLinejoin="round"/>
  </svg>;
 }
 if(id==='brain'){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
   <path d="M24 11c-6.8 0-12 4.6-12 10.6 0 3 1.4 5.6 3.5 7.4-.3 3.2 2 6.2 5.4 6.7 1.3.2 2.3-.3 3.1-1 .8.7 1.8 1.2 3.1 1 3.4-.5 5.7-3.5 5.4-6.7 2.1-1.8 3.5-4.4 3.5-7.4C36 15.6 30.8 11 24 11z" fill={color} fillOpacity=".22" stroke={color} strokeWidth="2.2" strokeLinejoin="round"/>
   <path d="M24 12v22M17 19c2 .5 3.5 1.8 4 3.5M31 19c-2 .5-3.5 1.8-4 3.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" fill="none"/>
  </svg>;
 }
 return <svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M18 13c-4.5 0-8 4.4-8 11s3.5 11 8 11c2.5 0 4-1.5 4-4 0-1.9-1.5-3-1.5-7s1.5-5.1 1.5-7c0-2.5-1.5-4-4-4zM30 13c4.5 0 8 4.4 8 11s-3.5 11-8 11c-2.5 0-4-1.5-4-4 0-1.9 1.5-3 1.5-7s-1.5-5.1-1.5-7c0-2.5 1.5-4 4-4z" fill={color} fillOpacity=".22" stroke={color} strokeWidth="2.2" strokeLinejoin="round"/>
 </svg>;
}

function OrganPrepLoader({progressText}:{progressText:string}){
 const [organIdx,setOrganIdx]=useState(0);
 useEffect(()=>{
  const id=setInterval(()=>setOrganIdx(i=>(i+1)%PREP_ORGANS.length),1350);
  return()=>clearInterval(id);
 },[]);
 const active=PREP_ORGANS[organIdx]!;
 const pctMatch=progressText.match(/(\d+)%/);
 const pct=pctMatch?Math.max(2,Math.min(100,Number(pctMatch[1]))):undefined;

 return <div className="organ-prep-loader" role="status" aria-live="polite">
  <div className="organ-prep-stage" aria-hidden="true">
   <div className="organ-prep-spinner"/>
   <div className="organ-prep-core" key={active.id}>
    <OrganGlyph id={active.id} color={active.color}/>
   </div>
  </div>
  <div className="organ-prep-copy">
   <strong>Setting up AI for you</strong>
   <span>{progressText||'Preparing local assistant…'}</span>
   <small>Loading {active.label.toLowerCase()} &amp; biomarker context locally</small>
  </div>
  <div className="organ-prep-bar" aria-hidden="true">
   <div className={pct!==undefined?'fill':'fill indeterminate'} style={pct!==undefined?{width:`${pct}%`}:undefined}/>
  </div>
 </div>;
}

export default function HealthChat({
 organStates,
 measurements,
 records,
 userAge,
 demo,
 aiState,
 aiProgress,
 hasCachedModel,
 onWarmUp,
 onClearModel,
 onSelectMetric,
 onSelectOrgan,
 onOpenRecords,
}:HealthChatProps){
 const [open,setOpen]=useState(false);
 const [input,setInput]=useState('');
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [busy,setBusy]=useState(false);
 const [clearing,setClearing]=useState(false);
 const [clearedNotice,setClearedNotice]=useState('');
 const [chatProgress,setChatProgress]=useState('');
 const [error,setError]=useState('');
 const scrollRef=useRef<HTMLDivElement>(null);
 const inputRef=useRef<HTMLTextAreaElement>(null);
 const suppressAutoWarmRef=useRef(false);

 const healthInput=useMemo<HealthContextInput>(
  ()=>({organStates,measurements,records,userAge,demo}),
  [organStates,measurements,records,userAge,demo],
 );

 const linksByMessageId=useMemo(()=>{
  const map=new Map<string,ReturnType<typeof extractRelatedLinks>>();
  messages.forEach((m,idx)=>{
   const isStreaming=busy&&idx===messages.length-1&&m.role==='assistant';
   if(m.role!=='assistant'||isStreaming||!m.content||classifyChatIntent(m.question||'')==='greeting')return;
   map.set(m.id,extractRelatedLinks(`${m.question||''}\n${m.content}`,{records,measurements}));
  });
  return map;
 },[messages,busy,records,measurements]);

 useEffect(()=>{
  if(scrollRef.current){
   scrollRef.current.scrollTop=scrollRef.current.scrollHeight;
  }
 },[messages,open,busy]);

 useEffect(()=>{
  if(open){
   setTimeout(()=>inputRef.current?.focus(),60);
   if(aiState==='idle'&&gpuAvailable()&&!suppressAutoWarmRef.current){
    void onWarmUp();
   }
  }else{
   suppressAutoWarmRef.current=false;
   setClearedNotice('');
  }
 },[open,aiState,onWarmUp]);

 async function handleClearCache(){
  if(busy||clearing)return;
  suppressAutoWarmRef.current=true;
  setClearing(true);
  setError('');
  try{
   await onClearModel();
   setClearedNotice('Downloaded AI cache cleared from this browser.');
  }catch{
   setError('Could not clear cached model storage.');
  }finally{
   setClearing(false);
  }
 }

 async function sendQuestion(rawText:string){
  const question=rawText.trim();
  if(!question||busy)return;
  setError('');
  setInput('');
  const urgent=detectUrgentSymptoms(question);
  const userMsg:ChatMessage={id:crypto.randomUUID(),role:'user',content:question};
  const assistantId=crypto.randomUUID();
  const historyForModel=messages.map(({role,content})=>({role,content}));

  setMessages(prev=>[...prev,userMsg,{id:assistantId,role:'assistant',content:'',urgent,question}]);

  if(!gpuAvailable()){
   const reply=fallbackSummaryReply(measurements,organStates,question);
   setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,content:reply}:m));
   return;
  }

  setBusy(true);
  setChatProgress(aiState==='ready'?'Thinking…':'Setting up AI for you…');
  try{
   const full=await streamHealthChat({
    history:historyForModel,
    question,
    healthInput,
    onProgress:setChatProgress,
    onToken:partial=>{
     setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,content:partial}:m));
    },
   });
   setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,content:full}:m));
  }catch(e){
   const msg=e instanceof Error?e.message:'Local AI could not respond.';
   setError(msg);
   const fallback=fallbackSummaryReply(measurements,organStates,question);
   setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,content:fallback}:m));
  }finally{
   setBusy(false);
   setChatProgress('');
  }
 }

 const statusLabel=
  aiState==='ready'?'Local AI ready':
  aiState==='loading'?(aiProgress||'Setting up AI for you…'):
  aiState==='unsupported'?'WebGPU unavailable (summary mode)':
  aiState==='error'?'AI setup failed':
  'On-device AI · Private';

 return <>
  {!open&&<button
   type="button"
   className="health-chat-launcher"
   aria-label="Open Ask DiaLens health chat"
   onClick={()=>setOpen(true)}
  >
   <MessageSquare size={15} aria-hidden="true"/>
   <span>Ask AI</span>
   <i className="chat-dot" data-state={aiState} aria-hidden="true"/>
  </button>}

  {open&&<section className="health-chat-panel" role="dialog" aria-label="Ask DiaLens local health chat">
   <header className="health-chat-head">
    <div>
     <strong><Sparkles size={14} aria-hidden="true"/> Ask DiaLens</strong>
     <span className="health-chat-status" data-state={aiState}>
      <i className="chat-dot" data-state={aiState} aria-hidden="true"/>
      {busy&&chatProgress?chatProgress:statusLabel}
     </span>
    </div>
    <div style={{display:'flex',alignItems:'center',gap:'4px'}}>
     {(aiState==='ready'||hasCachedModel)&&<button
      type="button"
      className="icon-button"
      disabled={busy||clearing}
      aria-label="Clear downloaded AI model"
      title="Clear downloaded AI model from browser cache"
      onClick={()=>void handleClearCache()}
     >
      <Trash2 size={15}/>
     </button>}
     <button type="button" className="icon-button" aria-label="Close health chat" onClick={()=>setOpen(false)}>
      <X size={16}/>
     </button>
    </div>
   </header>

   <div className="health-chat-body" ref={scrollRef}>
    {clearedNotice&&<p className="health-chat-cleared" role="status">{clearedNotice}</p>}
    {messages.length===0&&aiState==='loading'&&<OrganPrepLoader progressText={aiProgress}/>}
    {messages.length===0&&<div className="health-chat-welcome">
     {aiState!=='loading'&&<p>Ask about your latest lab markers, reference bands, or organ scores. Answers are generated locally from your loaded records.</p>}
     {aiState==='idle'&&gpuAvailable()&&<button type="button" className="secondary health-chat-preload" onClick={()=>{suppressAutoWarmRef.current=false;setClearedNotice('');void onWarmUp();}}>
      Set up local AI now (~574 MB cached locally)
     </button>}
     <div className="health-chat-starters">
      {STARTER_PROMPTS.map(p=><button key={p} type="button" disabled={aiState==='loading'||busy} onClick={()=>void sendQuestion(p)}>{p}</button>)}
     </div>
    </div>}

    {messages.map(m=>{
     const related=linksByMessageId.get(m.id)??null;
     const hasAnyLinks=!!related&&(related.organs.length>0||related.metrics.length>0||related.records.length>0);
     return <div key={m.id} className={'health-chat-msg '+m.role}>
      {m.urgent&&<div className="health-chat-urgent" role="alert">
       If you are having severe chest pain, trouble breathing, or sudden weakness, seek immediate medical care or call emergency services.
      </div>}
      <div className="health-chat-bubble">
       {m.role==='assistant'
        ?(m.content?<ChatMarkdown content={m.content}/>:(busy?'…':''))
        :m.content}
      </div>
      {hasAnyLinks&&related&&<div className="chat-links" aria-label="Related items in DiaLens">
       {related.organs.map(o=><button key={'org-'+o.id} type="button" className="chat-link-chip organ" onClick={()=>onSelectOrgan?.(o.id)}>{o.label}</button>)}
       {related.metrics.map(met=><button key={'met-'+met.id} type="button" className="chat-link-chip metric" onClick={()=>onSelectMetric?.(met.id)}>{met.label}</button>)}
       {related.records.map(rec=><button key={'rec-'+rec.id} type="button" className="chat-link-chip record" onClick={()=>onOpenRecords?.()}><FileText size={11} aria-hidden="true"/><span>{rec.label}{rec.date?` · ${rec.date}`:''}</span></button>)}
      </div>}
     </div>;
    })}

    {error&&<p className="error-message" role="alert" style={{margin:'4px 0 0',fontSize:'11px'}}>{error}</p>}
   </div>

   <form className="health-chat-form" onSubmit={e=>{e.preventDefault();void sendQuestion(input);}}>
    <textarea
     ref={inputRef}
     rows={1}
     aria-label="Ask about your health records and markers"
     placeholder="Ask about your labs, organs, or trends…"
     value={input}
     onChange={e=>setInput(e.target.value)}
     onKeyDown={e=>{
      if(e.key==='Enter'&&!e.shiftKey){
       e.preventDefault();
       void sendQuestion(input);
      }
     }}
    />
    <button type="submit" className="primary" disabled={busy||!input.trim()} aria-label="Send message">
     <Send size={14}/>
    </button>
   </form>
   <p className="health-chat-fine">Runs locally in this browser · Educational context only, not a diagnosis.</p>
  </section>}
 </>;
}
