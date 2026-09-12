import type {HealthRecord} from './health';
const DB='dialens-device-v1';
function openDB():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('records',{keyPath:'id'});r.result.createObjectStore('files')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function tx<T>(store:string,mode:IDBTransactionMode,action:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await openDB();return new Promise((resolve,reject)=>{const transaction=db.transaction(store,mode);let result:T;const request=action(transaction.objectStore(store));request.onsuccess=()=>{result=request.result};transaction.oncomplete=()=>{db.close();resolve(result)};transaction.onerror=()=>{db.close();reject(transaction.error)};transaction.onabort=()=>{db.close();reject(transaction.error||new Error('Storage transaction aborted'))}})}
export async function listRecords(){return tx<HealthRecord[]>('records','readonly',s=>s.getAll())}
export async function saveRecord(record:HealthRecord,file?:File){
 let storage:HealthRecord['storage'];
 if(file){
  if(navigator.storage?.getDirectory){const root=await navigator.storage.getDirectory();const folder=await root.getDirectoryHandle('dialens-records',{create:true});const handle=await folder.getFileHandle(record.id,{create:true});const stream=await handle.createWritable();try{await stream.write(file);await stream.close();storage='opfs'}catch(e){await stream.abort().catch(()=>{});await folder.removeEntry(record.id).catch(()=>{});throw e}}
  else {await tx('files','readwrite',s=>s.put(file,record.id));storage='idb'}
 }
 const saved={...record,storage:storage||record.storage};try{await tx('records','readwrite',s=>s.put(saved))}catch(e){if(storage==='opfs'){const root=await navigator.storage.getDirectory();const f=await root.getDirectoryHandle('dialens-records');await f.removeEntry(record.id).catch(()=>{})}else if(storage)await tx('files','readwrite',s=>s.delete(record.id));throw e}return saved;
}
export async function getFile(record:HealthRecord):Promise<Blob|undefined>{if(record.storage==='opfs'){const root=await navigator.storage.getDirectory();const folder=await root.getDirectoryHandle('dialens-records');return (await folder.getFileHandle(record.id)).getFile()}return tx<Blob|undefined>('files','readonly',s=>s.get(record.id))}
export async function deleteRecord(record:HealthRecord){if(record.storage==='opfs'){const root=await navigator.storage.getDirectory();try{await (await root.getDirectoryHandle('dialens-records')).removeEntry(record.id)}catch(e){if((e as DOMException).name!=='NotFoundError')throw e}}else if(record.storage==='idb')await tx('files','readwrite',s=>s.delete(record.id));await tx('records','readwrite',s=>s.delete(record.id))}
export function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
