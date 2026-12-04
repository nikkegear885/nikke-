/* Optional alternate API for production. Sends only public openid after explicit user confirmation. */
(function(){
  'use strict';
  const API='https://nikke-api-edge.leegunwoo0325-5e6.workers.dev';
  // The provider's documented deployment supports an explicit area query.
  // Keep the working roster endpoint unchanged; fallback applies to profile ONLY.
  const PROFILE_FALLBACK_API='https://nikke-api-gunwoos-projects.vercel.app';
  const NAMES=Object.freeze({"1007":"D","1010":"라플라스","1012":"사쿠라","1013":"솔져 E.G.","1014":"솔져 F.A.","1015":"프로덕트 08","1016":"프로덕트 12","1017":"iDoll 플라워","1018":"iDoll 오션","1019":"마나","1020":"자칼","1021":"목단","1022":"바이퍼","1023":"iDoll 썬","1024":"프로덕트 23","1025":"솔져 O.W.","3001":"라피","3002":"네온","3003":"델타","3004":"루마니","3005":"아니스","3006":"미하라","3007":"벨로타","3008":"미카","3009":"N102","3010":"에테르","3011":"네베","3012":"히메노","3013":"람","3014":"미사토","3015":"스즈하라 사쿠라","3016":"릴리","3017":"클레어","3018":"쿠루미","3019":"아이기스","5001":"맥스웰","5002":"슈가","5003":"엑시아","5004":"앨리스","5005":"엠마","5006":"유니","5007":"프리바티","5008":"블랑","5009":"누아르","5010":"프림","5011":"리타","5012":"스노우 화이트","5013":"이사벨","5014":"율리아","5015":"시그널","5016":"폴리","5017":"미란다","5018":"브리드","5019":"솔린","5020":"디젤","5021":"센티","5022":"베스티","5023":"은화","5024":"드레이크","5025":"크로우","5026":"메어리","5027":"페퍼","5028":"밀크","5029":"율하","5030":"애드미","5031":"길로틴","5032":"메이든","5033":"루드밀라","5034":"루피","5035":"얀","5036":"도라","5037":"노벨","5038":"에피넬","5039":"폴크방","5040":"라푼젤","5041":"홍련","5042":"하란","5043":"노아","5044":"모더니아","5045":"로산나","5046":"에이드","5048":"마르차나","5049":"루주","5050":"코코아","5051":"소다","5053":"킬로","5054":"비스킷","5055":"길티","5056":"니힐리스타","5059":"신","5061":"도로시","5063":"앵커","5064":"메어리 : 베이 갓데스","5065":"크라운","5066":"헬름","5068":"네로","5069":"라이","5070":"아리아","5071":"네온 : 블루 오션","5074":"노이즈","5075":"볼륨","5077":"아인","5078":"퀀시","5079":"마스트","5081":"토브","5082":"키리","5085":"앤 : 미라클 페어리","5087":"루피 : 윈터 쇼퍼","5088":"츠바이","5089":"마키마","5090":"파워","5092":"레오나","5094":"2B","5095":"A2","5096":"파스칼","5097":"아니스 : 스파클링 서머","5098":"헬름 : 아쿠아마린","5099":"나가","5100":"티아","5101":"레드 후드","5102":"스노우 화이트 : 이노센트 데이즈","5103":"루드밀라 : 윈터 오너","5104":"미카 : 스노우 버디","5105":"홍련 : 흑영","5106":"프리바티 : 언카인드 메이드","5107":"일레그","5108":"렘","5109":"에밀리아","5110":"D : 킬러 와이프","5111":"베이","5112":"트로니","5113":"소다 : 트윙클링 바니","5114":"앨리스 : 원더랜드 바니","5115":"클레이","5116":"로산나 : 시크 오션","5117":"사쿠라 : 블룸 인 서머","5118":"아스카","5119":"레이","5120":"마리","5121":"퀀시 : 이스케이프 퀸","5122":"팬텀","5123":"라푼젤 : 퓨어 그레이스","5124":"신데렐라","5125":"그레이브","5126":"플로라","5127":"메이든 : 아이스 로즈","5128":"길로틴 : 윈터 슬레이어","5129":"라피 : 레드 후드","5130":"마스트 : 로망틱 메이드","5131":"앵커 : 이노센트 메이드","5132":"레이 (가칭)","5133":"아스카 : WILLE","5134":"트리나","5135":"브래디","5136":"크러스트","5137":"리틀 머메이드","5138":"미하라 : 본딩 체인","5139":"모리","5140":"아르카나","5141":"K","5142":"이브","5143":"레이븐","5144":"소라","5145":"도로시 : 세렌디피티","5146":"일레그 : 붐 앤 쇼크","5147":"엠마 : 택티컬 업","5148":"베스티 : 택티컬 업","5149":"은화 : 택티컬 업","5150":"밀크 : 블루밍 바니","5151":"에이드 : 에이전트 바니","5152":"에이다","5153":"질","5154":"델타 : 닌자 시프","5155":"나유타","5156":"리버렐리오","5157":"차임","5158":"솔린 : 프로스트 티켓","5159":"디젤 : 윈터 스위츠","5160":"브리드 : 사일런트 트랙","5161":"스노우 화이트 : 헤비암즈","5162":"레이블","5163":"벨벳","5164":"치사토","5165":"타키나","5166":"E.H.","5167":"아르카나 : 포츈 메이트","5168":"백학","5169":"아니스 : 스타","5170":"네온 : 비전 아이","5171":"아비스타","5172":"민트","5173":"프리카","5174":"아크레인저 블랙","5175":"신데렐라 : 크리스탈 웨이브","5176":"마르차나 : 마린 스터디","5177":"라플라스 : 얼티밋 히어로","5178":"맥스웰 : 오디너리 미케닉","5179":"퀸(마코토)","5180":"유키코","5181":"드레이크 : 그레이트 빌런","5182":"길티 : 마이티 바니","5183":"신 : 스위프트 바니"});
  const CONSENT_KEY='nikke_external_api_third_party_consent_v1';
  let recent=null;

  function profileId(url){
    const u=new URL(String(url||''));
    if(u.protocol!=='https:'||u.hostname!=='www.blablalink.com'||u.pathname!=='/user')
      throw new Error('공개 BlaBlaLink 프로필 URL을 입력해 주세요.');
    const id=u.searchParams.get('openid');
    if(!id || !/^[a-zA-Z0-9_+/=-]{8,240}$/.test(id))
      throw new Error('프로필 URL의 openid 형식을 확인해 주세요.');
    return id;
  }
  function allowExternalRequest(){
    try{if(localStorage.getItem(CONSENT_KEY)==='accepted')return true;}catch(_){}
    const agreed=window.confirm(
      '외부 NIKKE API를 이용합니다.\\n\\n공개 BlaBlaLink 프로필 ID를 제3자 운영자(leegunwoooo)의 API 서버로 전송합니다. 비밀번호나 로그인 쿠키는 전송하지 않습니다.\\n\\n이 브라우저에서 한 번만 확인하고 계속 사용할까요?'
    );
    if(agreed){
      try{localStorage.setItem(CONSENT_KEY,'accepted');}catch(_){}
    }
    return agreed;
  }
  async function getJson(path,base=API,timeout=150000){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),timeout);
    try{
      const response=await fetch(base+path,{
        method:'GET',headers:{Accept:'application/json'},
        credentials:'omit',cache:'no-store',signal:ctrl.signal,referrerPolicy:'no-referrer'
      });
      const json=await response.json().catch(()=>null);
      if(!response.ok){
        const reason=String(json?.error||json?.message||'API 응답 오류').slice(0,170);
        const code=json?.code!==undefined?' ('+json.code+')':'';
        throw new Error('외부 NIKKE API 조회 실패 (HTTP '+response.status+'): '+reason+code);
      }
      if(!json || typeof json!=='object')throw new Error('외부 NIKKE API의 응답 형식을 읽을 수 없습니다.');
      return json;
    }catch(error){
      if(error?.name==='AbortError')throw new Error('외부 API 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.');
      throw error;
    }finally{clearTimeout(timer);}
  }
  async function getRoster(profileUrl){
    const id=profileId(profileUrl);
    if(recent&&recent.id===id&&Date.now()-recent.at<45000)return recent.raw;
    // No area parameter: the provider scans all five NIKKE servers.
    const raw=await getJson('/api/user/roster?blablaid='+encodeURIComponent(id));
    if(!Array.isArray(raw.areas))throw new Error('외부 API가 서버별 로스터를 반환하지 않았습니다.');
    recent={id,raw,at:Date.now()};
    return raw;
  }
  function candidates(raw){
    if(!Array.isArray(raw?.areas))return [];
    return raw.areas.filter(a=>a && [81,82,83,84,85].includes(Number(a.area)) &&
      Array.isArray(a.characters)&&a.characters.length>0)
      .map(a=>({area_id:Number(a.area),character_count:a.characters.length}));
  }
  async function getProfile(profileUrl,selectedArea){
    const id=profileId(profileUrl);
    const area=Number(selectedArea);
    // The roster scans all regions, whereas /api/user otherwise resolves a default
    // region. Always fetch nickname/campaign/outpost from the same selected region.
    if(![81,82,83,84,85].includes(area))
      throw new Error('프로필을 조회할 서버가 지정되지 않았습니다.');
    const param=encodeURIComponent(id),query='?blablaid='+param+'&area='+area;
    // Some deployed API instances still resolve the profile's default region
    // even when ?area=81 is sent. Never accept mismatching data as JP progress.
    // Try the documented deployment and an alternate route before reporting an error.
    const attempts=[
      {base:API,path:'/api/user'+query,label:'기본 API'},
      {base:PROFILE_FALLBACK_API,path:'/api/user'+query,label:'대체 API'},
      {base:API,path:'/api/user/'+param+'?area='+area,label:'기본 API 대체 경로'}
    ];
    let info=null, matchingWithoutStage=null;
    const mismatch=[],failures=[],otherRegions=new Map();
    for(const attempt of attempts){
      try{
        const candidate=await getJson(attempt.path,attempt.base,30000);
        const returned=Number(candidate?.areaId);
        if(returned!==area){
          mismatch.push(attempt.label+'의 반환 서버 '+(Number.isFinite(returned)&&returned>0?returned:'확인 불가'));
          // Keep only explicitly identified profile metadata for its OWN region.
          // Never attach a default-region campaign to the selected area.
          if([81,82,83,84,85].includes(returned) && candidate?.profile?.campaign)
            otherRegions.set(returned,candidate);
          continue;
        }
        if(!candidate?.profile||typeof candidate.profile!=='object'){
          failures.push(attempt.label+' 프로필 정보 없음');
          continue;
        }
        // Prefer an explicitly region-matched response containing campaign
        // stage data, but keep a valid region-matched partial result if needed.
        const hasCampaign=!!(
          candidate.profile.campaign?.normal?.stage||
          candidate.profile.campaign?.normal?.stageId
        );
        if(hasCampaign){info=candidate;break;}
        matchingWithoutStage??=candidate;
      }catch(error){
        failures.push(attempt.label+': '+String(error?.message||error).slice(0,130));
      }
    }
    info??=matchingWithoutStage;
    const differentRegion= !info;
    const region=({81:'일본(JP)',82:'북미(NA)',83:'한국(KR)',84:'글로벌',85:'동남아'})[area]||String(area);
    const details=[...new Set(mismatch),...failures].join(' / ').slice(0,230);
    const diagnostic=differentRegion
      ? ('선택한 '+region+' 서버의 캠페인 조회 불가. 외부 API 응답: '+details)
      : null;
    // A missing matching profile is NOT a fatal gear-sync error. The roster
    // remains correctly scoped to selectedArea and provides per-region levels.
    const p=info?.profile||{};
    // Some API builds return stageId only if their stage table does not resolve it.
    // Recover a named stage from /api/stages/:id when available, without guessing.
    async function namedStage(record){
      if(record?.stage)return String(record.stage);
      const id=Number(record?.stageId);
      if(!Number.isInteger(id)||id<=0)return null;
      try{
        const lookup=await getJson('/api/stages/'+encodeURIComponent(id));
        return typeof lookup?.name==='string'&&lookup.name.trim()?lookup.name.trim():null;
      }catch(_){return null;}
    }
    const [normalStage,hardStage]=await Promise.all([
      namedStage(p.campaign?.normal),
      namedStage(p.campaign?.hard)
    ]);
    const crossRegionProfiles=[];
    for(const [otherArea,other] of otherRegions){
      const pp=other.profile||{};
      const [otherNormal,otherHard]=await Promise.all([
        namedStage(pp.campaign?.normal),namedStage(pp.campaign?.hard)
      ]);
      crossRegionProfiles.push({
        areaId:otherArea,
        profileId:String(other.intlOpenId||'')||null,
        normal:otherNormal,hard:otherHard,
        outpostLevel:other.outpost?.outpostBattleLevel??null,
        synchroLevel:other.outpost?.synchroLevel??null
      });
    }
    return {
      username:String(p.nickname||''),
      avatar:String(p.icon?.image||''),
      crossRegionProfiles,
      // Campaign chapter is a one-based catalog index; use the displayed stage string instead.
      progress:{
        areaId:area,
        profileId:String(info?.intlOpenId||crossRegionProfiles[0]?.profileId||'')||null,
        normal:normalStage,
        hard:hardStage,
        normalStageId:p.campaign?.normal?.stageId??null,
        hardStageId:p.campaign?.hard?.stageId??null,
        outpostLevel:info?.outpost?.outpostBattleLevel??null,
        synchroLevel:info?.outpost?.synchroLevel??null,
        // API can successfully return roster data without an accessible campaign profile.
        campaignAvailable:!!normalStage,
        progressError:normalStage?null:(diagnostic||(
          p.campaign?.normal?.stageId
            ? 'API가 노말 스테이지 ID '+String(p.campaign.normal.stageId)+'의 이름을 제공하지 못했습니다.'
            : '외부 API 프로필 응답에 노말 캠페인 진행도가 없습니다. 프로필 공개 설정을 확인해 주세요.'
        ))
      }
    };
  }
  function number(v,min,max){
    if(v===null||v===undefined||v==='')return null;
    const n=Number(v);
    return Number.isFinite(n)&&n>=min&&n<=max?n:null;
  }
  const SKILL_FIELDS={
    skill1:['skill1_lv','skill_1_lv','skill1_level','skill_1_level','skill_lv1','skill1','skill1Level'],
    skill2:['skill2_lv','skill_2_lv','skill2_level','skill_2_level','skill_lv2','skill2','skill2Level'],
    burstSkill:['ulti_skill_lv','ultimate_skill_lv','ult_skill_lv','skill3_lv','skill_3_lv',
      'burst_lv','burst_skill_lv','burst_skill_level','skill_burst_lv','burstSkill','burstSkillLv']
  };
  function skill(detail,field,index){
    if(!detail)return null;
    for(const k of SKILL_FIELDS[field]){
      const value=number(detail[k],1,10);
      if(value!==null)return Math.floor(value);
    }
    for(const container of ['skill_levels','skillLevels','skills']){
      const values=detail[container];
      if(Array.isArray(values)){
        const n=number(values[index]?.lv??values[index]?.level??values[index],1,10);
        if(n!==null)return Math.floor(n);
      }
    }
    return null;
  }
  const PARTS=[['head','머리'],['torso','몸통'],['arm','장갑'],['leg','다리']];
  function partData(detail,slot){
    if(!detail)return {corporation_type:null,tier:null,level:null};
    const key=slot+'_equip_';
    const tid=number(detail[key+'tid'],0,999999999);
    const tier=number(detail[key+'tier']??detail[key+'lv_tier'],0,20);
    const level=number(detail[key+'lv'],0,20);
    // 0/unrecognized tier cannot be interpreted as equipped T9/T10.
    const equipped=tid!==null&&tid>0;
    return {
      corporation_type:equipped?(detail[key+'corporation_type']??null):null,
      tier:equipped&&tier!==null&&tier>=7?tier:(tid===0?0:null),
      level:equipped?level:(tid===0?0:null),
      knownEmpty:tid===0
    };
  }
  function convert(raw,selectedArea,profileInfo){
    const available=candidates(raw);
    if(!available.length)throw new Error('보유 니케가 확인된 서버가 없습니다. 프로필 공개 설정을 확인해 주세요.');
    const area=selectedArea==null && available.length===1?available[0].area_id:Number(selectedArea);
    if(!available.some(c=>c.area_id===area))
      throw new Error('동기화할 서버를 확인하지 못했습니다. 실제 보유 서버를 선택해 주세요.');
    const selected=raw.areas.find(x=>Number(x?.area)===area);
    const characters=selected.characters;
    if(!Array.isArray(characters)||characters.length===0)
      throw new Error('선택 서버의 보유 목록이 비었습니다. 기존 데이터는 유지됩니다.');
    const codes=characters.map(c=>String(c?.name_code??'').trim());
    if(codes.some(c=>!/^\d+$/.test(c))||new Set(codes).size!==codes.length)
      throw new Error('외부 API의 캐릭터 코드가 누락되거나 중복되었습니다. 기존 데이터 유지.');
    const normName=name=>String(name??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    const known=new Set((window.__NIKKE_RAW||[]).map(row=>normName(row?.['이름'])));
    if(known.size<100)throw new Error('사이트 니케 목록을 확인하지 못했습니다. 새로고침 후 재시도해 주세요.');
    const details=Array.isArray(selected.details)?selected.details:[];
    if(details.length===0 || details.length<characters.length*0.8)
      throw new Error('장비·스킬 상세 조회가 불완전해 동기화를 중단했습니다. 기존 계정 데이터는 유지됩니다.');
    const detailsByCode=new Map(details.filter(x=>x?.name_code!==undefined).map(x=>[String(x.name_code),x]));
    const updates=[],ownedNames=[],ownedCodes=[],unresolved=[];
    let detailCount=0,skillCount=0,gearCount=0;
    for(const char of characters){
      const code=String(char?.name_code??'');
      const name=NAMES[code];
      if(!name||!known.has(normName(name))){
        unresolved.push({name_code:code});
        continue;
      }
      const detail=detailsByCode.get(code)||null;
      ownedNames.push(name);
      ownedCodes.push(code);
      if(detail)detailCount++;
      const parts={};
      for(const [slot,label] of PARTS)parts[label]=partData(detail,slot);
      const s1=skill(detail,'skill1',0),s2=skill(detail,'skill2',1),sb=skill(detail,'burstSkill',2);
      if(s1!==null||s2!==null||sb!==null)skillCount++;
      if(Object.values(parts).some(p=>p.tier!==null||p.corporation_type!==null))gearCount++;
      updates.push({
        name,name_code:code,
        grade:number(char.grade??detail?.grade,0,20),
        core:number(char.core??detail?.core,0,20),
        skill1:s1,skill2:s2,burstSkill:sb,parts
      });
    }
    if(!updates.length || unresolved.length>Math.max(3,Math.ceil(characters.length*0.07)))
      throw new Error('캐릭터 이름 매핑이 불완전해 동기화를 중단했습니다. 데이터가 삭제되지 않도록 기존 계정은 유지됩니다.');
    if(gearCount===0 || skillCount===0)
      throw new Error('외부 API에서 장비 또는 스킬 값을 확인하지 못해 동기화를 중단했습니다. 기존 계정 데이터는 유지됩니다.');
    if(detailCount<updates.length*0.8)
      throw new Error('이름이 확인된 니케의 상세 응답이 부족하여 동기화를 중단했습니다.');
    return {
      ok:true,
      sync_type:'alternate_external_roster',
      partial_identification:unresolved.length>0,
      owned_roster_complete:unresolved.length===0,
      external_character_count:characters.length,
      unresolved_character_count:unresolved.length,
      unresolved_character_codes:unresolved.map(x=>String(x.name_code||'')).slice(0,30),
      syncProvider:'external-nikke-api',
      worker_version:'external-nikke-api',
      nickname:String(profileInfo?.username||''),
      profile:{username:String(profileInfo?.username||''),avatar:String(profileInfo?.avatar||'')},
      areaId:area,area_id:area,
      character_count:characters.length,detail_count:details.length,detailCount:details.length,
      ownedNames,ownedCodes,updates,unresolved,
      // Never import another server's campaign/outpost metadata into the selected account.
      regionRoster:(raw.areas||[])
        .filter(x=>[81,82,83,84,85].includes(Number(x?.area))&&Array.isArray(x.characters)&&x.characters.length>0)
        .map(x=>({
          areaId:Number(x.area),characterCount:x.characters.length,
          profileId:String(raw.intlOpenId||'')||null,
          outpostLevel:x.outpost?.outpost_battle_level??null,
          synchroLevel:x.outpost?.synchro_level??null
        })),
      crossRegionProfiles:profileInfo?.crossRegionProfiles||[],
      accountProgress:(()=>{
        // This same-region roster always contains whatever nonprivate outpost levels
        // the API returned, even if /api/user's optional profile endpoint failed.
        const outpost=selected.outpost&&typeof selected.outpost==='object'?selected.outpost:{};
        const fromProfile=profileInfo?.progress &&
          profileInfo.progress.areaId===area ? profileInfo.progress : null;
        const valid=(v)=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
        const outpostLevel=valid(fromProfile?.outpostLevel)??valid(outpost.outpost_battle_level);
        const synchroLevel=valid(fromProfile?.synchroLevel)??valid(outpost.synchro_level);
        return {
          areaId:area,
          // Public profile identity prevents carrying old stages into a newly
          // linked account that happens to use the same server slot.
          profileId:String(raw?.intlOpenId||'')||null,
          normal:fromProfile?.normal||null,
          hard:fromProfile?.hard||null,
          normalStageId:fromProfile?.normalStageId??null,
          hardStageId:fromProfile?.hardStageId??null,
          outpostLevel,synchroLevel,
          campaignAvailable:!!fromProfile?.normal,
          progressError:fromProfile?.progressError||profileInfo?.progressError||
            (!fromProfile?.normal?'캠페인 프로필 정보를 불러오지 못했습니다.':null)
        };
      })()
    };
  }
  window.__NIKKE_GM_EXTERNAL_SYNC__=Object.freeze({
    allowExternalRequest,getRoster,candidates,getProfile,convert
  });
})();