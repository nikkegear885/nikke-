// Exact worker origin, current popup window and per-request random nonce are required.
export const WORKER_ORIGIN='https://nikke-private-api.nikke-profile-verify.workers.dev';
export function acceptConnectionMessage(event,connection){
 if(!connection||!event||event.origin!==WORKER_ORIGIN||event.source!==connection.popup||!event.data||typeof event.data!=='object'||Array.isArray(event.data)||event.data.nonce!==connection.nonce)return false;
 if(event.data.type==='NIKKE_PRIVATE_CONNECT_READY')return true;
 return connection.ready===true&&event.data.type==='NIKKE_PRIVATE_CONNECT_RESULT';
}
