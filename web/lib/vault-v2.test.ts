import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {demoRecords} from './health.ts';
import {
 VaultQuotaError,
 appendHealthEvent,
 buildVaultExportBundle,
 createMemoryBackend,
 importVaultBundle,
 loadOrMigrateVault,
 removeHealthEventsByRecordId,
 saveUserProfile,
 upsertHealthEvent,
} from './vault-v2.ts';

describe('vault-v2 file-backed organ storage',()=>{
 it('migrates existing records into profile.json, events/*.ndjson, organs/*.json, and body-state.json',async()=>{
  const backend=createMemoryBackend();
  const records=demoRecords();
  const snap=await loadOrMigrateVault(records,backend);
  assert.equal(snap.events.length,records.length);
  assert.ok(snap.organs.heart);
  assert.equal(snap.organs.heart.timeline.length,5);

  // Verify lightweight files were written in the backend
  assert.ok(await backend.readText('profile.json'));
  assert.ok(await backend.readText('body-state.json'));
  assert.ok(await backend.readText('organs/heart.json'));
  assert.ok(await backend.readText('events/2026.ndjson'));

  // Reloading from the same backend reads materialized files directly
  const reloaded=await loadOrMigrateVault([],backend);
  assert.equal(reloaded.events.length,records.length);
  assert.equal(reloaded.organs.heart.current.status,'good');
 });

 it('appends manual organ observations and updates only affected state cleanly',async()=>{
  const backend=createMemoryBackend();
  const snap=await loadOrMigrateVault([],backend);
  const next=await appendHealthEvent(snap,{
   id:'manual-1',
   timestamp:'2026-10-01',
   userAge:30,
   source:'manual_organ_note',
   reviewedByUser:true,
   organInputs:[{organ:'kidneys',partId:'kidneys',kind:'observation',label:'Hydration tracking',severity:1}],
  },backend);
  assert.equal(next.events.length,1);
  assert.equal(next.organs.kidneys.current.parts.kidneys.recentNotes[0].label,'Hydration tracking');

  const updatedProfile=await saveUserProfile(next,{...next.profile,birthYear:1960,referenceSex:'female'},backend);
  assert.equal(updatedProfile.profile.referenceSex,'female');
  const bundle=JSON.parse(buildVaultExportBundle(updatedProfile));
  assert.equal(bundle.format,'dialens-character-vault-v2');
  assert.equal(bundle.events.length,1);
 });

 it('removes events by recordId cleanly without leaving ghost events in ndjson',async()=>{
  const backend=createMemoryBackend();
  const snap=await loadOrMigrateVault([],backend);
  const withEvent=await appendHealthEvent(snap,{
   id:'evt-rec-1',
   recordId:'rec-1',
   timestamp:'2025-05-10',
   userAge:34,
   source:'lab_upload',
   reviewedByUser:true,
   organInputs:[{organ:'liver',kind:'observation',label:'Annual panel',note:'Initial note'}],
  },backend);
  assert.equal(withEvent.events.length,1);
  assert.ok((await backend.readText('events/2025.ndjson'))?.includes('rec-1'));

  const afterRemove=await removeHealthEventsByRecordId(withEvent,'rec-1',backend);
  assert.equal(afterRemove.events.length,0);
  assert.equal(afterRemove.organs.liver.timeline.length,0);
  assert.equal((await backend.readText('events/2025.ndjson'))?.trim(),'');

  // Reloading from backend must not resurrect ghost events
  const reloaded=await loadOrMigrateVault([],backend);
  assert.equal(reloaded.events.length,0);
 });

 it('upserts events by id or recordId without duplicate notes and moves year files cleanly',async()=>{
  const backend=createMemoryBackend();
  const snap=await loadOrMigrateVault([],backend);
  const first=await upsertHealthEvent(snap,{
   id:'evt-edit-1',
   recordId:'rec-edit-1',
   timestamp:'2025-03-01',
   userAge:34,
   source:'manual_organ_note',
   reviewedByUser:true,
   organInputs:[{organ:'kidneys',partId:'kidneys',kind:'observation',label:'Checkup',note:'First version'}],
  },backend);
  assert.equal(first.events.length,1);

  const edited=await upsertHealthEvent(first,{
   id:'evt-edit-1',
   recordId:'rec-edit-1',
   timestamp:'2026-04-01',
   userAge:35,
   source:'manual_organ_note',
   reviewedByUser:true,
   organInputs:[{organ:'kidneys',partId:'kidneys',kind:'observation',label:'Checkup',note:'Updated version'}],
  },backend);
  assert.equal(edited.events.length,1);
  assert.equal(edited.organs.kidneys.current.parts.kidneys.recentNotes.length,1);
  assert.equal(edited.organs.kidneys.current.parts.kidneys.recentNotes[0].note,'Updated version');
  assert.equal((await backend.readText('events/2025.ndjson'))?.trim(),'');
  assert.ok((await backend.readText('events/2026.ndjson'))?.includes('Updated version'));
 });

 it('deduplicates ndjson lines by event.id using last-write-wins',async()=>{
  const backend=createMemoryBackend({
   'profile.json':JSON.stringify({
    schemaVersion:1,
    birthYear:1990,
    referenceSex:'unspecified',
    createdAt:'2026-01-01T00:00:00.000Z',
    updatedAt:'2026-01-01T00:00:00.000Z',
   }),
   'events/2026.ndjson':[
    JSON.stringify({
     id:'dup-1',
     timestamp:'2026-01-10',
     userAge:36,
     source:'manual_organ_note',
     reviewedByUser:true,
     organInputs:[{organ:'kidneys',partId:'kidneys',kind:'observation',label:'Note',note:'Old'}],
    }),
    JSON.stringify({
     id:'dup-1',
     timestamp:'2026-01-10',
     userAge:36,
     source:'manual_organ_note',
     reviewedByUser:true,
     organInputs:[{organ:'kidneys',partId:'kidneys',kind:'observation',label:'Note',note:'New'}],
    }),
   ].join('\n')+'\n',
  });
  const snap=await loadOrMigrateVault([],backend);
  assert.equal(snap.events.length,1);
  assert.equal(snap.organs.kidneys.current.parts.kidneys.recentNotes[0].note,'New');
 });

 it('self-heals corrupted materialized organ, body-state, and profile JSON from events/*.ndjson',async()=>{
  const backend=createMemoryBackend();
  const records=demoRecords();
  const initial=await loadOrMigrateVault(records,backend);
  assert.equal(initial.organs.heart.current.status,'good');

  // Corrupt materialized files while keeping events/2026.ndjson intact
  await backend.writeText('organs/heart.json','{corrupted json');
  await backend.writeText('body-state.json','not-json-at-all');
  await backend.writeText('profile.json','{"broken":');

  const healed=await loadOrMigrateVault([],backend);
  assert.equal(healed.events.length,records.length);
  assert.equal(healed.organs.heart.current.status,'good');
  // Re-written materialized files should now be valid JSON
  assert.doesNotThrow(()=>JSON.parse(healed.organs.heart ? JSON.stringify(healed.organs.heart) : ''));
  assert.ok(JSON.parse((await backend.readText('organs/heart.json'))!));
  assert.ok(JSON.parse((await backend.readText('body-state.json'))!));
 });

 it('validates, replays, and atomically imports a dialens-character-vault-v2 bundle',async()=>{
  const sourceBackend=createMemoryBackend();
  const sourceSnap=await loadOrMigrateVault(demoRecords(),sourceBackend);
  const rawBundle=buildVaultExportBundle(sourceSnap);

  const targetBackend=createMemoryBackend();
  const imported=await importVaultBundle(rawBundle,targetBackend);
  assert.equal(imported.events.length,sourceSnap.events.length);
  assert.equal(imported.organs.heart.current.status,sourceSnap.organs.heart.current.status);
  assert.ok(await targetBackend.readText('organs/heart.json'));
  assert.ok(await targetBackend.readText('events/2026.ndjson'));

  await assert.rejects(
   ()=>importVaultBundle(JSON.stringify({format:'wrong-format',profile:{},events:[]}),targetBackend),
   /Unsupported vault bundle format/,
  );
  await assert.rejects(
   ()=>importVaultBundle('{bad json',targetBackend),
   /Invalid JSON/,
  );
 });

 it('throws VaultQuotaError cleanly when backend raises QuotaExceededError',async()=>{
  const mem=createMemoryBackend();
  const snap=await loadOrMigrateVault([],mem);
  const quotaBackend={
   kind:'memory' as const,
   readText:mem.readText,
   listDir:mem.listDir,
   async writeText(){
    throw new DOMException('Storage quota exceeded','QuotaExceededError');
   },
  };
  await assert.rejects(
   ()=>appendHealthEvent(snap,{
    id:'quota-1',
    timestamp:'2026-06-01',
    userAge:30,
    source:'manual_organ_note',
    reviewedByUser:true,
    organInputs:[{organ:'heart',kind:'observation',label:'Test'}],
   },quotaBackend),
   (err:unknown)=>err instanceof VaultQuotaError,
  );
 });
});
