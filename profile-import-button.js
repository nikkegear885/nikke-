/* NIKKE Gear Manager - direct BlaBlaLink public profile sync */
(function(){
  'use strict';

  var API = 'https://nikke-profile-verify.nikke-profile-verify.workers.dev';
  var overlay = null;
  var targetAccount = '';
  var working = false;

  function text(v){
    return String(v == null ? '' : v);
  }

  function getAccounts(){
    try{
      if(typeof ACCOUNTS !== 'undefined' && Array.isArray(ACCOUNTS)){
        return ACCOUNTS.slice();
      }
    }catch(_){}
    return Array.from(document.querySelectorAll('.account-switch-btn'))
      .map(function(b){ return text(b.textContent).trim(); })
      .filter(Boolean)
      .slice(0,2);
  }

  function validateProfileUrl(value){
    var u;
    try{
      u = new URL(String(value || '').trim());
    }catch(_){
      throw new Error('올바른 BlaBlaLink 프로필 URL을 입력해 주세요.');
    }
    if(
      u.protocol !== 'https:' ||
      u.hostname !== 'www.blablalink.com' ||
      u.pathname !== '/user' ||
      !u.searchParams.get('openid')
    ){
      throw new Error('공개 BlaBlaLink 프로필 URL을 정확하게 입력해 주세요.');
    }
    return u.toString();
  }

  async function requestSessionCheck(url){
    var response = await fetch(API + '/session-check', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({profile_url:url}),
      cache:'no-store',
      credentials:'omit'
    });
    var payload = await response.json().catch(function(){ return {}; });
    return {responseOk:response.ok,payload:payload};
  }

  var DEFAULT_REGION_OPTIONS = '<option value="">자동 확인 (보유 서버 조회)</option>' +
    '<option value="81">일본 (JP)</option><option value="82">북미 (NA)</option>' +
    '<option value="83">한국 (KR)</option><option value="84">글로벌</option><option value="85">동남아</option>';
  function regionLabel(areaId){
    return ({'81':'일본 (JP)','82':'북미 (NA)','83':'한국 (KR)','84':'글로벌 (Global)','85':'동남아 (SEA)'})[String(areaId)] || ('지역 ' + String(areaId));
  }
  function preferredRegionKey(account,url){
    var u=new URL(url);
    return 'nikke_external_region_v1_'+encodeURIComponent(account)+'_'+encodeURIComponent(u.searchParams.get('openid')||'');
  }
  function preferredRegion(account,url){
    try{
      var value=Number(localStorage.getItem(preferredRegionKey(account,url)));
      return [81,82,83,84,85].includes(value)?value:'';
    }catch(_){return '';}
  }
  function storePreferredRegion(account,url,area){
    if(![81,82,83,84,85].includes(Number(area)))return;
    try{localStorage.setItem(preferredRegionKey(account,url),String(area))}catch(_){}
  }

  function injectStyle(){
    if(document.getElementById('bl-direct-sync-style')) return;
    var style = document.createElement('style');
    style.id = 'bl-direct-sync-style';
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
      '.bl-direct-alternate{display:block;width:100%;margin:10px 0 0;padding:12px;border:1px solid #168f79;border-radius:9px;background:#e8f7f1;color:#13654f;font-size:12px;font-weight:900;cursor:pointer}',
      '.bl-direct-alternate:disabled{opacity:.55;cursor:not-allowed}',
      '.bl-direct-own-login{display:block;width:100%;margin:10px 0 0;padding:12px;border:2px solid #277ea5;border-radius:9px;background:#edf8ff;color:#175c81;font-size:12px;font-weight:900;cursor:pointer}',
      '.bl-direct-own-login:hover{background:#dceffc}',
      'html.dark-theme .bl-direct-own-login{background:#143044;color:#c4eafa;border-color:#508ab1}',
      'html.dark-theme .bl-direct-alternate{background:#173b31;color:#b0ecd7;border-color:#297f6b}',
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
    document.head.appendChild(style);
  }

  function accountsLabel(){
    var accounts = getAccounts();
    return [accounts[0] || '계정1', accounts[1] || '계정2'];
  }

  function ensureModal(){
    injectStyle();
    if(overlay) return overlay;

    overlay = document.createElement('div');
    overlay.className = 'bl-direct-backdrop';
    overlay.innerHTML =
      '<div class="bl-direct-modal" role="dialog" aria-modal="true" aria-labelledby="blDirectTitle">' +
        '<div class="bl-direct-head">' +
          '<div><h3 id="blDirectTitle">BlaBlaLink 계정 동기화</h3><small>공개 프로필 URL로 계정 정보를 동기화합니다.</small></div>' +
          '<div style="display:flex;align-items:center;gap:8px;margin-left:auto">' +
            '<a class="bl-direct-help-link" href="https://gall.dcinside.com/mgallery/board/view?id=gov&no=5423342" target="_blank" rel="noopener noreferrer">블라링크 계정주소 확인법</a>' +

            '<button type="button" class="bl-direct-close" aria-label="닫기">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="bl-direct-body">' +
          '<label class="bl-direct-label" for="blDirectUrl">공개 BlaBlaLink 프로필 URL</label>' +
          '<input id="blDirectUrl" class="bl-direct-input" type="url" autocomplete="off" placeholder="https://www.blablalink.com/user?openid=...">' +
          '<div class="bl-direct-accounts">' +
            '<button type="button" class="bl-direct-account" data-slot="0"><b id="blDirectA1">계정1</b><span>이 계정에 동기화</span></button>' +
            '<button type="button" class="bl-direct-account" data-slot="1"><b id="blDirectA2">계정2</b><span>이 계정에 동기화</span></button>' +
          '</div>' +
          '<div style="margin-top:6px;font-size:10px;color:#71828f;text-align:center">계정명은 우측 톱니 아이콘을 눌러 변경가능합니다</div>' +
          '<div class="bl-direct-note" style="margin-top:8px">외부 API 2곳에서 ret=11002 인증 만료가 확인되었습니다. 현재 가능한 별도 경로는 아래 본인 로그인 방식이며, 최초 1회 사용자 스크립트 설치가 필요합니다.</div>' +
          '<div class="bl-direct-region-picker" id="blDirectRegionPicker">' +
            '<label class="bl-direct-region-label" for="blDirectRegionSelect">서버 선택 (자동 확인 실패 시 직접 선택)</label>' +
            '<select class="bl-direct-region-select" id="blDirectRegionSelect">'+DEFAULT_REGION_OPTIONS+'</select>' +
            '<div class="bl-direct-region-hint">자동 조회가 실패해도 실제 플레이하는 서버를 직접 선택해 다시 시도할 수 있습니다. 외부 API의 공용 조회 계정이 차단된 경우 직접 선택도 실패할 수 있습니다.</div>' +
          '</div>' +
          '<div class="bl-direct-actions">' +
            '<button type="button" class="bl-direct-primary">동기화 시작</button>' +
            '<button type="button" class="bl-direct-secondary">닫기</button>' +
          '</div>' +
          '<button type="button" class="bl-direct-own-login">내 BlaBlaLink 로그인으로 동기화 (스크립트 설치 필요)</button>' +
          '<div class="bl-direct-note" style="margin-top:5px">서버의 공용 인증을 사용하지 않고, 공식 BlaBlaLink 사이트에서 로그인한 내 계정으로 직접 조회합니다. 비밀번호나 토큰을 이 사이트에 입력하지 않습니다.</div>' +
          '<button type="button" class="bl-direct-alternate">기존 대체 API 다시 시도 (인증 복구 시)</button>' +
          '<div class="bl-direct-note" style="margin-top:5px">임시 대체 API에는 공개 프로필 ID만 전달합니다. 최초 이용 시 별도 동의를 요청합니다. 비밀번호·쿠키·토큰은 전송하지 않습니다. 오버로드 옵션은 조회되지 않을 수 있습니다.</div>' +
          '<button type="button" class="bl-direct-check">서비스 세션 유효성 확인 · 계정 데이터 변경 없음</button>' +
          '<div class="bl-direct-status" id="blDirectStatus"></div>' +
          '<div class="bl-direct-note">비밀번호·Cookie·game_token은 이 사이트에 입력하지 않습니다. 사이트의 동기화 서버가 별도 서비스 세션으로 공개 프로필을 조회합니다.</div>' +
          '<div class="bl-direct-profile" id="blDirectProfile" hidden>' +
            '<img id="blDirectAvatar" alt="">' +
            '<div><div class="bl-direct-profile-name" id="blDirectName"></div><div class="bl-direct-profile-sub" id="blDirectSub"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="bl-direct-footer">' +
          '<button type="button" class="btn known-bugs-top-btn" id="knownBugsBtn" onclick="openKnownBugsPanel()">인지한 버그</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    function close(){
      overlay.classList.remove('open');
    }

    overlay.querySelector('.bl-direct-close').addEventListener('click', close);
    overlay.querySelector('.bl-direct-secondary').addEventListener('click', close);
    overlay.addEventListener('click', function(e){
      if(e.target === overlay) close();
    });
    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape' && overlay.classList.contains('open')) close();
    });

    overlay.querySelectorAll('.bl-direct-account').forEach(function(btn){
      btn.addEventListener('click', function(){
        var accounts = getAccounts();
        var idx = Number(btn.getAttribute('data-slot') || 0);
        targetAccount = accounts[idx] || accounts[0] || '계정1';
        overlay.querySelectorAll('.bl-direct-account').forEach(function(x){
          x.classList.remove('active');
        });
        btn.classList.add('active');
      });
    });

    overlay.querySelector('.bl-direct-check').addEventListener('click', async function(){
      if(working) return;

      var input = overlay.querySelector('#blDirectUrl');
      var status = overlay.querySelector('#blDirectStatus');
      var checkButton = overlay.querySelector('.bl-direct-check');
      var primary = overlay.querySelector('.bl-direct-primary');

      var url;
      try{
        url = validateProfileUrl(input.value.trim());
      }catch(err){
        status.className = 'bl-direct-status error';
        status.textContent = text(err && err.message || err);
        return;
      }

      working = true;
      checkButton.disabled = true;
      primary.disabled = true;
      status.className = 'bl-direct-status';
      status.textContent = '서비스 세션을 갱신하고 NIKKE API 인증을 읽기 전용으로 확인하는 중…';

      try{
        var checkResult = await requestSessionCheck(url);
        var payload = checkResult.payload;
        if(!checkResult.responseOk || !payload || payload.ok !== true){
          throw new Error((payload && payload.message) || '세션 유효성 확인에 실패했습니다.');
        }
        status.className = 'bl-direct-status success';
        status.textContent = payload.message || '세션과 NIKKE API 인증이 정상입니다. 계정 데이터는 변경하지 않았습니다.';
        if(payload.checked_area){
          status.textContent += ' 확인 지역: ' + regionLabel(payload.checked_area) + '.';
        }
      }catch(err){
        status.className = 'bl-direct-status error';
        status.textContent = text(err && err.message || err || '세션 유효성 확인에 실패했습니다.');
      }finally{
        working = false;
        checkButton.disabled = false;
        primary.disabled = false;
      }
    });

    overlay.querySelector('#blDirectUrl').addEventListener('input', function(){
      var select = overlay.querySelector('#blDirectRegionSelect');
      var primary = overlay.querySelector('.bl-direct-primary');
      if(select) select.innerHTML = DEFAULT_REGION_OPTIONS;
      if(primary) primary.textContent = '동기화 시작';
    });

    overlay.querySelector('.bl-direct-primary').addEventListener('click', async function(){
      if(working)return;
      var input=overlay.querySelector('#blDirectUrl');
      var status=overlay.querySelector('#blDirectStatus');
      var primary=overlay.querySelector('.bl-direct-primary');
      var card=overlay.querySelector('#blDirectProfile');
      var regionPicker=overlay.querySelector('#blDirectRegionPicker');
      var regionSelect=overlay.querySelector('#blDirectRegionSelect');
      var requestedAreaId=null;
      var accounts=getAccounts();
      targetAccount=targetAccount||accounts[0]||'계정1';
      var selectedTargetAccount=targetAccount;
      var areaValue=regionSelect?String(regionSelect.value||'').trim():'';
      if(areaValue) requestedAreaId=Number(areaValue);
      var url;
      try{url=validateProfileUrl(input.value.trim())}
      catch(error){status.className='bl-direct-status error';status.textContent=text(error&&error.message||error);return;}
      working=true;
      primary.disabled=true;
      card.hidden=true;
      status.className='bl-direct-status';
      status.textContent='외부 NIKKE API로 장비·스킬 데이터를 확인하는 중…';
      try{
        var fetchExternal=window.__NIKKE_GM_SCRIPTLESS_SYNC__;
        if(typeof fetchExternal!=='function')
          throw new Error('설치 없는 동기화 모듈을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.');
        var payload=await fetchExternal(url,{
          areaId:requestedAreaId===null?'':requestedAreaId,
          preferredAreaId:preferredRegion(selectedTargetAccount,url),
          onProgress:function(message){status.textContent=message;}
        });
        var apply=window.__NIKKE_GM_APPLY_SYNC__;
        if(typeof apply!=='function')throw new Error('사이트 계정 동기화 모듈을 찾지 못했습니다.');
        // All external pages and known-character options/skills are validated before writing.
        payload.profile_url=url;
        apply(payload,selectedTargetAccount);
        try{localStorage.setItem('nikke_bl_profile_url_'+encodeURIComponent(selectedTargetAccount),url)}catch(_){}
        if(requestedAreaId!==null)storePreferredRegion(selectedTargetAccount,url,payload.area_id);
        primary.textContent='동기화 시작';
        status.className='bl-direct-status '+(payload.partial_identification?'warning':'success');
        status.textContent=(payload.partial_identification?(payload.ownership_complete_applied?'보유 목록 동기화 완료(상세 일부 누락)':'확인된 니케만 부분 동기화 완료'):'장비·스킬 동기화 완료')+' · '+regionLabel(payload.area_id)+' · '+payload.character_count+'명 반영'
          +(payload.skipped_character_count?' · 사이트 미등록 '+payload.skipped_character_count+'명 제외 ('+payload.skipped_character_names.slice(0,20).join(', ')+')':'')
          +(Number(payload.unresolved_character_count)>0?' · 식별 불가 '+payload.unresolved_character_count+'명은 기존 데이터 유지 (미갱신: '+(payload.unresolved_character_codes||[]).join(', ')+')':'')
          +' · 기존 싱크로·전초기지 레벨 유지';
        status.textContent+=payload.ownership_complete_applied
          ? ' · 미보유 '+payload.auto_unowned_count+'명 자동 표시 (신규 '+payload.new_unowned_count+'명)'
          : ' · 전체 보유 신원 미확인으로 미보유 자동 판정 보류';
      }catch(error){
        if(error&&error.code==='multiple_areas'&&Array.isArray(error.candidates)&&error.candidates.length>1){
          if(regionSelect){
            regionSelect.innerHTML='<option value="">지역 선택…</option>';
            error.candidates.forEach(function(candidate){
              var area=Number(candidate&&candidate.area_id);
              if(![81,82,83,84,85].includes(area))return;
              var opt=document.createElement('option');
              opt.value=String(area);
              opt.textContent=regionLabel(area)+' · '+String(Number(candidate.character_count)||0)+'명';
              regionSelect.appendChild(opt);
            });
          }
          primary.textContent='선택한 지역으로 동기화';
          if(regionSelect) regionSelect.focus();
        }
        status.className='bl-direct-status error';
        status.textContent=text(error&&error.message||error||'외부 API 동기화에 실패했습니다. 기존 데이터는 유지됩니다.');
        if(error&&error.code==='provider_auth_expired')
          status.textContent+=' 현재 외부 API 인증이 만료되었습니다. [내 BlaBlaLink 로그인으로 동기화]를 이용해 주세요.';
      }finally{
        working=false;
        primary.disabled=false;
      }
    });

    overlay.querySelector('.bl-direct-alternate').addEventListener('click', async function(){
      if(working)return;
      var status=overlay.querySelector('#blDirectStatus');
      var input=overlay.querySelector('#blDirectUrl');
      var button=overlay.querySelector('.bl-direct-alternate');
      var primary=overlay.querySelector('.bl-direct-primary');
      var regionSelect=overlay.querySelector('#blDirectRegionSelect');
      var adapter=window.__NIKKE_GM_EXTERNAL_SYNC__;
      var account=targetAccount||getAccounts()[0]||'계정1';
      var url;
      try{url=validateProfileUrl(input.value.trim());}
      catch(error){status.className='bl-direct-status error';status.textContent=text(error?.message||error);return;}
      if(!adapter||typeof adapter.getRoster!=='function'){
        status.className='bl-direct-status error';
        status.textContent='임시 동기화 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.';
        return;
      }
      // The alternate provider is independently operated. Obtain consent before sending openid.
      if(!adapter.allowExternalRequest()){
        status.className='bl-direct-status warning';
        status.textContent='외부 API 이용에 동의하지 않아 계정 데이터를 변경하지 않았습니다.';
        return;
      }
      working=true;button.disabled=true;primary.disabled=true;
      status.className='bl-direct-status';
      status.textContent='임시 대체 API로 서버별 보유 목록을 조회하는 중…';
      try{
        var raw=await adapter.getRoster(url);
        var candidates=adapter.candidates(raw);
        var areaText=String(regionSelect?.value||'').trim();
        var area=areaText?Number(areaText):null;
        if(area===null&&candidates.length>1){
          var remembered=preferredRegion(account,url);
          if(candidates.some(x=>x.area_id===remembered))area=remembered;
          else{
            if(regionSelect){
              regionSelect.innerHTML='<option value="">지역 선택…</option>';
              candidates.forEach(x=>{
                var opt=document.createElement('option');
                opt.value=String(x.area_id);
                opt.textContent=regionLabel(x.area_id)+' · '+x.character_count+'명';
                regionSelect.appendChild(opt);
              });
              regionSelect.focus();
            }
            throw new Error('여러 서버에서 니케가 확인됐습니다. 실제 플레이하는 서버를 선택한 뒤 임시 동기화를 다시 눌러 주세요.');
          }
        }
        if(area===null&&candidates.length===1)area=candidates[0].area_id;
        if(!candidates.some(x=>x.area_id===area))
          throw new Error('선택한 서버에 보유 니케가 확인되지 않았습니다. 서버 선택을 확인해 주세요.');
        status.textContent='보유 목록과 장비·스킬 정보의 신뢰성을 검증하는 중…';
        var payload=adapter.convert(raw,area,null);
        payload.profile_url=url;
        payload.external_provider='임시 대체 API';
        var apply=window.__NIKKE_GM_APPLY_SYNC__;
        if(typeof apply!=='function')throw new Error('사이트 계정 동기화 모듈이 없습니다.');
        apply(payload,account);
        try{localStorage.setItem('nikke_bl_profile_url_'+encodeURIComponent(account),url);}catch(_){}
        storePreferredRegion(account,url,area);
        status.className='bl-direct-status '+(payload.ownership_complete_applied?'success':'warning');
        status.textContent='임시 대체 API 동기화 완료 · '+regionLabel(area)
          +' · 보유 '+payload.ownedNames.length+'명 확인'
          +(payload.ownership_complete_applied
            ?' · 미보유 '+payload.auto_unowned_count+'명 자동 표시 (신규 '+payload.new_unowned_count+'명)'
            :' · 일부 캐릭터 식별 불가: 기존 보유 기록 보호, 미보유 자동 판정 보류')
          +' · 미제공 오버로드 옵션은 기존 값 유지';
      }catch(error){
        status.className='bl-direct-status error';
        const message=text(error?.message||error||'대체 API 동기화 실패 · 기존 기록 유지');
        status.textContent=/ret=11002|inner token is invalid|BLA_[^ ]* credentials expired/i.test(message)
          ? '대체 API 서버의 BlaBlaLink 인증도 만료되었습니다 (ret=11002). 서버 주소나 지역을 바꿔도 해결되지 않습니다. 위 [내 BlaBlaLink 로그인으로 동기화] 버튼을 사용해 주세요. 기존 계정 기록은 유지됩니다.'
          : message;
      }finally{
        working=false;button.disabled=false;primary.disabled=false;
      }
    });

    overlay.querySelector('.bl-direct-own-login').addEventListener('click', function(){
      if(working)return;
      // This is a separate explicit choice; do not auto-install or read credentials.
      var legacy=document.getElementById('blsyncModal');
      if(!legacy){
        var status=overlay.querySelector('#blDirectStatus');
        status.className='bl-direct-status error';
        status.textContent='본인 로그인 동기화 안내창을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.';
        return;
      }
      overlay.classList.remove('open');
      legacy.hidden=false;
      var heading=legacy.querySelector('#blsyncTitle');
      if(heading)heading.textContent='내 로그인으로 임시 동기화 (외부 API 인증 불필요)';
      var note=legacy.querySelector('.blsync-head-title div');
      if(note)note.textContent='BlaBlaLink에 직접 로그인한 내 계정의 보유 니케·돌파·장비를 동기화합니다.';
    });

    return overlay;
  }

  function refreshLabels(){
    var labels = accountsLabel();
    var a = overlay.querySelector('#blDirectA1');
    var b = overlay.querySelector('#blDirectA2');
    if(a) a.textContent = labels[0];
    if(b) b.textContent = labels[1];

    overlay.querySelectorAll('.bl-direct-account').forEach(function(btn, i){
      btn.classList.toggle('active', labels[i] === targetAccount);
    });
  }

  window.openBlablalinkSyncGuide = function(){
    var modal = ensureModal();
    var accounts = getAccounts();
    if(!targetAccount) targetAccount = accounts[0] || '계정1';
    refreshLabels();

    var savedKey = 'nikke_bl_profile_url_' + encodeURIComponent(targetAccount);
    try{
      var saved = localStorage.getItem(savedKey) || '';
      var input = modal.querySelector('#blDirectUrl');
      if(input && !input.value.trim()) input.value = saved;
    }catch(_){}

    modal.classList.add('open');
    setTimeout(function(){
      var input = modal.querySelector('#blDirectUrl');
      if(input) input.focus();
    },0);
  };

  window.closeBlablalinkSyncGuide = function(){
    if(overlay) overlay.classList.remove('open');
    var old = document.getElementById('blsyncModal');
    if(old) old.hidden = true;
  };
})();