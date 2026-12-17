export type MarkdownBlock=
 |{type:'heading';text:string}
 |{type:'paragraph';text:string}
 |{type:'ul';items:string[]}
 |{type:'ol';items:string[]}
 |{type:'code';text:string};

export type InlineToken=
 |{type:'text';text:string}
 |{type:'bold';text:string}
 |{type:'italic';text:string}
 |{type:'code';text:string};

const UL_RE=/^\s*(?:[-*•])\s+(.+)$/;
const OL_RE=/^\s*\d+[.)]\s+(.+)$/;
const HEADING_RE=/^\s*#{1,6}\s+(.+)$/;

export function parseMarkdownBlocks(raw:string):MarkdownBlock[]{
 const lines=raw.replace(/\r\n?/g,'\n').split('\n');
 const blocks:MarkdownBlock[]=[];
 let i=0;

 while(i<lines.length){
  const line=lines[i]!;
  if(!line.trim()){
   i++;
   continue;
  }

  if(line.trimStart().startsWith('```')){
   i++;
   const codeLines:string[]=[];
   while(i<lines.length&&!lines[i]!.trimStart().startsWith('```')){
    codeLines.push(lines[i]!);
    i++;
   }
   if(i<lines.length)i++;
   blocks.push({type:'code',text:codeLines.join('\n')});
   continue;
  }

  const hMatch=HEADING_RE.exec(line);
  if(hMatch){
   blocks.push({type:'heading',text:hMatch[1]!.trim()});
   i++;
   continue;
  }

  if(UL_RE.test(line)){
   const items:string[]=[];
   while(i<lines.length){
    const m=UL_RE.exec(lines[i]!);
    if(!m)break;
    const rawItem=m[1]!.trim();
    const labelMatch=/^([A-Za-z0-9][A-Za-z0-9 /()%-]{1,36}):(\s+.*)$/.exec(rawItem);
    items.push(labelMatch&&!rawItem.startsWith('**')&&!rawItem.startsWith('`')?`**${labelMatch[1]}:**${labelMatch[2]}`:rawItem);
    i++;
   }
   blocks.push({type:'ul',items});
   continue;
  }

  if(OL_RE.test(line)){
   const items:string[]=[];
   while(i<lines.length){
    const m=OL_RE.exec(lines[i]!);
    if(!m)break;
    items.push(m[1]!.trim());
    i++;
   }
   blocks.push({type:'ol',items});
   continue;
  }

  const paraLines:string[]=[];
  while(
   i<lines.length&&
   lines[i]!.trim()&&
   !lines[i]!.trimStart().startsWith('```')&&
   !HEADING_RE.test(lines[i]!)&&
   !UL_RE.test(lines[i]!)&&
   !OL_RE.test(lines[i]!)
  ){
   paraLines.push(lines[i]!.trim());
   i++;
  }
  if(paraLines.length){
   blocks.push({type:'paragraph',text:paraLines.join(' ')});
  }
 }

 return blocks;
}

const INLINE_RE=/`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*/g;

export function parseInlineTokens(text:string):InlineToken[]{
 const tokens:InlineToken[]=[];
 let last=0;
 INLINE_RE.lastIndex=0;
 let match:RegExpExecArray|null;
 while((match=INLINE_RE.exec(text))!==null){
  if(match.index>last){
   tokens.push({type:'text',text:text.slice(last,match.index)});
  }
  if(match[1]!==undefined){
   tokens.push({type:'code',text:match[1]});
  }else if(match[2]!==undefined){
   tokens.push({type:'bold',text:match[2]});
  }else if(match[3]!==undefined){
   tokens.push({type:'bold',text:match[3]});
  }else if(match[4]!==undefined){
   tokens.push({type:'italic',text:match[4]});
  }
  last=match.index+match[0].length;
 }
 if(last<text.length){
  tokens.push({type:'text',text:text.slice(last)});
 }
 return tokens;
}
