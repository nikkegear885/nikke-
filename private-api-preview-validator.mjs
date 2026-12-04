// Read-only private API preview. No storage, account writes, or network calls.
export const PARTS=Object.freeze(['머리','몸통','장갑','다리']);
const TYPES=Object.freeze({
 ele:'우코',hit:'명중',ammo:'장탄',atk:'공증',cdmg:'차댐',cspd:'차속',crit:'크확',critd:'크댐',def:'방어'
});
const groups=Object.freeze({ele:70005,hit:70006,ammo:70007,atk:70008,cdmg:70009,cspd:70010,crit:70011,critd:70012,def:70013});
const fail=message=>{throw new Error(message);};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const validCode=x=>typeof x==='string'&&/^\d{1,12}$/.test(x);
const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const validName=x=>typeof x==='string'&&x.trim().length>0&&x.length<=100&&!!norm(x);
function validateOption(raw,id,line){
 if(!record(raw)||raw.line!==line||raw.id!==id)fail('옵션 ID 또는 줄 위치 불일치');
 if(raw.status==='empty'&&id===0)return {line,status:'empty'};
 if(raw.status!=='decoded'||!integer(id,7000501,7001315)||!Object.hasOwn(TYPES,raw.key)||groups[raw.key]!==Math.floor(id/100)||raw.tier!==id%100||!integer(raw.tier,1,15)||!Number.isFinite(raw.percent)||raw.percent<=0||raw.percent>100||!Number.isSafeInteger(raw.raw_value)||Math.abs(raw.raw_value)/100!==raw.percent)fail('검증되지 않은 옵션 데이터가 있습니다.');
 return {line,status:'decoded',name:TYPES[raw.key],percent:raw.percent,tier:raw.tier};
}
export function validatePreview(p){
 if(!record(p)||p.ok!==true||p.preview_only!==true||p.apply_allowed!==false)fail('개인 API 읽기 전용 응답 파일이 아닙니다.');
 if(![81,82,83,84,85].includes(p.area_id))fail('서버 정보 오류');
 if(!integer(p.character_count,1,1000)||p.detail_count!==p.character_count||!Array.isArray(p.updates)||!Array.isArray(p.ownedNames)||!Array.isArray(p.unresolved))fail('캐릭터 조회 결과 불완전');
 const d=p.diagnostics;
 if(!record(d)||d.effect_decoder_revision!=='0.1.8-overload-preview'||d.overload_conversion_complete!==true||d.overload_missing_slots!==0||d.overload_unresolved_slots!==0||!Array.isArray(d.overload_unresolved_ids)||d.overload_unresolved_ids.length||d.roster_unique_code_count!==p.character_count||d.detail_unique_code_count!==p.character_count||!Array.isArray(d.unknown_roster_codes)||!Array.isArray(d.missing_detail_codes)||d.missing_detail_codes.length||!Array.isArray(d.unexpected_detail_codes)||d.unexpected_detail_codes.length||!Array.isArray(d.duplicate_detail_codes)||d.duplicate_detail_codes.length||!integer(d.overload_decoded_slots,0,12000)||!integer(d.overload_empty_slots,0,12000)||d.overload_decoded_slots+d.overload_empty_slots!==p.character_count*12)fail('API 진단 검사 불통과');
 const unresolved=new Set(p.unresolved.map(u=>u?.name_code));
 if([...unresolved].some(x=>!validCode(x))||unresolved.size!==p.unresolved.length||d.unknown_roster_codes.length!==unresolved.size||d.unknown_roster_codes.some(x=>!unresolved.has(x))||p.updates.length+unresolved.size!==p.character_count||p.ownedNames.length!==p.updates.length||p.roster_complete!==(unresolved.size===0))fail('보유 캐릭터 식별 수 불일치');
 if(p.ownedNames.some(x=>!validName(x)))fail('보유 이름 오류');
 const names=new Set(p.ownedNames.map(norm));
 if(names.size!==p.ownedNames.length)fail('중복 보유 이름');
 const seen=new Set(unresolved),seenNames=new Set();
 let decoded=0,empty=0;
 const rows=p.updates.map(u=>{
  if(!record(u)||!validCode(u.name_code)||seen.has(u.name_code)||!validName(u.name)||!names.has(norm(u.name))||seenNames.has(norm(u.name))||!record(u.parts))fail('캐릭터 식별 정보 오류');
  seen.add(u.name_code);seenNames.add(norm(u.name));
  const parts=PARTS.map(part=>{
   const g=u.parts[part];
   if(!record(g)||!Array.isArray(g.raw_option_ids)||g.raw_option_ids.length!==3||!Array.isArray(g.overload_preview)||g.overload_preview.length!==3)fail('장비 옵션 구조 오류');
   const options=g.overload_preview.map((v,k)=>validateOption(v,g.raw_option_ids[k],k+1));
   options.forEach(o=>o.status==='decoded'?decoded++:empty++);
   const numberOrNull=(v,min,max)=>integer(v,min,max)?v:null;
   return {part,tier:numberOrNull(g.tier,0,10),level:numberOrNull(g.level,0,5),corporation:['ELYSION','MISSILIS','TETRA','PILGRIM','ABNORMAL'].includes(g.corporation_type)?g.corporation_type:null,options};
  });
  const n=(v,min,max)=>integer(v,min,max)?v:null;
  return {name:u.name,code:u.name_code,grade:n(u.grade,0,3),core:n(u.core,0,7),skills:[n(u.skill1,0,10),n(u.skill2,0,10),n(u.burstSkill,0,10)],parts};
 });
 if(decoded>d.overload_decoded_slots||empty>d.overload_empty_slots||d.overload_decoded_slots-decoded+d.overload_empty_slots-empty!==unresolved.size*12)fail('옵션 집계 불일치');
 return {area:p.area_id,total:p.character_count,unresolved:[...unresolved],decoded,empty,totalDecoded:d.overload_decoded_slots,totalEmpty:d.overload_empty_slots,rows};
}
