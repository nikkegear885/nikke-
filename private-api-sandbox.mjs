// The sandbox writes only this dedicated key, never the normal account keys.
export const SANDBOX_KEY='nikke_test_private_api_sandbox_v1';
const PARTS=['머리','몸통','장갑','다리'];
const TOTALS=['우코','공증','장탄','크확','크댐','명중','차댐','차속','방어'];
const canonical=(name,code)=>{
 if(code==='1012')return '사쿠라';if(code==='3015'||['사쿠라 (SR)','사쿠라 스즈하라'].includes(name))return '스즈하라 사쿠라';
 return String(name??'').normalize('NFKC').trim();
};
const norm=name=>canonical(name).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function stageSandbox(snapshot,baseline){
 if(!snapshot||!Array.isArray(snapshot.rows)||!snapshot.rows.length||!baseline||!Array.isArray(baseline.rows)||!Array.isArray(baseline.unowned)||!Array.isArray(baseline.unused))throw Error('시험 반영 자료가 불완전합니다.');
 const rows=structuredClone(baseline.rows);
 const unused=structuredClone(baseline.unused);
 const unowned=new Set(baseline.unowned);
 const lookup=new Map(),ambiguous=new Set();
 for(const row of rows){
   const name=row?.['이름'];
   if(typeof name!=='string'||!name.trim())throw Error('기존 계정 이름 정보 오류');
   const k=norm(name==='사쿠라'&&row['기업']==='어브노멀'?'스즈하라 사쿠라':name);
   if(lookup.has(k))ambiguous.add(k);else lookup.set(k,row);
 }
 let updated=0,changed=0,preserved=0;
 const skipped=[];
 const matched=new Set(),matchedNames=[];
 for(const u of snapshot.rows){
   const k=norm(canonical(u.name,u.code));
   if(!k||ambiguous.has(k)||!lookup.has(k)){skipped.push(u.name);continue;}
   if(matched.has(k))throw Error('중복된 계정 캐릭터 매칭');
   matched.add(k);
   const row=lookup.get(k);
   const set=(key,value)=>{if(!Object.is(row[key],value)){row[key]=value;changed++;}};
   const copyKnown=(key,value)=>{if(value===null||value===undefined){preserved++;return;}set(key,value);};
   copyKnown('돌파',u.grade);copyKnown('코강',u.core);
   ['스킬1','스킬2','버스트스킬'].forEach((key,i)=>copyKnown(key,u.skills[i]));
   if(u.parts.length!==4||!PARTS.every(p=>u.parts.some(g=>g.part===p)))throw Error('장비 부위 오류');
   const totals=Object.fromEntries(TOTALS.map(x=>[x,0]));
   for(const g of u.parts){
     const p=g.part;
     if(g.options.length!==3)throw Error('장비 줄 오류');
     // Explicitly unequipped slots cannot retain the old item's manufacturer or level.
     // For a present item, an absent manufacturer remains unknown.
     if(g.tier===0){
       if(g.options.some(o=>o.status!=='empty')||(g.level!==null&&g.level!==undefined&&g.level!==0))throw Error('미착용 장비의 옵션 또는 레벨 정보가 일치하지 않습니다.');
       set(p+'_티어',0);set(p+'_레벨',0);set(p+'_기업장비','');
     }else{
       copyKnown(p+'_티어',g.tier);copyKnown(p+'_레벨',g.level);
       copyKnown(p+'_기업장비',g.corporation);
     }
     for(const [i,o] of g.options.entries()){
       if(o.line!==i+1)throw Error('옵션 줄 불일치');
       const key=p+'_옵'+(i+1);
       if(o.status==='empty'){set(key,null);set(key+'값',null);continue;}
       if(o.status!=='decoded'||!TOTALS.includes(o.name)||!Number.isFinite(o.percent))throw Error('옵션 미확인');
       set(key,o.name);set(key+'값',o.percent);totals[o.name]+=Math.round(o.percent*100);
     }
   }
   for(const name of TOTALS)set(name+'(%)',totals[name]/100);
   set('__nikkeSyncedOwned',true);
   for(const name of unowned)if(norm(name)===norm(row['이름']))unowned.delete(name);
   matchedNames.push(row['이름']);
   updated++;
 }
 // No global reset, even when the roster claims complete. This is a partial-only sandbox.
 return {rows,unused,unowned:[...unowned],matchedNames,summary:{updated,changed,preserved,skipped,unresolved:[...snapshot.unresolved],untouched:rows.length-updated}};
}
export function readBaseline(storage,account,snapshot){
 if(account==='__fresh__'){
   return {rows:snapshot.rows.map(u=>({'이름':canonical(u.name,u.code)})),unused:[],unowned:[]};
 }
 const names=JSON.parse(storage.getItem('nikke_account_names_v1')||'["계정1","계정2"]');
 if(!Array.isArray(names)||!names.includes(account))throw Error('대상 계정이 바뀌었습니다.');
 const read=(prefix,defaultValue)=>{const v=storage.getItem(prefix+encodeURIComponent(account));return v===null?defaultValue:JSON.parse(v);};
 const rows=read('nikkeGearManagerV6_account_',null);
 if(!Array.isArray(rows))throw Error('저장된 계정이 없습니다. 새 시험 계정을 선택하세요.');
 return {rows,unused:read('nikke_unused_characters_v3_',[]),unowned:read('nikke_unowned_characters_v1_',[])};
}
export function saveSandbox(storage,staged,account){
 const payload={version:1,source:account,savedAt:new Date().toISOString(),...staged};
 const serialized=JSON.stringify(payload);
 storage.setItem(SANDBOX_KEY,serialized);
 return JSON.parse(serialized);
}
