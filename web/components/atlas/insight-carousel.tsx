'use client';

import {Children, useCallback, useEffect, useState, useRef, type ReactNode} from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import {ArrowLeft, ArrowRight} from 'lucide-react';

/** One readable card at a time; touch, trackpad, keyboard and buttons share one index. */
export default function InsightCarousel({children, label, index, onIndex, initialIndex=0, hideNavigation=false}: {
 children: ReactNode; label: string; index?: number; initialIndex?: number; onIndex?: (index: number) => void; hideNavigation?: boolean;
}) {
 const slides = Children.toArray(children);
 const startIndex=useRef(index ?? initialIndex);
 const onIndexRef=useRef(onIndex);onIndexRef.current=onIndex;
 const [viewport, api] = useEmblaCarousel({align: 'center', startIndex: startIndex.current, duration: 28, watchDrag: (_, event) => !(event.target instanceof Element && event.target.closest('input,select,textarea,button,a,summary'))});
 const [current, setCurrent] = useState(0);
 const select = useCallback(() => {if(api){setCurrent(api.selectedScrollSnap());onIndexRef.current?.(api.selectedScrollSnap());}}, [api]);
 useEffect(() => {if(!api)return;select();api.on('select', select).on('reInit', select);return () => {api.off('select', select).off('reInit', select);};}, [api, select]);
 useEffect(() => {if(api && index !== undefined && api.selectedScrollSnap() !== index)api.scrollTo(index,matchMedia('(prefers-reduced-motion: reduce)').matches);}, [api, index]);
 return <section className="insight-carousel" aria-roledescription="carousel" aria-label={label} onKeyDown={e=>{
  if(e.target instanceof Element && e.target.closest('input,select,textarea,[role=tablist]'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(e.key==='ArrowLeft')api?.scrollPrev(matchMedia('(prefers-reduced-motion: reduce)').matches);else api?.scrollNext(matchMedia('(prefers-reduced-motion: reduce)').matches);}
 }}>
  <div className="insight-viewport" ref={viewport}><div className="insight-track">{slides.map((slide,i)=><div className="insight-slide" key={i} role="group" aria-roledescription="slide" aria-label={`${i+1} of ${slides.length}`} inert={i!==current}><div className="insight-card">{slide}</div></div>)}</div></div>
  {!hideNavigation && <div className="insight-navigation"><button aria-label={`Previous ${label}`} disabled={current===0} onClick={()=>api?.scrollPrev(matchMedia('(prefers-reduced-motion: reduce)').matches)}><ArrowLeft size={16}/><span>Prev</span></button><div className="insight-dots" role="tablist" aria-label={`${label} pages`}>{slides.map((_,i)=><button key={i} role="tab" aria-selected={i===current} aria-label={`${label} ${i+1} of ${slides.length}`} className={i===current?'active':''} onClick={()=>api?.scrollTo(i,matchMedia('(prefers-reduced-motion: reduce)').matches)}/>)}</div><span className="insight-count" aria-live="polite"><b>{current+1}</b> / {slides.length} {label}s</span><button aria-label={`Next ${label}`} disabled={current>=slides.length-1} onClick={()=>api?.scrollNext(matchMedia('(prefers-reduced-motion: reduce)').matches)}><span>Next</span><ArrowRight size={16}/></button></div>}
 </section>;
}
