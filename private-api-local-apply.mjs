// Explicit partial local import. Ordinary account storage is shared with production.
// No API keys, network calls, global ownership clearing, or automatic writes.
import {stageSandbox} from './private-api-sandbox.mjs?v=1582';
const ACCOUNT_NAMES='nikke_account_names_v1';
const PREFIXES=['nikkeGearManagerV6_account_','nikke_unowned_characters_v1_','nikke_synced_owned_characters_v1_'];
const UNUSED='nikke_unused_characters_v3_';
const norm=x=>String(x).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const getKeys=account=>PREFIXES.map(p=>p+encodeURIComponent(account));
const backupKey=account=>'nikke_private_local_backup_v1_'+encodeURIComponent(account);
const names=storage=>JSON.parse(storage.getItem(ACCOUNT_NAMES)||'["계정1","계정2"]');
function checkAccount(storage,account){
 const a=names(storage);
 if(typeof account!=='string'||!account||!Array.isArray(a)||a.filter(x=>x===account).length!==1)throw Error('일반 계정을 다시 선택하세요.');
}
function arr(raw,label,required=false){
 if(raw===null){if(required)throw Error(label+' 저장 데이터 없음');return [];}
 const value=JSON.parse(raw);
 if(!Array.isArray(value))throw Error(label+' 저장 데이터 오류');
 return value;
}
function write(storage,key,value){if(value===null)storage.removeItem(key);else storage.setItem(key,value);}
function same(storage,entries){return entries.every(([k,v])=>storage.getItem(k)===v);}
function replaceValues(storage,expected,next){
 if(!same(storage,expected))throw Error('계정 데이터가 변경되었습니다. 다시 계산하세요.');
 const written=[];
 try{
  for(const [key,value] of next){write(storage,key,value);written.push(key);}
  if(!same(storage,next))throw Error('저장 검증 실패');
 }catch(e){
  let failed=false;
  for(const key of written.reverse()){
   const after=next.find(x=>x[0]===key)[1],old=expected.find(x=>x[0]===key)[1];
   try{if(storage.getItem(key)!==after){failed=true;continue;}write(storage,key,old);}catch{failed=true;}
  }
  if(failed||!same(storage,expected))throw Error('저장 또는 복구 실패. 다른 사이트 창을 닫고 다운로드한 백업을 보관하세요.');
  throw Error('저장 실패. 원래 값 복구 확인 완료.');
 }
}
const normalizeID=v=>{try{const u=new URL(v);if(u.origin!=='https://www.blablalink.com'||u.pathname!=='/user')return null;return atob(u.searchParams.get('openid').replace(/-/g,'+').replace(/_/g,'/'));}catch{return null;}};
export function profileReplacementRequired(storage,account,source){
 const suffix=encodeURIComponent(account),linked=storage.getItem('nikke_bl_profile_url_'+suffix),metaRaw=storage.getItem('nikkeBlSyncMeta_'+suffix);
 const id=normalizeID(source?.url);
 if(!id||!/^29080-\d{5,30}$/.test(id)||![81,82,83,84,85].includes(source.area))throw Error('프로필 주소 또는 서버 오류');
 const oldArea=metaRaw===null?null:Number(JSON.parse(metaRaw)?.areaId);
 return !!(linked&&normalizeID(linked)!==id)||([81,82,83,84,85].includes(oldArea)&&oldArea!==source.area);
}
// On an explicitly authorized relink, retain only catalog identity, not the previous player's stats.
function resetPlayerRows(rows){
 const staticKeys=new Set(['이름','기업','클래스','속성','무기','버스트','등급','희귀도']);
 return rows.map(row=>{
  const clean={};
  for(const [k,v] of Object.entries(row)){
   if(staticKeys.has(k))clean[k]=v;
   else if(!k.startsWith('__'))clean[k]=null;
  }
  for(const k of ['돌파','코강','전투력','협투력','호감도','큐브_레벨'])clean[k]=0;
  for(const p of ['머리','몸통','장갑','다리']){
   clean[p+'_티어']=0;clean[p+'_레벨']=0;clean[p+'_기업장비']='';
   for(let n=1;n<=3;n++){clean[p+'_옵'+n]=null;clean[p+'_옵'+n+'값']=null;}
  }
  for(const k of ['우코','공증','장탄','크확','크댐','명중','차댐','차속','방어'])clean[k+'(%)']=0;
  return clean;
 });
}
export function createLocalPlan(storage,account,snapshot,publicSource=null,freshRows=null){
 checkAccount(storage,account);
 if(!snapshot||!(publicSource?[81,82,83,84,85].includes(snapshot.area)&&snapshot.area===publicSource.area:snapshot.area===81)||!Array.isArray(snapshot.rows)||!snapshot.rows.length)throw Error('검증된 직접 조회 데이터가 필요합니다.');
 let replacing=false;
 const before=getKeys(account).map(k=>[k,storage.getItem(k)]);
 const unusedKey=UNUSED+encodeURIComponent(account);
 const guards=[[ACCOUNT_NAMES,storage.getItem(ACCOUNT_NAMES)],[unusedKey,storage.getItem(unusedKey)]];
 if(publicSource){
  const linkedKey='nikke_bl_profile_url_'+encodeURIComponent(account),metaKey='nikkeBlSyncMeta_'+encodeURIComponent(account);
  const linked=storage.getItem(linkedKey),metaRaw=storage.getItem(metaKey);
  replacing=profileReplacementRequired(storage,account,publicSource);
  if(replacing&&publicSource.replaceConfirmed!==true)throw Error('기존 계정에 연결된 프로필 또는 서버가 다릅니다. 변경 확인이 필요합니다.');
  guards.push([linkedKey,linked],[metaKey,metaRaw]);
 }
 // A fresh secondary account may not have a storage key until first use.
 // Only an explicit catalog baseline may initialize an absent key; malformed existing data must fail.
 const baseline={rows:before[0][1]===null&&publicSource&&Array.isArray(freshRows)&&freshRows.length?resetPlayerRows(freshRows):arr(before[0][1],'계정',true),unowned:arr(before[1][1],'미보유'),unused:arr(guards[1][1],'미사용')};
 let previousOwned=arr(before[2][1],'동기화 보유');
 if([...baseline.unowned,...baseline.unused,...previousOwned].some(x=>typeof x!=='string'))throw Error('보유 상태 형식 오류');
 if(replacing){baseline.rows=resetPlayerRows(baseline.rows);baseline.unowned=[];previousOwned=[];}
 // Existing inactive slots may predate newly registered catalog rows. Append only absent identities.
 if(publicSource&&Array.isArray(freshRows)){
  const identity=r=>norm(r['이름']==='사쿠라'&&r['기업']==='어브노멀'?'스즈하라 사쿠라':r['이름']);
  const seen=new Set(baseline.rows.map(identity));
  for(const row of resetPlayerRows(freshRows)){
   const k=identity(row);if(k&&!seen.has(k)){baseline.rows.push(row);seen.add(k);}
  }
 }
 const staged=stageSandbox(snapshot,baseline);
 staged.summary.profile_replaced=replacing;
 if(!staged.summary.updated||staged.summary.skipped.length)throw Error('도감 매칭 오류가 있어 일반 계정 반영을 중단했습니다.');
 const nextOwned=new Map(previousOwned.map(x=>[norm(x),x]));
 for(const n of staged.matchedNames)nextOwned.set(norm(n),n);
 const after=[[before[0][0],JSON.stringify(staged.rows)],[before[1][0],JSON.stringify(staged.unowned)],[before[2][0],JSON.stringify([...nextOwned.values()])]];
 return {version:1,account,createdAt:Date.now(),before,after,guards,summary:staged.summary};
}
// Extend the exact account transaction with profile linkage and optional calculator levels.
// No calculator targets, resources, manual entries or campaign fields are modified.
export function extendPlanWithLevels(storage,plan,source,rawLevels){
 const suffix=encodeURIComponent(plan.account),linkedKey='nikke_bl_profile_url_'+suffix,metaKey='nikkeBlSyncMeta_'+suffix,levelKey='nikke_gm_calculator_levels_v1_'+suffix;
 if(!source||![81,82,83,84,85].includes(source.area)||!plan.guards.some(([k])=>k===linkedKey)||!plan.guards.some(([k])=>k===metaKey))throw Error('프로필 연결 정보가 불완전합니다.');
 const oldLink=plan.guards.find(([k])=>k===linkedKey)[1],oldMeta=plan.guards.find(([k])=>k===metaKey)[1],oldLevel=storage.getItem(levelKey);
 const u=new URL(source.url),id=u.searchParams.get('openid');
 if(u.origin!=='https://www.blablalink.com'||u.pathname!=='/user'||!id||!/^29080-\d{5,30}$/.test(atob(id.replace(/-/g,'+').replace(/_/g,'/'))))throw Error('프로필 주소 오류');
 const integer=(v,max)=>Number.isSafeInteger(v)&&v>=1&&v<=max?v:null;
 const received=rawLevels?.area_id===source.area&&rawLevels.status==='available';
 const synchro=received?integer(rawLevels.synchro_level,1200):null,outpost=received?integer(rawLevels.outpost_battle_level,800):null;
 let prev=null,meta={};
 try{prev=JSON.parse(oldLevel||'null');}catch{}
 try{const m=JSON.parse(oldMeta||'null');if(m&&typeof m==='object'&&!Array.isArray(m))meta=m;}catch{}
 const sameProfile=!plan.summary.profile_replaced&&prev?.account===plan.account&&Number(prev.areaId)===source.area&&prev.profileId===id;
 const now=new Date().toISOString();
 const nextMeta={...(plan.summary.profile_replaced?{}:meta),at:now,account:plan.account,areaId:source.area,matched:plan.summary.updated,changed:plan.summary.changed,workerVersion:'own-public-api',partialIdentification:!plan.summary.ownership_complete_applied,unresolvedCharacterCount:plan.summary.unresolved?.length||0};
 let nextLevel=plan.summary.profile_replaced?null:oldLevel;
 if(synchro!==null||outpost!==null){
  nextLevel=JSON.stringify({account:plan.account,areaId:source.area,profileId:id,synchroLevel:synchro??(sameProfile?integer(prev.synchroLevel,1200):null),outpostLevel:outpost??(sameProfile?integer(prev.outpostLevel,800):null),syncedAt:now});
 }
 plan.before.push([linkedKey,oldLink],[metaKey,oldMeta],[levelKey,oldLevel]);
 plan.after.push([linkedKey,source.url],[metaKey,JSON.stringify(nextMeta)],[levelKey,nextLevel]);
 plan.guards=plan.guards.filter(([k])=>k!==linkedKey&&k!==metaKey);
 plan.summary.levels={synchro,outpost,status:synchro!==null||outpost!==null?'available':rawLevels?.area_id===source.area&&rawLevels.status==='private'?'private':'unavailable'};
 return plan;
}
export function backupDocument(plan){
 return {version:1,account:plan.account,createdAt:new Date(plan.createdAt).toISOString(),entries:plan.before,unchanged:plan.guards};
}
export function commitLocalPlan(storage,plan){
 checkAccount(storage,plan.account);
 if(!Number.isSafeInteger(plan.createdAt)||Date.now()-plan.createdAt>600000||Date.now()<plan.createdAt)throw Error('반영 계획이 만료되었습니다. 다시 계산하세요.');
 if(!same(storage,[...plan.before,...plan.guards]))throw Error('계정 데이터가 변경되었습니다. 다시 계산하세요.');
 const key=backupKey(plan.account);
 // Durable rollback copy must exist before touching account keys. Fail closed on quota error.
 const backup=JSON.stringify({version:1,account:plan.account,before:plan.before,after:plan.after,guards:plan.guards,createdAt:plan.createdAt});
 const previousBackup=storage.getItem(key);
 storage.setItem(key,backup);
 if(storage.getItem(key)!==backup)throw Error('원본 백업 저장 확인 실패');
 try{
  if(!same(storage,plan.guards))throw Error('계정 상태가 변경되었습니다. 다시 계산하세요.');
  replaceValues(storage,plan.before,plan.after);
 }catch(e){
  // Preserve the last successful recovery point if this attempted sync left account data unchanged.
  // If rollback is incomplete, retain the new emergency backup instead.
  if(same(storage,plan.before)&&storage.getItem(key)===backup){
   try{write(storage,key,previousBackup);if(storage.getItem(key)!==previousBackup)throw Error('backup mismatch');}
   catch{throw Error('계정 원본은 유지되었으나 이전 복구 백업 복원에 실패했습니다.');}
  }
  throw e;
 }
 return plan.summary;
}
export function restoreLocalBackup(storage,account){
 checkAccount(storage,account);
 const raw=storage.getItem(backupKey(account));
 if(!raw)throw Error('복구용 백업이 없습니다.');
 const b=JSON.parse(raw),keys=getKeys(account);
 if(b.before?.length===6){const suffix=encodeURIComponent(account);keys.push('nikke_bl_profile_url_'+suffix,'nikkeBlSyncMeta_'+suffix,'nikke_gm_calculator_levels_v1_'+suffix);}
 const valid=entries=>Array.isArray(entries)&&entries.length===keys.length&&entries.every((entry,i)=>Array.isArray(entry)&&entry.length===2&&entry[0]===keys[i]&&(entry[1]===null||typeof entry[1]==='string'));
 if(b.version!==1||b.account!==account||!valid(b.before)||!valid(b.after))throw Error('백업 형식 오류');
 if(!Array.isArray(b.guards)||!(keys.length===6?b.guards.length===2:[2,4].includes(b.guards.length))||b.guards[0][0]!==ACCOUNT_NAMES||b.guards[1][0]!==UNUSED+encodeURIComponent(account)||(b.guards.length===4&&(b.guards[2][0]!=='nikke_bl_profile_url_'+encodeURIComponent(account)||b.guards[3][0]!=='nikkeBlSyncMeta_'+encodeURIComponent(account)))||!same(storage,b.guards))throw Error('반영 이후 계정 설정이 변경되었습니다. 자동 복구하지 않습니다.');
 if(!same(storage,b.after))throw Error('반영 이후 다른 기록이 변경되었습니다. 자동 복구하지 않습니다.');
 replaceValues(storage,b.after,b.before);
 return true;
}
