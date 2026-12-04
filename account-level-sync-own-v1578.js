/* Test site: read account-scoped levels saved by the own public API sync. No external API requests. */
(function(){
  'use strict';
  const PREFIX='nikke_gm_calculator_levels_v1_';
  const ACTIVE_KEY='nikke_active_account_v1';
  const REGIONS=new Set([81,82,83,84,85]);
  const key=name=>PREFIX+encodeURIComponent(name);
  const currentAccount=()=>{
    try{return localStorage.getItem(ACTIVE_KEY)||'계정1';}catch(_){return '계정1';}
  };
  function num(value,max){
    if(value===null||value===undefined||value==='')return null;
    const n=Number(value);
    return Number.isInteger(n)&&n>=1&&n<=max?n:null;
  }
  function profileId(url){
    const u=new URL(String(url||''));
    if(u.protocol!=='https:'||u.hostname!=='www.blablalink.com'||u.pathname!=='/user')
      throw new Error('BlaBlaLink 프로필 URL이 올바르지 않습니다.');
    const id=u.searchParams.get('openid');
    if(!id||!/^[a-zA-Z0-9_+/=-]{8,240}$/.test(id))throw new Error('프로필 ID를 읽을 수 없습니다.');
    return id;
  }
  function read(name){
    try{
      const record=JSON.parse(localStorage.getItem(key(name))||'null');
      if(!record||record.account!==name||!REGIONS.has(Number(record.areaId)))return null;
      const storedUrl=localStorage.getItem('nikke_bl_profile_url_'+encodeURIComponent(name));
      if(!storedUrl||record.profileId!==profileId(storedUrl))return null;
      // Do not reapply stale data after the slot has been linked to another region.
      const meta=JSON.parse(localStorage.getItem('nikkeBlSyncMeta_'+encodeURIComponent(name))||'null');
      if(REGIONS.has(Number(meta?.areaId))&&Number(meta.areaId)!==Number(record.areaId))return null;
      return {...record,synchroLevel:num(record.synchroLevel,1200),outpostLevel:num(record.outpostLevel,800)};
    }catch(_){return null;}
  }
  function send(name){
    const frame=document.getElementById('syncroIframe');
    if(!frame?.contentWindow)return;
    frame.contentWindow.postMessage({
      type:'nikke-gm-calculator-levels',
      account:name,
      baseline:read(name)
    },location.origin);
  }
  window.__NIKKE_TEST_LEVELS_REFRESH__=name=>{if(name===currentAccount())send(name);};
  function replyMySynchro(name,message){
    if(currentAccount()!==name)return;
    const frame=document.getElementById('syncroIframe');
    if(!frame?.contentWindow)return;
    const b=read(name);
    frame.contentWindow.postMessage({
      type:'nikke-gm-my-synchro',
      account:name,
      synchroLevel:num(b?.synchroLevel,1200),
      outpostLevel:num(b?.outpostLevel,800),
      areaId:b?.areaId??null,
      profileId:b?.profileId??null,
      message:message||null
    },location.origin);
  }
  window.addEventListener('message',event=>{
    const frame=document.getElementById('syncroIframe');
    if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow)return;
    if(event.data?.type==='nikke-syncro-ready'){send(currentAccount());return;}
    if(event.data?.type!=='nikke-gm-request-my-synchro')return;
    const name=currentAccount();
    const cached=read(name);
    if(num(cached?.synchroLevel,1200)!==null||num(cached?.outpostLevel,800)!==null){
      replyMySynchro(name);
      return;
    }
    replyMySynchro(name,'저장된 계정 레벨이 없습니다. 계산기에서 직접 입력해 주세요.');
  });
  // Account switching must use account-scoped records, not the last imported account.
  const previousSwitch=window.switchAccount;
  if(typeof previousSwitch==='function'){
    window.switchAccount=function(){
      const before=currentAccount();
      const result=previousSwitch.apply(this,arguments);
      if(before!==currentAccount())send(currentAccount());
      return result;
    };
  }
  // The iframe may be lazily initialized after the sync is complete.
  const frame=document.getElementById('syncroIframe');
  if(frame)frame.addEventListener('load',()=>send(currentAccount()));
})();
