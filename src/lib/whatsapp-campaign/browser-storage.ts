import type {BatchSession} from './batches';
const DB='siliquanta-whatsapp-private-v2',STORE='audiences';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 if(typeof indexedDB==='undefined'){reject(Error('Browser private storage unavailable.'));return}
 const req=indexedDB.open(DB,1);
 req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Could not open private audience storage.'));
 req.onblocked=()=>reject(Error('Close other WhatsApp manager tabs and refresh.'));
})}
export async function readSession(key:string):Promise<unknown>{
 const db=await open();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(key);
 req.onsuccess=()=>resolve(req.result??null);
 req.onerror=()=>reject(Error('Could not read saved audience.'));
 tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(Error('Could not read saved audience.'))};
 });
}
/** Compare revisions within one read-write transaction. An older tab can never
 * overwrite a newer upload, consent withdrawal, or confirmed send. */
export async function writeSession(key:string,expected:number,next:BatchSession):Promise<void>{
 const db=await open();return new Promise((resolve,reject)=>{
 let conflict=false;const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.get(key);
 req.onsuccess=()=>{if((req.result?.revision??0)!==expected){conflict=true;tx.abort();return}store.put(next,key)};
 tx.oncomplete=()=>{db.close();resolve()};
 tx.onabort=()=>{db.close();reject(Error(conflict?'Another tab updated this audience. Refresh before continuing.':'Could not save audience safely. No changes were applied.'))};
 tx.onerror=()=>{};
 });
}
