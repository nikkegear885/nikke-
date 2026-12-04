import {validatePreview} from './private-api-preview-validator.mjs?v=2';
import {WORKER_ORIGIN} from './private-api-connection.mjs?v=1';
import {commitLocalPlan,restoreLocalBackup,extendPlanWithLevels,profileReplacementRequired} from './private-api-local-apply.mjs?v=1582';
import {createOwnershipPlan} from './private-api-ownership-v1572.mjs?v=1582';
const areas={81:'일본 (JP)',82:'북미 (NA)',83:'한국 (KR)',84:'글로벌 (Global)',85:'동남아 (SEA)'};
function publicURL(raw){
 const u=new URL(raw.trim()),id=u.searchParams.get('openid');
 if(u.origin!=='https://www.blablalink.com'||u.pathname!=='/user'||u.username||u.password||u.searchParams.getAll('openid').length!==1||!id||!(/^[A-Za-z0-9+/_=-]{12,256}$/.test(id)))throw Error('올바른 BlaBlaLink 공개 프로필 주소를 입력해 주세요.');
 const decoded=atob(id.replace(/-/g,'+').replace(/_/g,'/'));
 if(!/^29080-\d{5,30}$/.test(decoded))throw Error('NIKKE 프로필 주소가 아닙니다.');
 const clean=new URL('https://www.blablalink.com/user');clean.searchParams.set('openid',btoa(decoded));return clean.href;
}
const publicErrors={
 private_roster:'보유 니케 목록이 비공개입니다. 공식 서버에서 조회를 차단했습니다.',
 public_service_not_configured:'공용 조회용 계정 설정이 아직 완료되지 않았습니다.',
 public_service_not_separate:'공용 조회용 계정 분리 설정을 확인해야 합니다.',
 public_service_unverified:'관리자의 공개·비공개 검증 완료 후 사용할 수 있습니다.',
 public_viewer_self_blocked:'조회용 서비스 계정 자체는 공용 동기화에서 제외됩니다.',
 public_roster_changed:'조회 도중 공개 상태 또는 보유 목록이 변경되었습니다. 기존 기록을 유지합니다.',
 service_session_relogin_required:'공용 조회 계정의 인증이 만료되었습니다. 관리자 갱신이 필요합니다.',
 service_session_refresh_failed:'공용 인증 자동 갱신에 실패했습니다.',
 service_session_refresh_rejected:'공식 서버가 갱신된 공용 인증을 거부했습니다.',
 official_auth_required:'공식 API가 인증 없는 요청을 거부했습니다. 서버 측 공식 인증 방식의 추가 검증이 필요합니다.',
 public_roster_unavailable:'공개 보유 니케 목록을 받지 못했습니다. 공개 설정 또는 서버를 확인해 주세요.',
 public_details_unavailable:'공식 API에서 장비 상세 정보를 받지 못했습니다. 기존 기록은 유지됩니다.',
 public_access_unverified:'공식 API에서 공개 보유·장비 데이터 접근을 확인하지 못했습니다. ShiftyPad 공개 설정을 확인해 주세요. 공개 설정이 정상이어도 공식 API가 별도 인증을 요구하면 이 시험 경로는 실패할 수 있습니다.',
 selected_area_mismatch:'요청한 서버와 응답 서버가 일치하지 않습니다. 기존 기록은 유지됩니다.',
 incomplete_public_data:'공개 데이터가 불완전합니다. 기존 계정 데이터는 유지합니다.',
 rate_limited:'조회 횟수 제한에 도달했습니다. 잠시 후 다시 시도해 주세요.',
 public_rate_limit_unconfigured:'공용 조회 서버 설정이 아직 완료되지 않았습니다.',
 upstream_unavailable:'공식 API 연결에 실패했습니다.',
 invalid_profile_or_area:'프로필 주소 또는 서버 선택을 확인해 주세요.'
};

let overlay=null,target='',busy=false,previousFocus=null;
const $=id=>overlay.querySelector('#'+id);
const accountNames=()=>window.__NIKKE_TEST_SYNC_ACCOUNTS__().names;
const status=(message,type='')=>{const el=$('blDirectStatus');el.className='bl-direct-status '+type;el.textContent=message;};
function injectStyle(){
 const style=document.createElement('style');style.id='bl-direct-private-style';
    style.textContent = [
      '.bl-direct-backdrop{position:fixed;inset:0;z-index:100001;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(2,5,14,.58);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
      '.bl-direct-backdrop.open{display:flex}',
      '.bl-direct-modal{width:min(590px,96vw);max-height:92vh;overflow:auto;border:1px solid #c7d9e5;border-radius:16px;background:#f8fcfe;color:#334e60;box-shadow:0 28px 90px rgba(0,0,0,.38)}',
      'html.dark-theme .bl-direct-modal{background:#101827;color:#e7edf9;border-color:#30415e}',
      '.bl-direct-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 16px;border-bottom:1px solid #d4e4ec;background:#edf7fb}',
      '.bl-direct-help-link{margin-left:auto;white-space:nowrap;color:#1976d2!important;text-decoration:underline!important;text-underline-offset:2px;font-size:10px;font-weight:900}',
      '.bl-direct-footer{display:flex;justify-content:flex-end;padding:0 16px 14px}',
      /* Strongly emphasize the site-guide action at the bottom-right of the sync modal. */
      '.bl-direct-footer{display:flex;justify-content:flex-end;padding:0 16px 14px}',
      '.bl-direct-site-help{display:inline-flex;align-items:center;justify-content:center;gap:7px;max-width:100%;box-sizing:border-box;padding:9px 13px;border:2px solid #df9328;border-radius:9px;background:#ffedcf;color:#874500!important;text-decoration:none!important;font-size:12px;font-weight:1000;line-height:1.35;text-align:right;white-space:normal;box-shadow:0 3px 0 rgba(166,93,14,.16),0 4px 12px rgba(214,142,50,.22);transition:transform .15s ease,background .15s ease,border-color .15s ease,box-shadow .15s ease}',
      '.bl-direct-site-help:before{content:"ⓘ";display:inline-flex;align-items:center;justify-content:center;flex:0 0 18px;width:18px;height:18px;border-radius:50%;background:#d98513;color:#fff;font-size:13px;font-weight:1000;line-height:1}',
      '.bl-direct-site-help:hover,.bl-direct-site-help:focus-visible{transform:translateY(-1px);background:#ffdfa6;border-color:#c9780d;color:#713800!important;box-shadow:0 4px 0 rgba(166,93,14,.16),0 6px 15px rgba(214,142,50,.30);outline:2px solid rgba(223,147,40,.22);outline-offset:2px}',
      'html.dark-theme .bl-direct-site-help{background:#382713;border-color:#e6a13b;color:#ffe0a5!important;box-shadow:0 3px 0 rgba(0,0,0,.25),0 4px 13px rgba(0,0,0,.24)}',
      'html.dark-theme .bl-direct-site-help:before{background:#e6a13b;color:#2b1b08}',
      'html.dark-theme .bl-direct-site-help:hover,html.dark-theme .bl-direct-site-help:focus-visible{background:#4b3319;border-color:#ffc56a;color:#fff0ce!important}',
      '.bl-direct-footer .known-bugs-top-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:40px!important;min-height:40px!important;max-height:40px!important;box-sizing:border-box!important;margin:0!important;line-height:1!important;white-space:nowrap!important}',
      '.known-bugs-overlay{z-index:100100!important}',
      'html.dark-theme .bl-direct-head{background:#141f32;border-bottom-color:#293952}',
      '.bl-direct-head h3{margin:0;font-size:16px}',
      '.bl-direct-head small{display:block;margin-top:3px;color:#718797;font-size:10px}',
      'html.dark-theme .bl-direct-head small{color:#8796ad}',
      '.bl-direct-close{width:32px;height:32px;padding:0;border:1px solid #bfd6e2;border-radius:8px;background:#fff;color:#62798a;font-size:21px;line-height:1}',
      'html.dark-theme .bl-direct-close{background:#0d1525;border-color:#33435f;color:#b6c4d9}',
      '.bl-direct-body{padding:16px}',
      '.bl-direct-label{display:block;margin:0 0 6px;font-size:11px;font-weight:900;color:#486577}',
      'html.dark-theme .bl-direct-label{color:#aebbd0}',
      '.bl-direct-input{width:100%;box-sizing:border-box;padding:10px 11px;border:1px solid #c1d7e2;border-radius:8px;background:#fff;color:#314a5b;outline:none;font-size:12px}',
      'html.dark-theme .bl-direct-input{border-color:#33445f;background:#0b1323;color:#eaf0fc}',
      '.bl-direct-input:focus{border-color:#73acd0;box-shadow:0 0 0 3px rgba(94,162,202,.12)}',
      '.bl-direct-accounts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}',
      '.bl-direct-account{border:1px solid #bfd5e0;border-radius:9px;background:#fff;color:#61798a;padding:10px 11px;text-align:left;cursor:pointer}',
      'html.dark-theme .bl-direct-account{background:#0c1424;border-color:#2b3a54;color:#aebbd0}',
      '.bl-direct-account.active{border-color:#d79a3c;background:#fff4e4;color:#9a5a12;box-shadow:inset 0 0 0 1px rgba(215,154,60,.18)}',
      'html.dark-theme .bl-direct-account.active{border-color:#d49b42;background:#2c2114;color:#ffd38a}',
      '.bl-direct-account b{display:block;font-size:11px}',
      '.bl-direct-account span{display:block;margin-top:3px;font-size:9px;opacity:.78}',
      '.bl-direct-note{margin-top:12px;padding:10px 11px;border:1px solid #d3e1e8;border-radius:9px;background:#f3f8fb;color:#71828f;font-size:10px;line-height:1.55}',
      'html.dark-theme .bl-direct-note{border-color:#2d3c55;background:#0d1627;color:#93a2b8}',
      '.bl-direct-status{margin-top:10px;min-height:18px;font-size:10px;line-height:1.5}',
      '.bl-direct-status.success{color:#2e8765}',
      '.bl-direct-status.error{color:#bd5e62}',
       '.bl-direct-status.warning{color:#bb852b}',
      '.bl-direct-region-picker{margin-top:12px;padding:11px;border:1px solid #d8b46e;border-radius:9px;background:#fff8e9}',
      '.bl-direct-region-picker[hidden]{display:none!important}',
      'html.dark-theme .bl-direct-region-picker{border-color:#755a2e;background:#2a2114}',
      '.bl-direct-region-label{display:block;margin-bottom:6px;font-size:11px;font-weight:900}',
      '.bl-direct-region-select{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #d5b46f;border-radius:7px;background:#fff;color:#493c24;font-size:12px;font-weight:800}',
      'html.dark-theme .bl-direct-region-select{border-color:#755a2e;background:#121a29;color:#f2e2bd}',
      '.bl-direct-region-hint{margin-top:6px;font-size:10px;line-height:1.45;color:#8a6b30}',
      'html.dark-theme .bl-direct-region-hint{color:#d1b675}',
      '.bl-direct-actions{display:flex;gap:8px;margin-top:14px}',
      '.bl-direct-check{display:block;width:100%;margin-top:8px;padding:8px 10px;border:1px solid #8dc6ad;border-radius:8px;background:#effaf4;color:#247552;font-size:11px;font-weight:900;cursor:pointer}',
      '.bl-direct-check:hover:not(:disabled){background:#e0f5e9;border-color:#65ae8d}',
      '.bl-direct-check:disabled{opacity:.55;cursor:not-allowed}',
      'html.dark-theme .bl-direct-check{border-color:#376e58;background:#142b24;color:#9be0ba}',
      'html.dark-theme .bl-direct-check:hover:not(:disabled){background:#1c3a30;border-color:#4c9877}',
      '.bl-direct-primary{flex:1;border:1px solid #d88926;border-radius:9px;background:#f39a2f;color:#fff;padding:10px 12px;font-size:11px;font-weight:900;cursor:pointer}',
      '.bl-direct-primary:disabled{opacity:.55;cursor:not-allowed}',
      '.bl-direct-secondary{border:1px solid #bfd5e0;border-radius:9px;background:#fff;color:#61798a;padding:10px 12px;font-size:11px;font-weight:900;cursor:pointer}',
      'html.dark-theme .bl-direct-secondary{background:#0c1424;border-color:#2b3a54;color:#aebbd0}',
      '.bl-direct-profile{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 11px;border:1px solid #cddfe8;border-radius:9px;background:#fff}',
      '.bl-direct-profile[hidden]{display:none!important}',
      '.bl-direct-profile img{width:38px;height:38px;border-radius:50%;object-fit:cover;background:#e8eef3}',
      '.bl-direct-profile-name{font-size:12px;font-weight:900}',
      '.bl-direct-profile-sub{margin-top:3px;font-size:9px;color:#718797}',
      'html.dark-theme .bl-direct-profile{background:#0c1424;border-color:#2b3a54}',
      'html.dark-theme .bl-direct-profile-sub{color:#8d9bb1}'
    ].join('');

 style.textContent += '.bl-direct-modal [hidden]{display:none!important}.bl-direct-status{white-space:pre-line;overflow-wrap:anywhere}.bl-direct-note details{margin-top:6px}.bl-direct-note summary{cursor:pointer}.bl-direct-modal .bl-direct-footer{gap:8px}.bl-direct-admin{font-size:10px;opacity:.8}.bl-direct-account:disabled{opacity:.5}';
 // Small screens: prevent header links and account names from imposing a desktop minimum width.
 style.textContent += '.bl-direct-backdrop{box-sizing:border-box}.bl-direct-modal{box-sizing:border-box;min-width:0;max-width:100%}.bl-direct-modal *{box-sizing:border-box}.bl-direct-head>div{min-width:0}.bl-direct-account{min-width:0;overflow-wrap:anywhere}.bl-direct-note a{overflow-wrap:anywhere}.bl-direct-input,.bl-direct-region-select{min-width:0;max-width:100%}@media(max-width:480px){.bl-direct-backdrop{padding:10px}.bl-direct-modal{width:100%;max-height:calc(100dvh - 20px)}.bl-direct-head{flex-wrap:wrap;gap:6px;padding:12px}.bl-direct-head>div:first-child{flex:1 1 100%}.bl-direct-head>div:last-child{flex:1 1 100%;justify-content:flex-end;flex-wrap:wrap}.bl-direct-help-link{white-space:normal}.bl-direct-body{padding:12px}.bl-direct-close{flex:none}.bl-direct-actions>*{min-width:0}.bl-direct-accounts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}';
 document.head.appendChild(style);
}
function setBusy(value){busy=value;for(const id of ['blDirectUrl','blDirectRegionSelect','blStart','blCheck','blDirectClose','blDirectDismiss','blRestore'])$(id).disabled=value;overlay.querySelectorAll('.bl-direct-account').forEach(x=>x.disabled=value);}
function savedUrl(account){return localStorage.getItem('nikke_bl_profile_url_'+encodeURIComponent(account))||'';}
function setTarget(account,load=true){target=account;overlay.querySelectorAll('.bl-direct-account').forEach(b=>{b.classList.toggle('active',b.dataset.account===target);b.setAttribute('aria-pressed',String(b.dataset.account===target));});if(load){$('blDirectUrl').value=savedUrl(account);$('blDirectRegionSelect').value='';try{const m=JSON.parse(localStorage.getItem('nikkeBlSyncMeta_'+encodeURIComponent(account))||'null');if(savedUrl(account)&&Object.hasOwn(areas,m?.areaId))$('blDirectRegionSelect').value=String(m.areaId);}catch{}}status('');}
function close(){if(busy)return;overlay.classList.remove('open');if(previousFocus?.isConnected)previousFocus.focus();}
function create(){
 injectStyle();overlay=document.createElement('div');overlay.className='bl-direct-backdrop';
 overlay.innerHTML=`<div class="bl-direct-modal" role="dialog" aria-modal="true" aria-labelledby="blDirectTitle">
 <div class="bl-direct-head"><div><h3 id="blDirectTitle">BlaBlaLink 계정 동기화</h3><small>공개 프로필 URL로 계정 정보를 동기화합니다.</small></div><div style="display:flex;align-items:center;gap:8px;margin-left:auto"><a class="bl-direct-help-link" href="https://gall.dcinside.com/mgallery/board/view?id=gov&no=5423342" target="_blank" rel="noopener noreferrer">블라링크 계정주소 확인법</a><button type="button" id="blDirectClose" class="bl-direct-close" aria-label="닫기">×</button></div></div>
 <div class="bl-direct-body">
 <label class="bl-direct-label" for="blDirectUrl">공개 BlaBlaLink 프로필 URL</label><input id="blDirectUrl" class="bl-direct-input" type="url" autocomplete="off" maxlength="512" placeholder="https://www.blablalink.com/user?openid=...">
 <div class="bl-direct-accounts"><button type="button" class="bl-direct-account" data-slot="0"><b></b><span>이 계정에 동기화</span></button><button type="button" class="bl-direct-account" data-slot="1"><b></b><span>이 계정에 동기화</span></button></div>
 <div style="margin-top:6px;font-size:10px;color:#71828f;text-align:center">계정명은 우측 톱니 아이콘을 눌러 변경가능합니다</div>
 <div class="bl-direct-note">공개 프로필 URL 동기화는 자체 API의 공용 서비스 세션이 정상일 때 작동합니다.</div>
 <div class="bl-direct-region-picker"><label class="bl-direct-region-label" for="blDirectRegionSelect">서버 선택 (자동 확인 실패 시 직접 선택)</label><select class="bl-direct-region-select" id="blDirectRegionSelect"><option value="">자동 확인 (보유 서버 조회)</option><option value="81">일본 (JP)</option><option value="82">북미 (NA)</option><option value="83">한국 (KR)</option><option value="84">글로벌</option><option value="85">동남아</option></select><div class="bl-direct-region-hint">자동 조회가 실패하면 실제 플레이하는 서버를 직접 선택해 다시 시도할 수 있습니다.</div></div>
 <div class="bl-direct-actions"><button type="button" id="blStart" class="bl-direct-primary">동기화 시작</button><button type="button" id="blDirectDismiss" class="bl-direct-secondary">닫기</button></div>
 <button type="button" id="blCheck" class="bl-direct-check">조회 상태 확인 · 계정 데이터 변경 없음</button>
 <div id="blDirectStatus" class="bl-direct-status" role="status" aria-live="polite"></div>
 <div class="bl-direct-note">비밀번호·Cookie·game_token은 입력하지 않습니다. 동기화 시작 시 검증 후 자동 반영합니다. 기존 기록은 자동 백업하며 확인된 캐릭터 코드 기준으로 미보유를 갱신합니다. 같은 프로필의 미식별 정보는 유지하며 다른 프로필로 변경할 때는 기존 정보를 자동 백업한 뒤 즉시 반영합니다. 본섭·테섭은 저장 공간을 공유합니다.</div>
 <div class="bl-direct-note"><details><summary>관리 및 복구</summary><button type="button" id="blRestore" class="bl-direct-secondary">마지막 반영 복구</button></details></div>
 </div><div class="bl-direct-footer"><button type="button" id="blKnownBugs" class="btn known-bugs-top-btn">인지한 버그</button></div></div>`;
 document.body.appendChild(overlay);
 $('blDirectClose').addEventListener('click',close);$('blDirectDismiss').addEventListener('click',close);
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay.classList.contains('open'))close();});
 overlay.querySelectorAll('.bl-direct-account').forEach(b=>b.addEventListener('click',()=>{if(!busy)setTarget(b.dataset.account);}));
 for(const id of ['blDirectUrl','blDirectRegionSelect'])$(id).addEventListener('input',()=>{status('');});
 $('blStart').addEventListener('click',()=>query(true));$('blCheck').addEventListener('click',()=>query(false));
 $('blRestore').addEventListener('click',()=>{if(busy)return;if(!confirm(target+'의 마지막 반영을 복구합니다. 다른 본섭·테섭 창을 닫았는지 확인해 주세요. 계속할까요?'))return;try{restoreLocalBackup(localStorage,target);window.__NIKKE_TEST_SYNC_REFRESH__(target);window.__NIKKE_TEST_LEVELS_REFRESH__?.(target);status('마지막 반영 복구 완료.','success');}catch(e){status('복구 중단: '+e.message,'error');}});
 $('blKnownBugs').addEventListener('click',()=>{if(!busy){close();window.openKnownBugsPanel?.();}});
}
async function query(prepare){
 if(busy)return;let url;try{url=publicURL($('blDirectUrl').value);}catch{status('올바른 BlaBlaLink 공개 프로필 주소를 입력해 주세요.','error');return;}
 const account=target,chosen=$('blDirectRegionSelect').value;setBusy(true);status('공개 프로필을 조회하는 중…');
 const suffix=encodeURIComponent(account);
 const keys=['nikke_account_names_v1',...['nikkeGearManagerV6_account_','nikke_unowned_characters_v1_','nikke_synced_owned_characters_v1_','nikke_unused_characters_v3_','nikke_bl_profile_url_','nikkeBlSyncMeta_','nikke_gm_calculator_levels_v1_'].map(k=>k+suffix)];
 let before=null,completed=false;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
 try{
  if(prepare)before=keys.map(k=>[k,localStorage.getItem(k)]);
  const response=await fetch(WORKER_ORIGIN+'/public-sync-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile_url:url,...(chosen?{area_id:Number(chosen)}:{})}),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
  const payload=await response.json();
  if(!response.ok||payload.ok!==true){
   if(payload.error==='multiple_rosters'){
    const opts=(Array.isArray(payload.candidates)?payload.candidates:[]).filter(x=>Object.hasOwn(areas,x.area_id));
    throw Error('여러 서버가 확인되었습니다. 실제 서버를 선택하세요. '+opts.map(x=>areas[x.area_id]+' '+x.character_count+'명').join(' / '));
   }
   throw Error(publicErrors[payload.error]||'공개 조회 실패 (HTTP '+response.status+')');
  }
  if(payload.api_version!=='0.2.1-public-beta'||payload.local_partial_apply_allowed!==true)throw Error('공개 조회 응답 검증 실패');
  const parsed=validatePreview(payload);if(chosen&&Number(chosen)!==parsed.area)throw Error('요청 서버와 응답 서버가 일치하지 않습니다.');
  const desc=areas[parsed.area]+' · 보유 '+parsed.total+'명 / 식별 '+parsed.rows.length+'명'+(parsed.unresolved.length?' / 미식별 '+parsed.unresolved.length+'명 ('+parsed.unresolved.join(', ')+')':'');
  if(!prepare){
   const l=payload.levels,valid=(v,max)=>Number.isSafeInteger(v)&&v>=1&&v<=max?v:null;
   const same=l?.area_id===parsed.area,available=same&&l.status==='available';
   const synchro=available?valid(l.synchro_level,1200):null,outpost=available?valid(l.outpost_battle_level,800):null;
   const levelText=synchro!==null||outpost!==null?'싱크로 '+(synchro??'미조회')+' / 전초기지 '+(outpost??'미조회'):same&&l.status==='private'?'레벨 비공개':'레벨 미조회';
   status('조회 확인 완료 · '+desc+' · '+levelText+' · 오버로드 옵션 '+parsed.totalDecoded+'개 확인 · 기존 데이터 변경 없음','success');return;
  }
  if(account!==target||!accountNames().includes(account))throw Error('대상 계정이 변경되었습니다.');
  if(!before||before.some(([k,v])=>localStorage.getItem(k)!==v))throw Error('조회 중 다른 창에서 계정 데이터가 변경되었습니다. 다시 동기화해 주세요.');
  const source={url,area:parsed.area};
  // Clicking Sync Start authorizes the selected slot's update, including a relink.
  if(profileReplacementRequired(localStorage,account,source))source.replaceConfirmed=true;
  const plan=extendPlanWithLevels(localStorage,createOwnershipPlan(localStorage,account,parsed,source,window.__NIKKE_TEST_FRESH_SYNC_ROWS__?.(account)),source,payload.levels);
  status('검증 완료 · 원본 자동 백업 및 동기화 중…');
  const result=commitLocalPlan(localStorage,plan);
  try{window.__NIKKE_TEST_SYNC_REFRESH__(account);window.__NIKKE_TEST_LEVELS_REFRESH__?.(account);}catch{status('저장 완료 · 화면 갱신 실패. 새로고침해 주세요.','warning');return;}
  const l=result.levels,levelText=l.status==='available'?' · 싱크로 '+(l.synchro??'기존 값 유지')+' / 전초기지 '+(l.outpost??'기존 값 유지'):l.status==='private'?' · 레벨 비공개 (기존 값 유지)':' · 레벨 미조회 (기존 값 유지)';
  status('장비·스킬 동기화 완료 · '+desc+' · '+result.updated+'명 반영 · 원본 자동 백업 완료'+(result.profile_replaced?' · 프로필 변경 완료':'')+(result.ownership_applied?' · 미보유 '+result.auto_unowned_count+'명 (신규 '+result.new_unowned_count+'명)'+(result.ownership_unverified_count?' · 판정 보류 '+result.ownership_unverified_count+'명':''):' · 미보유 판정 보류')+levelText,parsed.unresolved.length?'warning':'success');
  completed=true;
 }catch(e){status(e.name==='AbortError'?'조회 시간 초과. 기존 데이터 유지.':String(e.message||'조회 실패'),'error');}
 finally{clearTimeout(timer);setBusy(false);if(completed)close();}
}
window.openPrivateSyncModal=()=>{
 if(!overlay)create();if(busy)return;previousFocus=document.activeElement;
 const a=window.__NIKKE_TEST_SYNC_ACCOUNTS__();overlay.querySelectorAll('.bl-direct-account').forEach((b,i)=>{b.dataset.account=a.names[i]||'';b.querySelector('b').textContent=a.names[i]||'';});
 setTarget(a.names.includes(a.active)?a.active:a.names[0]);overlay.classList.add('open');$('blDirectUrl').focus();
};
