'use client';
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react';
import {GripHorizontal} from 'lucide-react';

type Pos={x:number;y:number;w:number};
type Props={className?:string;children:ReactNode};

function clampPos(x:number,y:number,w:number,parentW:number,parentH:number){
 const minX=8,maxX=Math.max(minX,parentW-w-8);
 const minY=8,maxY=Math.max(minY,parentH-56);
 return{x:Math.min(maxX,Math.max(minX,x)),y:Math.min(maxY,Math.max(minY,y))};
}

/** Floating atlas card that can be dragged anywhere inside its viewport container. */
export default function DraggableCard({className='',children}:Props){
 const cardRef=useRef<HTMLElement>(null);
 const [pos,setPos]=useState<Pos|null>(null);
 const [dragging,setDragging]=useState(false);
 const dragRef=useRef<{pointerId:number;startX:number;startY:number;origX:number;origY:number;w:number;parentW:number;parentH:number}|null>(null);

 useEffect(()=>{
  if(!pos)return;
  const onResize=()=>{
   const el=cardRef.current,parent=el?.offsetParent as HTMLElement|null;
   if(!el||!parent)return;
   const next=clampPos(pos.x,pos.y,pos.w,parent.clientWidth,parent.clientHeight);
   if(next.x!==pos.x||next.y!==pos.y)setPos({...pos,...next});
  };
  window.addEventListener('resize',onResize);
  return()=>window.removeEventListener('resize',onResize);
 },[pos]);

 const onPointerDown=(e:ReactPointerEvent<HTMLDivElement>)=>{
  if(e.button!==0)return;
  const target=e.target as HTMLElement|null;
  if(target?.closest('button,a,input,select,textarea,[role="switch"]'))return;
  const el=cardRef.current,parent=el?.offsetParent as HTMLElement|null;
  if(!el||!parent)return;
  const rect=el.getBoundingClientRect(),parentRect=parent.getBoundingClientRect();
  const origX=pos?pos.x:rect.left-parentRect.left;
  const origY=pos?pos.y:rect.top-parentRect.top;
  const w=pos?pos.w:rect.width;
  dragRef.current={
   pointerId:e.pointerId,
   startX:e.clientX,
   startY:e.clientY,
   origX,
   origY,
   w,
   parentW:parent.clientWidth,
   parentH:parent.clientHeight,
  };
  e.currentTarget.setPointerCapture(e.pointerId);
  setDragging(true);
 };

 const onPointerMove=(e:ReactPointerEvent<HTMLDivElement>)=>{
  const d=dragRef.current;
  if(!d||d.pointerId!==e.pointerId)return;
  const next=clampPos(d.origX+(e.clientX-d.startX),d.origY+(e.clientY-d.startY),d.w,d.parentW,d.parentH);
  setPos({x:next.x,y:next.y,w:d.w});
 };

 const endDrag=(e:ReactPointerEvent<HTMLDivElement>)=>{
  const d=dragRef.current;
  if(!d||d.pointerId!==e.pointerId)return;
  dragRef.current=null;
  setDragging(false);
  if(e.currentTarget.hasPointerCapture(e.pointerId)){
   e.currentTarget.releasePointerCapture(e.pointerId);
  }
 };

 const style=pos?{left:`${pos.x}px`,top:`${pos.y}px`,right:'auto',bottom:'auto',width:`${pos.w}px`}:undefined;

 return(
  <aside
   ref={cardRef}
   className={className}
   data-dragged={pos?'true':undefined}
   data-dragging={dragging?'true':undefined}
   style={style}
  >
   <div
    className="selection-drag-handle"
    role="presentation"
    title="Drag to move · Double-click to reset"
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={endDrag}
    onPointerCancel={endDrag}
    onDoubleClick={()=>setPos(null)}
   >
    <GripHorizontal size={15}/>
   </div>
   {children}
  </aside>
 );
}
