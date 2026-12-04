import {CODE_NAMES} from './private-api-ownership-catalog-v1572.mjs?v=1580';
import {createLocalPlan} from './private-api-local-apply.mjs?v=1582';
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const canonical=(name,corp)=>name==='사쿠라 (SR)'||name==='사쿠라 스즈하라'||(name==='사쿠라'&&corp==='어브노멀')?'스즈하라 사쿠라':name;
const nameKey=(name,corp)=>norm(canonical(name,corp));
const byName=new Map(),ambiguous=new Set();
for(const [code,name] of Object.entries(CODE_NAMES)){
 const k=nameKey(code==='3015'?'스즈하라 사쿠라':name);
 if(byName.has(k))ambiguous.add(k);else byName.set(k,code);
}
const parts=['머리','몸통','장갑','다리'];
const totals=['우코','공증','장탄','크확','크댐','명중','차댐','차속','방어'];
export function createOwnershipPlan(storage,account,snapshot,source,freshRows=null){
 const plan=createLocalPlan(storage,account,snapshot,source,freshRows);
 const info=plan.summary;
 const incomplete=()=>{if(info.profile_replaced)throw Error('새 프로필의 보유 정보 검증에 실패했습니다. 기존 계정을 유지합니다.');return plan;};
 info.ownership_applied=false;info.auto_unowned_count=null;info.new_unowned_count=null;info.ownership_unverified_count=null;
 // Only a validated, complete set of *codes* is sufficient for negative ownership.
 // Unknown codes are included, never dropped; no identity is guessed.
 const codes=[...snapshot.rows.map(r=>r.code),...snapshot.unresolved];
 if(!Number.isSafeInteger(snapshot.total)||snapshot.total<=0||codes.length!==snapshot.total||new Set(codes).size!==snapshot.total||codes.some(c=>typeof c!=='string'||!/^\d{1,12}$/.test(c)))return incomplete();
 if(snapshot.rows.some(r=>!Object.hasOwn(CODE_NAMES,r.code)||nameKey(r.name)!==nameKey(CODE_NAMES[r.code])))return incomplete();
 const ownedCodes=new Set(codes),rows=JSON.parse(plan.after[0][1]),oldUnowned=JSON.parse(plan.before[1][1]||'[]'),unowned=new Set(JSON.parse(plan.after[1][1])),unused=new Set(JSON.parse(plan.guards[1][1]||'[]').map(x=>nameKey(x))),synced=new Set(JSON.parse(plan.after[2][1]));
 const keys=rows.map(r=>nameKey(r['이름'],r['기업'])),counts=new Map();
 for(const k of keys)counts.set(k,(counts.get(k)||0)+1);
 let verified=0,unverified=0,absent=0,added=0;
 const removeName=(set,k)=>{for(const n of set)if(nameKey(n)===k)set.delete(n);};
 for(const [i,row] of rows.entries()){
  const k=keys[i],code=byName.get(k),name=row['이름'];
  if(!code||ambiguous.has(k)||counts.get(k)!==1){unverified++;continue;}
  // If the server has this code but could not identify it, preserve all its old values.
  if(ownedCodes.has(code)&&!snapshot.rows.some(r=>r.code===code)){unverified++;continue;}
  verified++;
  if(ownedCodes.has(code)){removeName(unowned,k);continue;}
  absent++;
  const set=(key,value)=>{if(!Object.is(row[key],value)){row[key]=value;info.changed++;}};
  set('__nikkeSyncedOwned',false);
  set('돌파',0);set('코강',0);
  for(const key of ['스킬1','스킬2','버스트스킬'])set(key,null);
  for(const p of parts){set(p+'_티어',9);set(p+'_레벨',0);set(p+'_기업장비','');for(let n=1;n<=3;n++){set(p+'_옵'+n,null);set(p+'_옵'+n+'값',null);}}
  for(const t of totals)set(t+'(%)',0);
  set('큐브',null);set('큐브_레벨',0);set('소장품',null);
  removeName(synced,k);removeName(unowned,k);
  if(!unused.has(k)){unowned.add(name);if(!oldUnowned.some(n=>nameKey(n)===k))added++;}
 }
 if(!verified)return incomplete();
 plan.after[0][1]=JSON.stringify(rows);plan.after[1][1]=JSON.stringify([...unowned]);plan.after[2][1]=JSON.stringify([...synced]);
 info.ownership_applied=true;info.ownership_complete_applied=unverified===0&&snapshot.unresolved.length===0;info.ownership_verified_count=verified;info.ownership_unverified_count=unverified;info.auto_unowned_count=[...unowned].length;info.new_unowned_count=added;info.ownership_absent_count=absent;
 return plan;
}
