import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {parseAiDiscoveryJson,parseAiJson,mergeMeasurements} from './ai-parse.ts';
import {defaultBiomarkerCatalog,mergeDiscoveredBiomarkers} from './biomarker-catalog.ts';
import {classifyChatIntent,extractRelatedLinks,selectHealthContext} from './ai-context.ts';
import {parseInlineTokens,parseMarkdownBlocks} from './chat-markdown.ts';
import {allOrganStates} from './organ.ts';
import {metrics,syncBiomarkerCatalog,type Measurement} from './health.ts';
describe('on-device AI parsing',()=>{
 it('parses a valid array and defaults a missing unit',()=>{const [m]=parseAiJson('[{"metric":"hba1c","value":5.8,"unit":"","date":"2026-09-10","low":4,"high":5.6,"evidence":"HbA1c 5.8 %"}]','');assert.equal(m.metric,'hba1c');assert.equal(m.value,5.8);assert.equal(m.unit,'%');assert.equal(m.date,'2026-09-10');assert.equal(m.low,4);assert.equal(m.high,5.6);assert.equal(m.excerpt,'HbA1c 5.8 %')});
 it('ignores prose around the array',()=>{const rows=parseAiJson('Here you go:\n[{"metric":"ldl","value":142,"unit":"mg/dL","date":"2026-09-10"}]\nDone.','');assert.equal(rows.length,1);assert.equal(rows[0].metric,'ldl')});
 it('drops unknown metric ids and non-finite values',()=>{const rows=parseAiJson('[{"metric":"unknownBiomarker","value":40,"unit":"ng/mL"},{"metric":"glucose","value":"105","unit":"mg/dL"},{"metric":"alt","value":null,"unit":"U/L"},{"metric":"tsh","value":2.1,"unit":"mIU/L"}]','2026-09-10');assert.deepEqual(rows.map(r=>r.metric),['tsh'])});
 it('drops invalid low and high pairs',()=>{const rows=parseAiJson('[{"metric":"hdl","value":44,"unit":"mg/dL","low":80,"high":40},{"metric":"ldl","value":142,"unit":"mg/dL","low":0},{"metric":"ast","value":25,"unit":"U/L","low":10,"high":40}]','');assert.equal(rows[0].low,undefined);assert.equal(rows[0].high,undefined);assert.equal(rows[1].low,undefined);assert.equal(rows[2].low,10);assert.equal(rows[2].high,40)});
 it('applies the fallback date only when the row date is invalid',()=>{const rows=parseAiJson('[{"metric":"creatinine","value":0.9,"unit":"mg/dL","date":"09/10/26"},{"metric":"egfr","value":95,"unit":"mL/min/1.73m²","date":"2026-09-10"}]','2026-09-11');assert.equal(rows[0].date,'2026-09-11');assert.equal(rows[1].date,'2026-09-10');assert.equal(parseAiJson('[{"metric":"bmi","value":24.3,"unit":"kg/m²"}]','')[0].date,'')});
 it('returns nothing for garbage text',()=>{assert.deepEqual(parseAiJson('I could not read this report.','2026-09-10'),[]);assert.deepEqual(parseAiJson('[{"metric":','2026-09-10'),[]);assert.deepEqual(parseAiJson('{"metric":"hba1c","value":5.8}','2026-09-10'),[])});
 it('discovers new biomarkers from AI JSON and auto-merges into catalog',()=>{
  syncBiomarkerCatalog();
  const res=parseAiDiscoveryJson('[{"metric":"new:Apolipoprotein B","name":"Apolipoprotein B","value":92,"unit":"mg/dL","low":40,"high":100,"system":"cardiac","organ":"heart","evidence":"ApoB 92 mg/dL (40-100)"}]','2026-10-01');
  assert.equal(res.rows.length,1);
  assert.equal(res.rows[0].metric,'custom:apolipoprotein_b');
  assert.equal(res.discovered.length,1);
  assert.equal(res.discovered[0].source,'ai_discovered');
  const merged=mergeDiscoveredBiomarkers(defaultBiomarkerCatalog(),res.discovered,new Set(['hba1c']));
  assert.equal(merged.added.length,1);
  syncBiomarkerCatalog(merged.catalog);
  assert.equal(metrics['custom:apolipoprotein_b']?.name,'Apolipoprotein B');
  syncBiomarkerCatalog();
 });
});
describe('merging regex and AI rows',()=>{
 const regexRow:Measurement={id:'candidate-0',metric:'hba1c',value:5.8,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'HbA1c 5.8 %'};
 const aiRow:Measurement={id:'ai-0',metric:'hba1c',value:5.9,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'[AI] HbA1c 5.9 %'};
 it('keeps the regex row on the same metric and date',()=>{const merged=mergeMeasurements([regexRow],[aiRow]);assert.equal(merged.length,1);assert.equal(merged[0].value,5.8);assert.equal(merged[0].excerpt,'HbA1c 5.8 %')});
 it('adds an AI row for a metric the regex missed',()=>{const merged=mergeMeasurements([regexRow],[{...aiRow,id:'ai-1',metric:'tsh',value:2.1,unit:'mIU/L',excerpt:'TSH 2.1 mIU/L'}]);assert.equal(merged.length,2);assert.equal(merged[1].metric,'tsh');assert.equal(merged[1].id,'ai-1')});
 it('leaves the AI excerpt untouched',()=>{const merged=mergeMeasurements([],[aiRow]);assert.equal(merged[0].excerpt,'[AI] HbA1c 5.9 %');assert.equal(merged[0].source,'lab.txt')});
});
describe('intent-gated chat context',()=>{
 it('treats greetings as greeting intent without injecting health data',()=>{
  assert.equal(classifyChatIntent('hi'),'greeting');
  assert.equal(classifyChatIntent('Hello!'),'greeting');
  assert.equal(classifyChatIntent('thanks'),'greeting');
  const measurements:Measurement[]=[{id:'m1',metric:'hba1c',value:5.8,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'HbA1c 5.8 %'}];
  const res=selectHealthContext('hi',{organStates:allOrganStates(measurements),measurements,records:[],demo:true});
  assert.equal(res.intent,'greeting');
  assert.equal(res.contextSummary,'');
 });
 it('routes health questions to targeted or full context',()=>{
  assert.equal(classifyChatIntent('hi, what is my hba1c?'),'health_data');
  assert.equal(classifyChatIntent('what affects my heart score?'),'health_data');
  const measurements:Measurement[]=[
   {id:'m1',metric:'hba1c',value:5.8,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'HbA1c 5.8 %'},
   {id:'m2',metric:'alt',value:25,unit:'U/L',date:'2026-09-10',source:'lab.txt',excerpt:'ALT 25 U/L'},
  ];
  const res=selectHealthContext('what affects my heart score?',{organStates:allOrganStates(measurements),measurements,records:[],demo:true});
  assert.equal(res.intent,'health_data');
  assert.equal(res.contextSummary.includes('Heart:'),true);
  assert.equal(res.contextSummary.includes('ALT:'),false);
 });
 it('extracts verified organ, biomarker, and report links from chat text',()=>{
  const measurements:Measurement[]=[
   {id:'m1',metric:'hba1c',value:5.5,unit:'%',date:'2026-09-08',source:'Annual wellness panel',excerpt:'HbA1c 5.5 %'},
  ];
  const records=[{
   id:'rec-1',
   name:'Annual wellness panel',
   date:'2026-09-08',
   kind:'Lab report',
   text:'HbA1c 5.5 %',
   organs:['cardiovascular'],
   measurements,
  }];
  const links=extractRelatedLinks('Your Heart score is 89/100 and HbA1c is 5.5 %.',{records,measurements});
  assert.deepEqual(links.organs,[{id:'heart',label:'Heart'}]);
  assert.deepEqual(links.metrics,[{id:'hba1c',label:'HbA1c'}]);
  assert.deepEqual(links.records,[{id:'rec-1',label:'Annual wellness panel',date:'2026-09-08'}]);
 });
});
describe('model-agnostic chat markdown parser',()=>{
 it('parses headings, bullet lists, numbered lists, and code blocks',()=>{
  const blocks=parseMarkdownBlocks('### Summary\n*   **HbA1c:** 5.5%\n-   **LDL:** `108 mg/dL`\n1. First step\n2) Second step\n```json\n{"ok":true}\n```');
  assert.deepEqual(blocks.map(b=>b.type),['heading','ul','ol','code']);
  assert.equal(blocks[0].type==='heading'&&blocks[0].text,'Summary');
  assert.equal(blocks[1].type==='ul'&&blocks[1].items.length,2);
  assert.equal(blocks[2].type==='ol'&&blocks[2].items.length,2);
 });
 it('parses bold, italic, inline code, and degrades unclosed streaming markers',()=>{
  const tokens=parseInlineTokens('**HbA1c:** `5.5 %` *normal* and **stream');
  assert.deepEqual(tokens,[
   {type:'bold',text:'HbA1c:'},
   {type:'text',text:' '},
   {type:'code',text:'5.5 %'},
   {type:'text',text:' '},
   {type:'italic',text:'normal'},
   {type:'text',text:' and **stream'},
  ]);
 });
});
