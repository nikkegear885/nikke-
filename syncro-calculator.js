/* NIKKE Gear Manager production site: Synchro level calculator */
(function syncroCalculatorApp(){
  "use strict";
  const SOURCE=window.NIKKE_SYNCRO_SOURCE;
  const root=document.getElementById("syn-app");
  if(!SOURCE||!root){document.body.insertAdjacentHTML("afterbegin","<p>계산기 데이터를 불러오지 못했습니다. 새로고침해 주세요.</p>");return;}
  const names=["코어더스트","배틀데이터","크레딧"];
  const currencyNames=["코더","배데","크레딧"];
  const storageKey="nikke-syncro-calc-prod-v1";
  const accountLevelScopeKey="nikke-syncro-calc-prod-level-scope-v1";
  // Exact stage list copied from the site's existing OUTPOST_CHAPTER_STAGES table.
  // This includes A/B branches. One completed entry = one cleared stage.
  const campaignStages=SOURCE.campaignStages;
  const campaignStageCounts=campaignStages.map(chapter=>chapter.length);
  const chapterPosition=(chapter)=>campaignStageCounts.slice(0,chapter).reduce((sum,count)=>sum+count,0);
  const stageDerivedLevel=(normal,hard)=>Math.min(800,1+Math.floor(Math.max(0,normal+hard-18)/5));
  // Stage catalog includes chapters 49-50, but do not invent new synchro milestone thresholds.
  const campaignMilestones=[{"mode":"normal","chapter":32,"level":221},{"mode":"normal","chapter":34,"level":231},{"mode":"normal","chapter":36,"level":241},{"mode":"normal","chapter":38,"level":251},{"mode":"normal","chapter":40,"level":281},{"mode":"normal","chapter":42,"level":301},{"mode":"normal","chapter":44,"level":321},{"mode":"normal","chapter":46,"level":331},{"mode":"normal","chapter":48,"level":341},{"mode":"hard","chapter":16,"level":241},{"mode":"hard","chapter":18,"level":261},{"mode":"hard","chapter":20,"level":281},{"mode":"hard","chapter":22,"level":301},{"mode":"hard","chapter":24,"level":321},{"mode":"hard","chapter":26,"level":341},{"mode":"hard","chapter":28,"level":350},{"mode":"hard","chapter":30,"level":361},{"mode":"hard","chapter":31,"level":381},{"mode":"hard","chapter":32,"level":461},{"mode":"hard","chapter":34,"level":481},{"mode":"hard","chapter":36,"level":501},{"mode":"hard","chapter":38,"level":521},{"mode":"hard","chapter":40,"level":581},{"mode":"hard","chapter":42,"level":601},{"mode":"hard","chapter":44,"level":621},{"mode":"hard","chapter":46,"level":641},{"mode":"hard","chapter":48,"level":681}];
  // Keep only verified automatic synchro-clear milestones; 49-50 remain unverified.
  const activeMilestones=()=>campaignMilestones;
  const MAX_SIM_DAYS=6000;
  const boxDurations=[1,2,4,8,12,24];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const fmt=(n,d=0)=>Number.isFinite(+n)?new Intl.NumberFormat("ko-KR",{maximumFractionDigits:d}).format(+n):"-";
  const safe=n=>Number.isFinite(+n)?+n:0;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateByDay=(date,day)=>{const a=String(date).split("-").map(Number);const d=new Date(Date.UTC(a[0]||2026,(a[1]||10)-1,a[2]||28));d.setUTCDate(d.getUTCDate()+day-1);return d;};
  const dateTxt=d=>d.toISOString().slice(0,10);
  // The old "ownedHours" field represented one total of hours per resource.
  // Preserve that total and migrate it into the 1-hour denomination at first load.
  const seoulTodayISO=()=>{
    const dateParts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const value=type=>dateParts.find(part=>part.type===type)?.value||"";
    return `${value("year")}-${value("month")}-${value("day")}`;
  };
  const defaults=()=>{
    const initial=Object.assign(clone(SOURCE.defaults),{daily:clone(SOURCE.daily),packages:clone(SOURCE.packages),progressNormal:true,progressHard:true,normalStartChapter:0,normalStartStage:0,hardStartChapter:0,hardStartStage:0,});
    // Use the current local Korean date for a fresh/reset calculator; preserve any saved date.
    initial.date=seoulTodayISO();
    initial.daily.forEach(row=>{row.on=true;});
    initial.ownedBoxes=initial.ownedHours.map(h=>boxDurations.map((duration,i)=>i===0?Math.max(0,safe(h)):0));
    return initial;
  };
  const ownedBoxHours=boxes=>boxDurations.reduce((total,h,i)=>total+Math.max(0,safe(boxes[i]))*h,0);
  // Yellow background cells in the original spreadsheet:
  // Input B5:B9, B13:D14, B16, A31:A42; Results A28:A36, F30, F31, F36.
  const allowedPackageChoices=new Set([2,3,8]);
  // Only display is reordered. SOURCE.packages remains index-stable for calculations.
  const packageDisplayOrder=[8,1,2,0,4,5,6,7,3];
  const packageDisplayNames=[
    "월간 더블업 더블 업 패키지",
    "이벤트 패키지",
    "월간 커스텀 패키지 1",
    "월간 커스텀 패키지 2",
    "주간 코어 더스트 세트",
    "일일 코어 더스트 팩",
    "일일 배틀 데이터 팩",
    "일일 퍼펙트 부스트 팩",
    "월정액 2"
  ];
  const editableKeys=new Set(["current","goal","outpost","sweep","date","subtractOwned","progressNormal","progressHard","normalStartChapter","normalStartStage","hardStartChapter","hardStartStage"]);
  // Indexed by 1-based daily sweep count (first clear is free).
  // 1회=0, 2회=50, 3회=70, ... 11회=450 jewels per individual clear.
  const sweepJewelPrice=[0,0,50,70,100,150,200,250,300,350,400,450];
  const jewelsPerDay=()=>state.daily.some(row=>row.name==="단기섬멸"&&row.on)
    ? sweepJewelPrice.slice(1,Math.min(11,Math.max(1,Math.trunc(safe(state.sweep))))+1).reduce((sum,price)=>sum+price,0):0;
  let state=defaults();
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(saved&&typeof saved==="object"){
      // Rebuild fixed rules from the original data even when an older site version
      // saved changes to non-yellow cells (prices, hours, schedules, ratios).
      for(const key of ["current","goal","outpost","sweep"]){
        if(Number.isFinite(Number(saved[key])))state[key]=Number(saved[key]);
      }
      if(typeof saved.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(saved.date))state.date=saved.date;
      if(typeof saved.subtractOwned==="boolean")state.subtractOwned=saved.subtractOwned;
      if(typeof saved.progressNormal==="boolean")state.progressNormal=saved.progressNormal;
      if(typeof saved.progressHard==="boolean")state.progressHard=saved.progressHard;
      for(const key of ["normalStartChapter","normalStartStage","hardStartChapter","hardStartStage"]){
        if(Number.isInteger(saved[key])&&saved[key]>=0){
          const max=50;
          state[key]=Math.min(max,saved[key]);
        }
      }
      for(const key of ["ownedHours","ownedUnits"]){
        if(Array.isArray(saved[key])&&saved[key].length===3)
          state[key]=saved[key].map(value=>Math.max(0,safe(value)));
      }
      if(Array.isArray(saved.ownedBoxes)&&saved.ownedBoxes.length===3&&
         saved.ownedBoxes.every(row=>Array.isArray(row)&&row.length===boxDurations.length)){
        // The six-slot format is [1h,2h,4h,8h,12h,24h].
        state.ownedBoxes=saved.ownedBoxes.map(row=>row.map(value=>Math.max(0,safe(value))));
      }else if(Array.isArray(saved.ownedBoxes)&&saved.ownedBoxes.length===3&&
               saved.ownedBoxes.every(row=>Array.isArray(row)&&row.length===5)){
        // Preserve the v1.524 five-slot data [1h,2h,8h,12h,24h].
        // Insert a new empty 4h slot without shifting existing denominations.
        state.ownedBoxes=saved.ownedBoxes.map(row=>[
          Math.max(0,safe(row[0])),
          Math.max(0,safe(row[1])),
          0,
          Math.max(0,safe(row[2])),
          Math.max(0,safe(row[3])),
          Math.max(0,safe(row[4]))
        ]);
      }else{
        // Legacy users previously entered their combined box-hours in one input.
        state.ownedBoxes=state.ownedHours.map(hours=>boxDurations.map((duration,i)=>i===0?Math.max(0,safe(hours)):0));
      }
      if(Array.isArray(saved.packages)&&saved.packages.length===state.packages.length)
        state.packages.forEach((row,i)=>{
          if(typeof saved.packages[i]?.on==="boolean")row.on=saved.packages[i].on;
          if(allowedPackageChoices.has(i)&&[0,1,2].includes(Number(saved.packages[i]?.choice)))
            row.choice=Number(saved.packages[i].choice);
        });
    }
  }catch(e){}
  // Both campaigns are automatically enabled. Any older saved positions are ignored.
  state.daily.forEach(row=>{row.on=true;});
  state.progressNormal=true;
  state.progressHard=true;
  state.normalStartChapter=0;
  state.normalStartStage=0;
  state.hardStartChapter=0;
  state.hardStartStage=0;
  state.ownedHours=state.ownedBoxes.map(ownedBoxHours);
  // Replace legacy editable non-yellow data with fixed source values.
  try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(e){}
  const field=(caption,key,min,max,step="1")=>`<label class="syn-field">${caption}<input data-key="${key}" type="number" min="${min}" max="${max}" step="${step}" value="${safe(state[key])}"></label>`;
  function pkgGrantH(p){
    if(safe(p.choice)>=0 && p.choice!==-1 && Number.isInteger(+p.choice)){
      const index=+p.choice, arr=[0,0,0];if(index<3)arr[index]=safe(p.baseH)*safe(state.ratios[index]);return arr;
    }
    return Array.isArray(p.h)?p.h.map(safe):[0,0,0];
  }

  function enforcePackageEditPolicy(){
    const table=root.querySelector(".syn-package-list");
    if(!table||typeof table.querySelectorAll!=="function")return;
    const controls=table.querySelectorAll("input, select, textarea, button");
    for(const control of controls){
      const idx=Number(control.dataset.package);
      const yellow=control.dataset.yellowCell==="true";
      const validIndex=Number.isInteger(idx)&&idx>=0&&idx<9;
      const isCheckbox=control.tagName==="INPUT"&&control.type==="checkbox"&&control.dataset.field==="on";
      const isChoice=control.tagName==="SELECT"&&control.dataset.field==="choice"&&allowedPackageChoices.has(idx);
      if(!(yellow&&validIndex&&(isCheckbox||isChoice))){
        control.disabled=true;
        control.setAttribute("aria-disabled","true");
      }
    }
  }
  function render(){
    root.innerHTML=`
    <div class="syn-wrap">
      <h1 class="syn-sr-only">싱크로 레벨업 계산기</h1>
      <div class="syn-utility">
        <div class="syn-actions"><button class="syn-btn" id="syn-reset" type="button">입력값 초기화</button><a class="syn-btn syn-source-link" href="https://gall.dcinside.com/mgallery/board/view/?id=gov&amp;no=6384055&amp;fcno=31685265&amp;fpno=31617879" target="_blank" rel="noopener noreferrer">참고한 자료</a></div>
      </div>
      <div id="syn-output">
        <div class="syn-top-grid">
          <section class="syn-box syn-input-panel">
            <div class="syn-box-head syn-input-head"><span>1. 정보입력</span><button class="syn-apply-my-synchro" id="syn-apply-my-synchro" type="button" title="현재 선택한 계정의 싱크로·전초기지 레벨을 적용합니다">내 계정 상태 적용</button></div>
            <div class="syn-box-body">
              <div class="syn-form">
                ${field("현재 싱크로 레벨","current",1,1200)}
                ${field("목표 싱크로 레벨","goal",2,1200)}
                ${field("전초기지 레벨","outpost",1,800)}
                ${field("단기섬멸 횟수 / 일","sweep",1,11)}
                <label class="syn-field">시작 날짜<input type="date" data-key="date" value="${escape(state.date)}"></label>
              </div>
              <p id="syn-level-sync-status" class="syn-hint" role="status"></p>
              <p id="syn-cost-estimate" class="syn-hint" hidden>1001~1200레벨 구간의 배틀데이터·크레딧 비용은 공개된 1,000개 단위 자료를 적용한 추정값입니다.</p>
              <p id="syn-outpost-discrepancy" class="syn-outpost-discrepancy" role="alert" hidden></p>
            </div>
          </section>
          <section class="syn-highlight syn-result-panel" aria-label="목표 달성 예상">
            <div class="sub">목표 싱크로 달성 일자</div>
            <div class="big" id="syn-overall-date">-</div>
            <div class="foot" id="syn-overall-days">-</div>
          </section>
          <section class="syn-highlight syn-result-panel" aria-label="목표 달성까지 과금액">
            <div class="sub">목표 달성까지 패키지 과금액</div>
            <div class="big" id="syn-overall-cost">-</div>
            <div class="syn-jewel-usage" id="syn-overall-jewels">쥬얼 소모량 계산 중...</div>
            <div class="foot" id="syn-overall-sub">선택한 패키지만 계산</div>
          </section>
        </div>
      </div>
       <section class="syn-box syn-progress-overview" id="syn-progress-overview" hidden style="display:none!important" aria-label="전초기지 상승 시뮬레이션 결과">
         <div class="syn-box-head">전초기지 상승 시뮬레이션</div>
         <div class="syn-box-body">
           <div class="syn-progress-stats" id="syn-progress-stats"></div>
            <p class="syn-progress-next" id="syn-progress-next"></p>
           <p class="syn-progress-disclaimer">노말·하드 보스 클리어 기준 싱크로 레벨을 달성한 순간에만 해당 구간의 전초기지 상승분을 일괄 반영합니다. 기준 레벨 사이에는 전초기지 생산량이 유지됩니다. 노말·하드 진행 위치는 시작 싱크로 레벨을 기준으로 자동 추정합니다. 중간 스테이지별 클리어 날짜는 계산하지 않습니다.</p>
           <details class="syn-progress-details"><summary>챕터별 전초기지 상승 내역</summary><div class="syn-table-wrap"><table class="syn-table"><thead><tr><th>모드</th><th>보스 챕터</th><th>기준 싱크로</th><th>반영 스테이지</th><th>전초기지 상승</th><th>도달 날짜</th><th>전초기지</th></tr></thead><tbody id="syn-progress-events"></tbody></table></div></details>
         </div>
       </section>
      <div class="syn-detail-grid">
        <section class="syn-box syn-owned-panel" aria-label="보유 재화 입력">
          <div class="syn-box-head">2. 보유 재화 입력</div>
          <div class="syn-box-body">
            <label class="syn-check"><input type="checkbox" data-key="subtractOwned" ${state.subtractOwned?"checked":""}>보유 재화를 필요량에서 차감</label>
            <div class="syn-wealth">
              ${names.map((name,j)=>`<div class="syn-wealth-card">
                <div class="syn-wealth-title">${name}</div>
                <label class="syn-field syn-wealth-raw">보유 재화(낱개)
                  <input type="number" min="0" step="any" data-owned="ownedUnits" data-index="${j}" value="${safe(state.ownedUnits[j])}">
                </label>
                <div class="syn-wealth-subhead"><span>보유 상자 (개수)</span><span>스크롤 ↓</span></div>
                <div class="syn-wealth-boxes" role="group" aria-label="${escape(name)} 시간별 보유 상자">
                  ${boxDurations.map((hours,i)=>`<label class="syn-wealth-box-row">
                    <span>${hours}시간</span>
                    <input type="number" min="0" step="1" inputmode="numeric" data-owned-box="${j}" data-duration="${hours}"
                      aria-label="${escape(name)} ${hours}시간 상자 개수" value="${safe(state.ownedBoxes[j][i])}">
                  </label>`).join("")}
                </div>
                <div class="syn-hint" id="syn-owned-${j}">-</div>
              </div>`).join("")}
            </div>
          </div>
        </section>
        <section class="syn-box syn-package-panel" aria-label="과금 패키지 선택">
          <div class="syn-box-head syn-header-controls">
            <span>3. 과금 패키지</span>
            <span class="syn-check-actions" role="group" aria-label="과금 패키지 일괄 선택">
              <button type="button" data-bulk-target="packages" data-bulk-set="all">전부 체크</button>
              <button type="button" data-bulk-target="packages" data-bulk-set="none">전부 체크 해제</button>
            </span>
          </div>
          <div class="syn-box-body">
            <div class="syn-package-list">
              ${packageDisplayOrder.map(i=>{
                const p=state.packages[i],displayName=packageDisplayNames[i];
                return `<div class="syn-package-item ${allowedPackageChoices.has(i)?"syn-has-choice":"syn-no-choice"}">
                  <div class="syn-package-row-main">
                    <label class="syn-package-toggle">
                      <input type="checkbox" aria-label="${escape(displayName)} 사용" data-yellow-cell="true" data-package="${i}" data-field="on" ${p.on?"checked":""}>
                      <span>${escape(displayName)}</span>
                    </label>
                    <div class="syn-package-efficiency" data-package-efficiency="${i}"></div>
                  </div>
                  ${allowedPackageChoices.has(i)
                    ? `<div class="syn-package-choice-wrap"><select class="syn-cell-input syn-select syn-package-select" aria-label="${escape(displayName)} 선택 재화" data-yellow-cell="true" data-package="${i}" data-field="choice">
                      ${["코더","배데","크레딧"].map((name,j)=>`<option value="${j}" ${+p.choice===j?"selected":""}>${name}</option>`).join("")}
                    </select><span class="syn-package-choice-warning" data-package-choice-warning="${i}" role="note" tabindex="0" aria-label="4. 재화별 목표 달성일자를 확인해주세요" hidden>!<span class="syn-package-warning-note" role="tooltip">4. 재화별 목표 달성일자를 확인해주세요</span></span></div>`
                    : ""}
                </div>`;
              }).join("")}
            </div>
          </div>
        </section>
      </div>
      <details class="syn-box syn-resource-date-details">
        <summary>4. 재화별 목표 달성일자</summary>
        <div class="syn-box-body">
          <div class="syn-resource-cards" id="syn-resource-cards"></div>
          <p class="syn-progress-explain">진행률 막대 = 보유 재화 ÷ 전체 필요 재화 (100% 상한). 보유 재화 차감 설정과 별개로 현재 보유량을 표시합니다.</p>
        </div>
      </details>
      <details class="syn-box"><summary>5. 구간별 필요 재화 세부표</summary><div class="syn-box-body syn-result-detail"><div class="syn-table-wrap"><table class="syn-table"><thead><tr><th>레벨 구간</th><th>적용 횟수</th><th>필요 코더</th><th>필요 배데</th><th>필요 크레딧</th></tr></thead>
        <tbody id="syn-band-table"></tbody></table></div></div></details>
      <div class="syn-status" id="syn-status" hidden></div>
    </div>`;
    enforcePackageEditPolicy();
    update();
  }
  // Progression-mode starting chapters are estimated from verified synchro milestones.
  function getCampaignStart(mode,current){
    const checkpoints=activeMilestones().filter(m=>m.mode===mode).sort((a,b)=>a.level-b.level);
    const reached=checkpoints.filter(m=>m.level<=current).at(-1);
    const chapter=reached?reached.chapter:checkpoints[0].chapter-2;
    const completed=safe(campaignStageCounts[chapter]);
    return {mode,chapter,stage:0,completed,absolute:chapterPosition(chapter)+completed,manual:false};
  }
  function getCampaignStarts(current){
    return {normal:getCampaignStart("normal",current),hard:getCampaignStart("hard",current)};
  }

  // Estimate the outpost at the current synchro checkpoint, using any
  // manually selected stage position and otherwise the stage milestone table.
  function expectedOutpostForStart(current){
    const starts=getCampaignStarts(current);
    return stageDerivedLevel(starts.normal.absolute,starts.hard.absolute);
  }
  function updateOutpostDiscrepancy(calculated){
    const warning=el("syn-outpost-discrepancy");
    if(!warning)return;
    // The outpost level is always entered directly; use the milestone estimate only for this warning.
    const manualUsed=calculated.stageDerivedOutpost===null;
    const reference=manualUsed?expectedOutpostForStart(calculated.level):null;
    const typed=Math.min(800,Math.max(1,Math.trunc(safe(state.outpost))));
    const gap=manualUsed?typed-reference:0;
    const high=manualUsed&&gap>=50;
    warning.hidden=!high;
    warning.textContent=high?
      `입력한 전초기지 레벨이 싱크로 ${fmt(calculated.level)}레벨 기준 전초기지 예상치 ${fmt(reference)}레벨보다 50레벨 이상 높습니다.\n계산 결과에 오차가 생길 수 있습니다.\n전초기지 레벨과 싱크로 레벨이 정확하다면 이 경고는 무시해도 됩니다.`:"";
  }
  function buildProgressPlan(current,goal){
    const starts=getCampaignStarts(current);
    const results=[];
    for(const mode of ["normal","hard"]){
      if(!(mode==="normal"?state.progressNormal:state.progressHard))continue;
      const start=starts[mode];
      let previousAbsolute=start.absolute;
      for(const m of activeMilestones().filter(entry=>entry.mode===mode).sort((a,b)=>a.chapter-b.chapter)){
        const bossAbsolute=chapterPosition(m.chapter)+safe(campaignStageCounts[m.chapter]);
        if(bossAbsolute<=previousAbsolute)continue;
        // Never grant uncompleted past campaign milestones at simulation day 1.
        if(m.level<=current)continue;
        if(m.level>goal)break;
        const stages=bossAbsolute-previousAbsolute;
        results.push({...m,stages,requiredLevel:Math.max(current,m.level)});
        previousAbsolute=bossAbsolute;
      }
    }
    results.sort((a,b)=>a.requiredLevel-b.requiredLevel||(a.mode==="normal"?-1:1));
    // The starting stage positions already contain 0~4 partial stages towards
    // the next outpost level. Preserve them rather than restarting at zero.
    let remainder=Math.max(0,starts.normal.absolute+starts.hard.absolute-18)%5;
    return results.map(m=>{
      remainder+=m.stages;
      const gain=Math.floor(remainder/5);
      remainder%=5;
      return {...m,gain};
    });
  }
  function simulateProgress(base){
  const {level,goal,outpost,rate,bands,total,owned,needed,daily,dailyRows,grants,packages,inputOutpost,stageDerivedOutpost}=base;
  const events=buildProgressPlan(level,goal);
  const stepCosts=Array.from({length:goal+1},(_,lv)=>{
    const b=bands.find(row=>lv>=row.start&&lv<=row.end);
    return b?b.need.map(safe):[0,0,0];
  });
  const balance=state.subtractOwned?owned.slice():[0,0,0],earned=[0,0,0],reached=[null,null,null],count=packages.map(()=>0),progressLog=[];
  let spent=0,completeDay=null,subExpiry=0,levelReached=level,currentOutpost=outpost,eventIndex=0;
  // Only a configured synchro checkpoint can increase outpost production.
  // Stage clears are applied together at that checkpoint, not continuously.
  function applyReachedCheckpoints(day){
    while(eventIndex<events.length&&levelReached>=events[eventIndex].requiredLevel){
      const ev=events[eventIndex++],before=currentOutpost;
      currentOutpost=Math.min(800,currentOutpost+ev.gain);
      progressLog.push({...ev,day,before,outpost:currentOutpost,actualGain:currentOutpost-before});
    }
  }
  for(let day=1;day<=MAX_SIM_DAYS;day++){
    // If the current synchro already exceeds a not-yet-cleared boss threshold,
    // complete it once as catch-up, without counting previous clears twice.
    applyReachedCheckpoints(day);
    const dayRate=SOURCE.rates[currentOutpost-1],dayIncome=[0,0,0];
    for(const row of state.daily)if(row.on){
      for(let j=0;j<3;j++){
        const hours=row.name==="단기섬멸"?safe(state.sweep)*2:safe(row.h[j]);
        dayIncome[j]+=(hours*dayRate[j]+safe(row.fixed[j]))/Math.max(.0000001,safe(row.period));
      }
    }
    const dayGrants=packages.map(p=>pkgGrantH(p).map((h,j)=>h*dayRate[j]+(j===0?safe(p.coreFixed):0)));
    const previous=earned.map((v,j)=>v>=needed[j]-1e-7),when=dateByDay(state.date,day);
    const weekday=when.getUTCDay()||7,monthDay=when.getUTCDate();
    let subscriptionToday=false;
    for(let k=0;k<packages.length;k++){
      const pkg=packages[k],grant=dayGrants[k];if(!pkg.on)continue;
      const relevant=grant.some((v,j)=>v>0&&!previous[j]);
      if(pkg.cycle==="월정액"){
        if(relevant&&day>subExpiry){count[k]++;spent+=safe(pkg.price);subExpiry=day+Math.max(1,Math.trunc(safe(state.subscriptionDays)))-1;}
        if(day<=subExpiry)subscriptionToday=true;
        continue;
      }
      if(!relevant)continue;
      const scheduled=pkg.cycle==="일일"||(pkg.cycle==="주간"&&weekday===safe(state.weeklyDay))||(pkg.cycle==="월간"&&monthDay===safe(state.monthlyDay));
      if(scheduled){count[k]++;spent+=safe(pkg.price);for(let j=0;j<3;j++){balance[j]+=grant[j];earned[j]+=grant[j];}}
    }
    for(let j=0;j<3;j++){
      const income=dayIncome[j]+(subscriptionToday?dayGrants[8][j]:0);
      balance[j]+=income;earned[j]+=income;
      if(reached[j]===null&&earned[j]>=needed[j]-1e-7)reached[j]=day;
    }
    while(levelReached<goal){
      const cost=stepCosts[levelReached+1];
      if(!cost.every((value,j)=>balance[j]+1e-7>=value))break;
      for(let j=0;j<3;j++)balance[j]=Math.max(0,balance[j]-cost[j]);
      levelReached++;
      applyReachedCheckpoints(day);
    }
    if(levelReached>=goal){completeDay=day;break;}
  }
  const lastRate=SOURCE.rates[currentOutpost-1],dailyEnd=[0,0,0];
  for(const r of state.daily)if(r.on)for(let j=0;j<3;j++){
    const hours=r.name==="단기섬멸"?safe(state.sweep)*2:safe(r.h[j]);
    dailyEnd[j]+=(hours*lastRate[j]+safe(r.fixed[j]))/Math.max(.0000001,safe(r.period));
  }
  return {level,goal,outpost,rate,bands,total,owned,needed,daily,dailyRows,grants,reached,count,spent,completeDay,endOutpost:currentOutpost,dailyEnd,progressLog,events,levelReached,inputOutpost,stageDerivedOutpost};
}
  function calculate(onlyPackage=null){
    // null: active selections; -1: free only; index: one package; array: selected package indices.
    const packages=onlyPackage===null?state.packages:state.packages.map((p,i)=>({
      ...p,on:Array.isArray(onlyPackage)?onlyPackage.includes(i):i===onlyPackage
    }));
    const level=Math.min(1200,Math.max(1,Math.trunc(safe(state.current))));
    const goal=Math.min(1200,Math.max(2,Math.trunc(safe(state.goal))));
    const inputOutpost=Math.min(800,Math.max(1,Math.trunc(safe(state.outpost))));
    const stageDerivedOutpost=null;
    // Manual starting outpost is independent of the campaign level estimate.
    const outpost=inputOutpost;
    const rate=SOURCE.rates[outpost-1];
    const bands=SOURCE.bands.map(b=>({start:b.start,end:b.end,need:b.need,qty:Math.max(0,Math.min(goal,b.end)-Math.max(level+1,b.start)+1)}));
    const total=[0,0,0];bands.forEach(b=>{for(let j=0;j<3;j++)total[j]+=b.qty*safe(b.need[j]);});
    const owned=state.ownedHours.map((h,i)=>safe(h)*rate[i]+safe(state.ownedUnits[i]));
    const needed=total.map((v,i)=>Math.max(0,v-(state.subtractOwned?owned[i]:0)));
    const daily=[0,0,0], dailyRows=[];
    for(const r of state.daily){
      const row=[0,0,0];
      for(let j=0;j<3;j++){
        const hours=r.name==="단기섬멸"?safe(state.sweep)*2:safe(r.h[j]);
        row[j]=r.on?(hours*rate[j]+safe(r.fixed[j]))/Math.max(.0000001,safe(r.period)):0;
        daily[j]+=row[j];
      }
      dailyRows.push(row);
    }
    const grants=packages.map(p=>pkgGrantH(p).map((h,j)=>h*rate[j]+(j===0?safe(p.coreFixed):0)));
    // There are no verified upgrade costs below the 200 synchro boundary.
    // Do not run package or resource projections for those characters.
    if(level<200){
      return {level,goal,outpost,rate,bands,total:[0,0,0],owned,needed:[0,0,0],daily,dailyRows,grants,
        reached:[null,null,null],count:packages.map(()=>0),spent:0,completeDay:null,
        endOutpost:outpost,dailyEnd:daily,progressLog:[],events:[],levelReached:level,
        inputOutpost,stageDerivedOutpost,unsupportedLevel:true};
    }
    if(goal<=level){
      return {level,goal,outpost,rate,bands,total,owned,needed,daily,dailyRows,grants,
        reached:[null,null,null],count:packages.map(()=>0),spent:0,completeDay:null,
        endOutpost:outpost,dailyEnd:daily,progressLog:[],events:[],levelReached:level,
        inputOutpost,stageDerivedOutpost,invalidGoal:true};
    }
    return simulateProgress({level,goal,outpost,rate,bands,total,owned,needed,daily,dailyRows,grants,packages,inputOutpost,stageDerivedOutpost});
  }
  function el(id){return document.getElementById(id);}
  // The global target date is determined by the slowest of three resources.
  // A core-only subscription can therefore improve its resource completion date
  // without changing the overall date when credits or battle data are limiting.
  // Measure independent resource-day savings for each package versus free.
  // This is an efficiency contribution metric, not literal overall days saved.
  function resourceDaysSaved(free,withPackage){
    if(!free||!withPackage||!free.reached.every(Number.isFinite)||
       !withPackage.reached.every(Number.isFinite))return null;
    return free.reached.reduce((sum,day,j)=>
      sum+Math.max(0,day-withPackage.reached[j]),0);
  }
  function updatePackageEfficiency(active){
    const free=calculate(-1);
    const standalone=state.packages.map((p,i)=>calculate(i));
    const subscription=standalone[8];
    const monthImpact=resourceDaysSaved(free,subscription);
    const priceReference=monthImpact>0&&subscription.spent>0?monthImpact/subscription.spent:0;
    const selected=state.packages.map((p,i)=>p.on?i:null).filter(i=>i!==null);
    for(const i of packageDisplayOrder){
      const target=root.querySelector(`[data-package-efficiency="${i}"]`);
      if(!target)continue;
      const p=state.packages[i],alone=standalone[i];
      const impact=resourceDaysSaved(free,alone);
      const costScore=priceReference>0&&impact!==null&&alone.spent>0
        ? 100*(impact/alone.spent)/priceReference:null;
      const timeScore=monthImpact>0&&impact!==null?100*impact/monthImpact:null;
      const priceText=costScore===null?"비교 불가":`${fmt(costScore,1)}%`;
      const timeText=timeScore===null?"비교 불가":`${fmt(timeScore,1)}%`;
      const actual=p.on;
      // Compare the selected set with and without exactly this package.
      // An additional credit/battle-data package cannot reduce the overall date
      // when core dust is still the limiting resource.
      const scenario=actual?active:calculate([...selected,i]);
      const without=actual?calculate(selected.filter(index=>index!==i)):active;
      const before=actual?without:active;
      const after=actual?active:scenario;
      // Flag checked, resource-selectable packages when they do not shorten
      // the overall target date compared with leaving this package unchecked.
      const choiceWarning=root.querySelector(`[data-package-choice-warning="${i}"]`);
      if(choiceWarning){
        const comparable=before.completeDay!==null&&after.completeDay!==null;
        choiceWarning.hidden=!(actual&&allowedPackageChoices.has(i)&&comparable&&after.completeDay>=before.completeDay);
      }
      let impactText;
      if(before.completeDay!==null&&after.completeDay!==null){
        const saved=before.completeDay-after.completeDay;
        impactText=saved>0?`${actual?"선택 효과":"추가 시"} ${fmt(saved)}일 단축`
          :saved<0?`${actual?"선택 효과":"추가 시"} ${fmt(-saved)}일 증가`
          :"전체 목표일 변화 없음";
      }else if(before.completeDay===null&&after.completeDay!==null){
        impactText="패키지로 6,000일 내 목표 달성 가능";
      }else impactText="전체 목표일 산정 불가";
      const count=scenario.count[i]||0;
      const estimatedCost=scenario.completeDay!==null?count*safe(p.price):null;
      const otherDetail=actual?"현재 체크된 패키지 조합":"현재 조합에 이 패키지만 추가했을 때";
      const overallSaved=free.completeDay!==null&&alone.completeDay!==null
        ? Math.max(0,free.completeDay-alone.completeDay):null;
      const hint=`${otherDetail} · 목표까지 ${fmt(count)}회 구매 · 단독 구매 시 전체 목표 ${overallSaved===null?"산정 불가":fmt(overallSaved)+"일 단축"}`;
      target.innerHTML=`
        <div class="syn-package-values">
          <span class="syn-package-value" title="재화별 충족일 단축 합계 ÷ 총 구매비용을 월정액 100%와 비교합니다. 전체 목표일 단축과 다를 수 있습니다.">가격 효율 <strong>${priceText}</strong></span>
          <span class="syn-package-value" title="코더·배데·크레딧 각각의 충족일 단축 합계를 월정액 100%와 비교합니다. 전체 목표일 단축과 다를 수 있습니다.">기간 단축 효율 <strong>${timeText}</strong></span>
        </div>
        <div class="syn-package-impact" title="현재 선택 조합에서 이 패키지 하나의 차이를 비교합니다. 0일이면 다른 재화 병목 또는 일 단위 차이 때문일 수 있습니다.">${impactText}</div>
        <div class="syn-package-spend" title="${escape(hint)}">목표까지 예상 구매비용 ${estimatedCost===null?"산정 불가":fmt(estimatedCost)+"원"}</div>`;
    }
    return free;
  }
  function updateProgressOverview(c){
  const panel=el("syn-progress-overview");
  if(!panel||panel.hidden)return;
  el("syn-progress-stats").innerHTML=`
    <div class="syn-progress-stat"><span>시작 전초기지</span><strong>Lv.${fmt(c.outpost)}</strong></div>
    <div class="syn-progress-stat"><span>예상 최종 전초기지</span><strong>Lv.${fmt(c.endOutpost)} (+${fmt(c.endOutpost-c.outpost)})</strong></div>`;
  const next=c.events.find(m=>m.requiredLevel>c.level);
  const nextStatus=el("syn-progress-next");
  if(nextStatus){
    nextStatus.textContent=next?
      `다음 일괄 상승: 싱크로 ${fmt(next.level)} → ${next.mode==="normal"?"노말":"하드"} ${next.chapter}챕터 (+${fmt(next.gain)} 전초기지 레벨)`:
      "목표 싱크로까지 추가로 반영할 전초기지 상승 기준이 없습니다.";
  }
  const log=new Map(c.progressLog.map(m=>[m.mode+":"+m.chapter,m]));
  el("syn-progress-events").innerHTML=c.events.length?c.events.map(m=>{
    const actual=log.get(m.mode+":"+m.chapter);
    return `<tr><td>${m.mode==="normal"?"노말":"하드"}</td><td>${m.chapter}챕터</td><td>${m.level}</td><td>${m.stages}</td><td>+${m.gain}</td><td>${actual?dateTxt(dateByDay(state.date,actual.day)):"미도달"}</td><td>${actual?"Lv."+fmt(actual.outpost):"—"}</td></tr>`;
  }).join(""):'<tr><td colspan="7">선택한 싱크로 구간에 적용되는 기준이 없습니다.</td></tr>';
}
  function update(){
    const c=calculate();
    const estimatedCostNote=el("syn-cost-estimate");
    if(estimatedCostNote)estimatedCostNote.hidden=c.goal<=1000;
    const outpostInput=root.querySelector('input[data-key="outpost"]');
    if(outpostInput){
      outpostInput.disabled=false;
      outpostInput.value=String(state.outpost);
      outpostInput.title="전초기지 시작 레벨 직접 입력";
    }
    if(c.unsupportedLevel){
      const notice="싱크로 200레벨 미만은 계산을 지원하지 않습니다. 현재 싱크로 레벨을 200 이상으로 입력해 주세요.";
      el("syn-overall-date").textContent="계산 대상 아님";
      el("syn-overall-days").textContent="현재 싱크로 200레벨부터 계산할 수 있습니다.";
      el("syn-overall-cost").textContent="산정 불가";
      el("syn-overall-jewels").textContent="쥬얼 소모량 산정 불가";
      el("syn-overall-sub").textContent="레벨업 비용 자료는 201레벨부터 제공됩니다.";
      el("syn-resource-cards").innerHTML='<p class="syn-progress-tip">'+notice+'</p>';
      el("syn-band-table").innerHTML='<tr><td colspan="5">싱크로 200레벨 이상부터 필요 재화를 계산합니다.</td></tr>';
      for(let j=0;j<3;j++)el("syn-owned-"+j).textContent="계산 대상 아님";
      root.querySelectorAll("[data-package-efficiency]").forEach(node=>{
        node.textContent="200레벨 이상부터 비교할 수 있습니다.";
      });
      root.querySelectorAll("[data-package-choice-warning]").forEach(node=>{node.hidden=true;});
      const resourceDates=root.querySelector(".syn-resource-date-details");
      if(resourceDates)resourceDates.classList.remove("syn-has-package-warning");
      const warning=el("syn-outpost-discrepancy");
      if(warning)warning.hidden=true;
      const progressPanel=el("syn-progress-overview");
      if(progressPanel)progressPanel.hidden=true;
      const status=el("syn-status");
      status.hidden=false;
      status.classList.add("warn");
      status.textContent=notice;
      return;
    }
    updateOutpostDiscrepancy(c);
    const free=updatePackageEfficiency(c);
    const resourceDates=root.querySelector(".syn-resource-date-details");
    if(resourceDates){
      const anyWarning=Array.from(root.querySelectorAll("[data-package-choice-warning]"))
        .some(note=>!note.hidden);
      resourceDates.classList.toggle("syn-has-package-warning",anyWarning);
    }
    updateProgressOverview(c);
    el("syn-overall-date").textContent=c.invalidGoal?"목표 레벨 확인 필요":
      c.completeDay===null?"6,000일 내 미도달":dateTxt(dateByDay(state.date,c.completeDay));
    const freeSavings=free.completeDay!==null&&c.completeDay!==null?free.completeDay-c.completeDay:null;
    const compared=freeSavings===null?"":freeSavings>0?`\n무과금 대비 ${fmt(freeSavings)}일 단축`:"\n무과금 대비 기간 변화 없음";
    el("syn-overall-days").textContent=c.invalidGoal?"현재보다 높은 목표 레벨을 입력해 주세요":
      c.completeDay===null?"수급 설정을 조정해 주세요":`${fmt(c.completeDay)}일 소요\n${fmt(c.goal-c.level)}레벨 상승${compared}`;
    el("syn-overall-cost").textContent=c.completeDay===null?"산정 불가":fmt(c.spent)+"원";
    const dailyJewels=jewelsPerDay();
    const jewelEl=el("syn-overall-jewels");
    jewelEl.textContent=c.completeDay===null?"쥬얼 소모량 산정 불가":`쥬얼 소모량 ${fmt(dailyJewels*c.completeDay)}개`;
    jewelEl.title=`단기섬멸 ${Math.trunc(safe(state.sweep))}회/일 · 하루 ${fmt(dailyJewels)}쥬얼 · 1회 무료, 2회부터 회당 비용 적용`;
    el("syn-overall-sub").textContent=c.invalidGoal?"목표 레벨 입력을 확인해 주세요":
      c.completeDay===null?"6,000일 내 목표 미도달 · 목표 달성 비용 산정 불가":
      "활성화된 패키지 구매 기준 · 목표 달성까지 합산";
    const finiteGoalDays=c.reached.filter(day=>Number.isFinite(day));
    const latestGoalDay=finiteGoalDays.length?Math.max(...finiteGoalDays):null;
    const hasUnreachedResource=c.reached.some(day=>day===null);
    el("syn-resource-cards").innerHTML=c.invalidGoal?
      '<p class="syn-progress-tip">목표 레벨은 현재 레벨보다 높아야 합니다. 유효한 목표를 입력하면 재화별 예상 날짜가 표시됩니다.</p>':
      names.map((name,j)=>{
      const ratio=c.total[j]>0?Math.min(100,100*c.owned[j]/c.total[j]):100;
      // A resource missing the 6000-day horizon is slower than any reached resource.
      const isLatest=hasUnreachedResource?c.reached[j]===null:latestGoalDay!==null&&c.reached[j]===latestGoalDay;
      return `<article class="syn-resource${isLatest?" syn-latest-goal":""}"><div class="title">${name}</div><div class="date">${c.reached[j]===null?"6000일 내 미도달":dateTxt(dateByDay(state.date,c.reached[j]))}</div>
        <div class="metric"><span>소요 기간</span><strong>${c.reached[j]===null?"미도달":fmt(c.reached[j])+"일"}</strong></div>
        <div class="metric"><span>총 필요 재화</span><strong>${fmt(c.total[j])}</strong></div>
        <div class="metric"><span>보유 차감 후</span><strong>${fmt(c.needed[j])}</strong></div>
        <div class="metric"><span>일일 기본 수급</span><strong>${fmt(c.daily[j])+" → "+fmt(c.dailyEnd[j])}</strong></div>
        <div class="syn-progress-caption"><span>보유 재화 충족률</span><strong>${fmt(ratio,1)}%</strong></div>
        <div class="syn-bar" role="progressbar" aria-label="${name} 보유 재화 충족률" aria-valuenow="${Math.round(ratio)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0,ratio)}%"></span></div>
      </article>`;
    }).join("");
    for(let j=0;j<3;j++){
      el("syn-owned-"+j).textContent="낱개 환산: "+fmt(c.owned[j]);
    }
    el("syn-band-table").innerHTML=c.bands.filter(b=>b.qty).map(b=>`<tr><td>${b.start}~${b.end}</td><td>${fmt(b.qty)}</td>${[0,1,2].map(j=>`<td>${fmt(b.qty*safe(b.need[j]))}</td>`).join("")}</tr>`).join("")||
      '<tr><td colspan="5">현재 레벨과 목표 레벨을 확인해 주세요.</td></tr>';
    const status=el("syn-status");
    if(c.invalidGoal){status.hidden=false;status.classList.add("warn");status.textContent="목표 레벨은 현재 레벨보다 높아야 해요.";}
    else if(c.completeDay===null){status.hidden=false;status.classList.add("warn");status.textContent="6000일 이내에 목표에 도달하지 못해요. 기본 수급량이나 패키지 설정을 확인해 주세요.";}
    else{status.hidden=true;status.classList.remove("warn");status.textContent="";}

  }
  function onEdit(e){
    const x=e.target;if(!x.dataset)return;
    if(x.dataset.key){
      const k=x.dataset.key;
      if(!editableKeys.has(k))return;
      state[k]=x.type==="checkbox"?Boolean(x.checked):x.type==="date"?x.value:safe(x.value);
      if(["current","goal"].includes(k))state[k]=Math.trunc(state[k]);
    }else if(x.dataset.ownedBox!==undefined){
      const j=Number(x.dataset.ownedBox),duration=Number(x.dataset.duration);
      const i=boxDurations.indexOf(duration);
      if(![0,1,2].includes(j)||i<0)return;
      state.ownedBoxes[j][i]=Math.max(0,Math.trunc(safe(x.value)));
      state.ownedHours[j]=ownedBoxHours(state.ownedBoxes[j]);
      if(e.type==="change")x.value=state.ownedBoxes[j][i];
    }else if(x.dataset.owned){
      const i=Number(x.dataset.index);
      if(x.dataset.owned!=="ownedUnits"||![0,1,2].includes(i))return;
      state.ownedUnits[i]=Math.max(0,safe(x.value));
    }else if(x.dataset.package!==undefined){
      if(x.dataset.yellowCell!=="true")return;
      const i=Number(x.dataset.package),key=x.dataset.field;
      if(!Number.isInteger(i)||i<0||i>=state.packages.length)return;
      if(key==="on")state.packages[i].on=Boolean(x.checked);
      else if(key==="choice"&&allowedPackageChoices.has(i)&&[0,1,2].includes(Number(x.value)))
        state.packages[i].choice=Number(x.value);
      else return;
    }else return;
    if(e.type==="change"){
      if(x.dataset.key==="current")x.value=state.current=Math.min(1200,Math.max(1,Math.trunc(state.current)));
      if(x.dataset.key==="goal")x.value=state.goal=Math.min(1200,Math.max(2,Math.trunc(state.goal)));
      if(x.dataset.key==="outpost")x.value=state.outpost=Math.min(800,Math.max(1,Math.trunc(state.outpost)));
      if(x.dataset.key==="sweep")x.value=state.sweep=Math.min(11,Math.max(1,Math.trunc(state.sweep)));
      if(["normalStartChapter","hardStartChapter"].includes(x.dataset.key))state[x.dataset.key]=Math.min(50,Math.max(0,Math.trunc(state[x.dataset.key])));
      if(["normalStartStage","hardStartStage"].includes(x.dataset.key))state[x.dataset.key]=Math.min(50,Math.max(0,Math.trunc(state[x.dataset.key])));
      if(["normalStartChapter","hardStartChapter","normalStartStage","hardStartStage"].includes(x.dataset.key))x.value=state[x.dataset.key]||"";
    }
    try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(e){}
    update();
  }
  root.addEventListener("input",onEdit);
  root.addEventListener("change",onEdit);
  root.addEventListener("click",e=>{
    if(e.target.closest("#syn-apply-my-synchro")){
      const note=el("syn-level-sync-status");
      if(note)note.textContent="현재 계정의 싱크로·전초기지 레벨을 확인하는 중…";
      if(parent!==window){
        parent.postMessage({type:"nikke-gm-request-my-synchro"},location.origin);
      }else if(note){
        note.textContent="계정 화면에서 계산기를 열면 싱크로·전초기지 레벨을 적용할 수 있습니다.";
      }
      return;
    }
    const bulk=e.target.closest("[data-bulk-target][data-bulk-set]");
    if(bulk){
      const target=bulk.dataset.bulkTarget,checked=bulk.dataset.bulkSet==="all";
      if(target!=="packages"||!["all","none"].includes(bulk.dataset.bulkSet))return;
      state.packages.forEach(item=>{item.on=checked;});
      const selector='input[data-package][data-field="on"]';
      root.querySelectorAll(selector).forEach(input=>{input.checked=checked;});
      try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(e){}
      update();
      return;
    }
    if(e.target.id==="syn-reset"){
      if(!confirm("싱크로 계산기의 입력값과 체크 상태를 원본 시트 기본값으로 초기화할까요?"))return;
      state=defaults();try{localStorage.removeItem(storageKey);}catch(e){}
      render();
    }
  });
  function validImportedLevel(v,max){
    if(v===null||v===undefined||v==='')return null;
    const n=Number(v);
    return Number.isInteger(n)&&n>=1&&n<=max?n:null;
  }
  function readLevelScope(){
    try{return JSON.parse(localStorage.getItem(accountLevelScopeKey)||'null');}catch(_){return null;}
  }
  function isCurrentLevelAccount(name){
    try{return name===(localStorage.getItem('nikke_active_account_v1')||'계정1');}catch(_){return false;}
  }
  function scopeChanged(prior,name,baseline){
    return !!prior?.account&&(prior.account!==name||
      (!!prior.profileId&&(!baseline||prior.profileId!==baseline.profileId||Number(prior.areaId)!==Number(baseline.areaId))));
  }
  function resetScopedLevels(){
    const basic=defaults();state.current=basic.current;state.outpost=basic.outpost;
  }
  function applyImportedLevels(data){
    const name=String(data.account||'');
    if(!name||!isCurrentLevelAccount(name))return;
    const prior=readLevelScope();
    const b=data.baseline;
    const importedCurrent=validImportedLevel(b?.synchroLevel,1200);
    const importedOutpost=validImportedLevel(b?.outpostLevel,800);
    if(!b||b.account!==name||(importedCurrent===null&&importedOutpost===null)){
      // Do not carry a previously synced account's levels into an unlinked slot.
      if(scopeChanged(prior,name,null)){
        resetScopedLevels();
        try{localStorage.setItem(accountLevelScopeKey,JSON.stringify({account:name}));}catch(_){}
        try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){}
        render();
      }
      const note=el("syn-level-sync-status");
      if(note)note.textContent="현재 계정의 동기화된 레벨이 없습니다. 직접 입력할 수 있습니다.";
      return;
    }
    if(scopeChanged(prior,name,b))resetScopedLevels();
    if(importedCurrent!==null)state.current=importedCurrent;
    if(importedOutpost!==null)state.outpost=importedOutpost;
    try{
      localStorage.setItem(accountLevelScopeKey,JSON.stringify({account:name,areaId:b.areaId,profileId:b.profileId}));
      localStorage.setItem(storageKey,JSON.stringify(state));
    }catch(_){}
    render();
    const note=el("syn-level-sync-status");
    if(note)note.textContent="계정 "+name+" · 자동 입력: 싱크로 "+(importedCurrent??"미공개")+" / 전초기지 "+(importedOutpost??"미공개")+" (캠페인 진행도 자동 조회 없음)";
  }
  window.addEventListener("message",event=>{
    if(parent===window||event.origin!==location.origin||event.source!==parent)return;
    if(event.data?.type==="nikke-gm-my-synchro"){
      const name=String(event.data.account||'');
      if(!name||!isCurrentLevelAccount(name))return;
      const synchro=validImportedLevel(event.data.synchroLevel,1200);
      const outpost=validImportedLevel(event.data.outpostLevel,800);
      const note=el("syn-level-sync-status");
      if(synchro===null&&outpost===null){
        if(note)note.textContent=String(event.data.message||"동기화된 싱크로·전초기지 레벨이 없습니다. 먼저 계정을 동기화해 주세요.");
        return;
      }
      // On an account/profile change, missing values must not come from the previous account.
      // Preserve goal, resources and all other user-entered calculator settings.
      const changedScope=scopeChanged(readLevelScope(),name,event.data);
      if(changedScope)resetScopedLevels();
      if(synchro!==null)state.current=synchro;
      if(outpost!==null)state.outpost=outpost;
      const currentInput=root.querySelector('input[data-key="current"]');
      const outpostInput=root.querySelector('input[data-key="outpost"]');
      if(currentInput&&(synchro!==null||changedScope))currentInput.value=String(state.current);
      if(outpostInput&&(outpost!==null||changedScope))outpostInput.value=String(state.outpost);
      try{
        localStorage.setItem(storageKey,JSON.stringify(state));
        localStorage.setItem(accountLevelScopeKey,JSON.stringify({
          account:String(event.data.account||""),
          areaId:event.data.areaId,
          profileId:event.data.profileId
        }));
      }catch(_){}
      update();
      if(note){
        const changed=[
          synchro!==null?"싱크로 Lv."+synchro:null,
          outpost!==null?"전초기지 Lv."+outpost:null
        ].filter(Boolean).join(" / ");
        note.textContent="계정 "+String(event.data.account||"")+" · "+changed+
          " 적용 완료 (목표 레벨·보유 재화 유지)"+
          (synchro===null||outpost===null?(changedScope?" · 미조회 항목은 기본값 사용":" · 미조회 항목은 기존값 유지"):"");
      }
      return;
    }
    if(event.data?.type!=="nikke-gm-calculator-levels")return;
    applyImportedLevels(event.data);
  });
  render();
})();
