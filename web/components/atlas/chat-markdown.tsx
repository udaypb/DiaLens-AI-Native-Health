'use client';
import {parseInlineTokens,parseMarkdownBlocks} from '@/lib/chat-markdown';

function InlineContent({text}:{text:string}){
 const tokens=parseInlineTokens(text);
 return <>
  {tokens.map((tok,i)=>{
   if(tok.type==='bold')return <strong key={i}>{tok.text}</strong>;
   if(tok.type==='italic')return <em key={i}>{tok.text}</em>;
   if(tok.type==='code')return <code key={i}>{tok.text}</code>;
   return <span key={i}>{tok.text}</span>;
  })}
 </>;
}

export default function ChatMarkdown({content}:{content:string}){
 const blocks=parseMarkdownBlocks(content);
 if(!blocks.length)return null;
 return <div className="chat-md">
  {blocks.map((block,i)=>{
   if(block.type==='heading')return <h4 key={i}><InlineContent text={block.text}/></h4>;
   if(block.type==='code')return <pre key={i}><code>{block.text}</code></pre>;
   if(block.type==='ul'){
    return <ul key={i}>
     {block.items.map((item,j)=><li key={j}><InlineContent text={item}/></li>)}
    </ul>;
   }
   if(block.type==='ol'){
    return <ol key={i}>
     {block.items.map((item,j)=><li key={j}><InlineContent text={item}/></li>)}
    </ol>;
   }
   return <p key={i}><InlineContent text={block.text}/></p>;
  })}
 </div>;
}
