/* global Solar, Lunar, LunarUtil, docx, html2canvas, jspdf */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const el={form:$('birthForm'),region:$('region'),longitude:$('longitude'),calendar:$('calendar'),leap:$('leap'),timeStatus:$('timeStatus'),hour:$('hour'),minute:$('minute'),manualTime:$('manualTime'),error:$('error'),notes:$('notes')};
  const ganElement={甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水'};
  const zhiElement={子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'金',亥:'水'};
  const generates={木:'火',火:'土',土:'金',金:'水',水:'木'};
  const labels=['년주','월주','일주','시주'];
  const fieldIds=['personName','gender','calendar','leap','year','era','month','day','timeStatus','hour','minute','manualTime','region','longitude'];
  const ganKo={갑:'甲',을:'乙',병:'丙',정:'丁',무:'戊',기:'己',경:'庚',신:'辛',임:'壬',계:'癸'};
  const zhiKo={자:'子',축:'丑',인:'寅',묘:'卯',진:'辰',사:'巳',오:'午',미:'未',신:'申',유:'酉',술:'戌',해:'亥'};
  const ganOrder='甲乙丙丁戊己庚辛壬癸',zhiOrder='子丑寅卯辰巳午未申酉戌亥';
  const elementClass={'木':'element-wood','火':'element-fire','土':'element-earth','金':'element-metal','水':'element-water'};
  let students=loadStudents();
  let memos=loadMemos();
  let activeStudentId=null;
  let activeMemoId=null;
  let currentDaYun=[];
  let currentTaeseYears=[];
  let currentBirthMonth=1,currentBirthDay=1;

  el.region.addEventListener('change',()=>{const custom=el.region.value==='custom';el.longitude.disabled=!custom;if(!custom)el.longitude.value=el.region.value;});
  el.calendar.addEventListener('change',()=>{el.leap.disabled=el.calendar.value!=='lunar';if(el.leap.disabled)el.leap.value='no';});
  el.timeStatus.addEventListener('change',toggleTimeInputs);
  $('printPage').addEventListener('click',exportPdf);
  $('saveWord').addEventListener('click',exportWord);
  $('saveFullTaeseWord').addEventListener('click',exportFullTaeseWord);
  $('saveAllWord').addEventListener('click',exportAllWord);
  $('addPerson').addEventListener('click',addPerson);
  $('loadByName').addEventListener('click',loadStudentByName);
  $('calculateByPillars').addEventListener('click',calculateByPillars);
  $('loadByPillars').addEventListener('click',loadStudentByPillars);
  $('newPerson').addEventListener('click',newPerson);
  $('newMemo').addEventListener('click',newMemo);
  $('saveMemo').addEventListener('click',saveMemo);
  $('studentList').addEventListener('click',handleStudentList);
  $('dayunGrid').addEventListener('click',handleDaYunClick);
  $('taeseGrid').addEventListener('click',handleTaeseClick);
  $('personName').addEventListener('keydown',event=>{if(event.key==='Enter'&&students.some(item=>String(item.name||'').replace(/\s+/g,'').toLocaleLowerCase('ko-KR')===$('personName').value.trim().replace(/\s+/g,'').toLocaleLowerCase('ko-KR'))){event.preventDefault();loadStudentByName();}});
  $('pillarsSearch').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();calculateByPillars();}});
  el.notes.addEventListener('input',()=>{saveDraft();updateActiveNotes();});
  el.form.addEventListener('submit',ev=>{ev.preventDefault();if(calculate())$('report').scrollIntoView({behavior:'smooth',block:'start'});});
  restoreDraft();
  toggleTimeInputs();
  renderStudentList();

  function toggleTimeInputs(){const known=el.timeStatus.value==='known',manual=el.timeStatus.value==='manual';el.hour.disabled=!known;el.minute.disabled=!known;el.hour.required=known;el.minute.required=known;el.manualTime.disabled=!manual;el.manualTime.required=manual;}

  function parseManualPillar(value){
    const clean=String(value||'').trim().replace(/\s/g,'');if(clean.length!==2)throw new Error('시주는 정축 또는 丁丑처럼 두 글자로 입력해 주세요.');
    const gan=ganKo[clean[0]]||clean[0],zhi=zhiKo[clean[1]]||clean[1];
    const gi=ganOrder.indexOf(gan),zi=zhiOrder.indexOf(zhi);
    if(gi<0||zi<0)throw new Error('올바른 천간과 지지를 입력해 주세요. 예: 정축, 신해');
    if(gi%2!==zi%2)throw new Error('천간과 지지의 음양 조합을 확인해 주세요.');
    return {gan,zhi,text:gan+zhi};
  }
  function normalizePillars(value){const clean=String(value||'').trim().replace(/[\s·,./-]/g,'');const chars=[...clean].map(char=>ganKo[char]||zhiKo[char]||char);if(chars.length!==8)throw new Error('원국은 년·월·일·시 순서로 여덟 글자를 입력해 주세요. 예: 임자무신신미경인');for(let i=0;i<8;i++){const valid=i%2===0?ganOrder.includes(chars[i]):zhiOrder.includes(chars[i]);if(!valid)throw new Error('원국 8자의 천간·지지를 확인해 주세요.');}return chars.join('');}
  function currentPillars(){const rows=[...$('pillarBody').querySelectorAll('tr')];const ganRow=rows.find(row=>row.querySelector('th')?.textContent==='천간'),zhiRow=rows.find(row=>row.querySelector('th')?.textContent==='지지');if(!ganRow||!zhiRow)return '';const gans=[...ganRow.querySelectorAll('td')].map(cell=>cell.textContent.trim().charAt(0));const zhis=[...zhiRow.querySelectorAll('td')].map(cell=>cell.textContent.trim().charAt(0));return gans.map((gan,index)=>gan+(zhis[index]||'')).join('');}
  function savedPillars(item){if(item.pillars)return item.pillars;try{const wrap=document.createElement('div');wrap.innerHTML=item.report||'';const rows=[...wrap.querySelectorAll('.pillars tr')];const ganRow=rows.find(row=>row.querySelector('th')?.textContent==='천간'),zhiRow=rows.find(row=>row.querySelector('th')?.textContent==='지지');const gans=[...ganRow.querySelectorAll('td')].map(cell=>cell.textContent.trim().charAt(0));const zhis=[...zhiRow.querySelectorAll('td')].map(cell=>cell.textContent.trim().charAt(0));return gans.map((gan,index)=>gan+(zhis[index]||'')).join('');}catch(_){return '';}}
  function manualRepresentativeTime(zhi){const index=zhiOrder.indexOf(zhi);return {hour:index===0?0:index*2+1,minute:59};}
  function manualStage(dayGan,zhi){let index=LunarUtil.CHANG_SHENG_OFFSET[dayGan]+(ganOrder.indexOf(dayGan)%2===0?zhiOrder.indexOf(zhi):-zhiOrder.indexOf(zhi));while(index>=12)index-=12;while(index<0)index+=12;return LunarUtil.CHANG_SHENG[index];}

  function n(id){return Number($(id).value);}
  function pad(v){return String(v).padStart(2,'0');}
  function dayOfYear(y,m,d){const leap=y%4===0&&(y%100!==0||y%400===0);const days=[0,31,leap?29:28,31,30,31,30,31,31,30,31,30,31];let sum=d;for(let i=1;i<m;i++)sum+=days[i];return sum;}
  function naturalCorrection(y,m,d,longitude){const doy=dayOfYear(Math.max(1,y),m,d);const b=2*Math.PI*(doy-81)/364;const eot=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);return (longitude-135)*4+eot;}
  function effectiveZhiElement(zhi,m,d){const md=m*100+d;if(zhi==='丑')return m===12||md<=120?'水':'木';if(zhi==='辰')return '火';if(zhi==='午')return md<=614?'火':'土';if(zhi==='申')return md<827?'土':'金';return zhiElement[zhi];}
function effectiveZhiLabel(zhi,m,d){const md=m*100+d;if(zhi==='丑')return m===12||md<=120?'12월~1/20 · 水':'1/21 이후 · 木';if(zhi==='辰')return '항상 火';if(zhi==='午')return md<=614?'6/14 이전 · 火':'6/15 이후 · 土';if(zhi==='申')return md<827?'8/26까지 · 土':'8/27부터 · 金';return '';}
  function scoreFor(element,monthElement){if(element===monthElement)return 6;if(generates[element]===monthElement||generates[monthElement]===element)return 3;return 0;}
  function td(text,cls){const value=text===undefined||text===null?'—':text;return `<td${cls?` class="${cls}"`:''}>${value}</td>`;}
  function escapeHtml(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function formatJie(jie){return jie?`${jie.getName()} ${jie.getSolar().toYmdHms().slice(0,16)}`:'—';}

  function calculate(){
    el.error.textContent='';
    try{
      let year=n('year');const era=$('era').value;if(era==='bce')year=1-year;
      const month=n('month'),day=n('day'),timeUnknown=el.timeStatus.value==='unknown',timeManual=el.timeStatus.value==='manual';
      const manual=timeManual?parseManualPillar(el.manualTime.value):null;if(manual)el.manualTime.value=manual.text;
      const manualClock=timeManual?manualRepresentativeTime(manual.zhi):null;
      const hour=timeUnknown?12:timeManual?manualClock.hour:n('hour'),minute=timeUnknown?0:timeManual?manualClock.minute:n('minute');
      if(!year||month<1||month>12||day<1||day>31||hour<0||hour>23||minute<0||minute>59)throw new Error('생년월일과 시간을 정확히 입력해 주세요.');
      const longitude=Number(el.longitude.value);let solar;
      if(el.calendar.value==='lunar'){
        const lunarMonth=el.leap.value==='yes'?-month:month;
        solar=Lunar.fromYmdHms(year,lunarMonth,day,hour,minute,0).getSolar();
      }else solar=Solar.fromYmdHms(year,month,day,hour,minute,0);
      const correction=naturalCorrection(solar.getYear(),solar.getMonth(),solar.getDay(),longitude);
      const naturalSolar=Solar.fromJulianDay(solar.getJulianDay()+correction/1440);
      const lunar=naturalSolar.getLunar();const ec=lunar.getEightChar();ec.setSect(1);
      // 한국 명리 시각은 시지 경계를 30분 앞당겨 적용한다.
      const timeSolar=!timeUnknown&&!timeManual?Solar.fromJulianDay(naturalSolar.getJulianDay()-30/1440):naturalSolar;
      const timeEc=timeSolar.getLunar().getEightChar();timeEc.setSect(1);
      const prevJie=lunar.getPrevJie(false),nextJie=lunar.getNextJie(false);
      const timeGan=timeUnknown?'':timeManual?manual.gan:timeEc.getTimeGan(),timeZhi=timeUnknown?'':timeManual?manual.zhi:timeEc.getTimeZhi();
      const manualHides=timeManual?LunarUtil.ZHI_HIDE_GAN[timeZhi]:null;
      const gans=[ec.getYearGan(),ec.getMonthGan(),ec.getDayGan(),timeGan];
      const zhis=[ec.getYearZhi(),ec.getMonthZhi(),ec.getDayZhi(),timeZhi];
      const ganSs=[ec.getYearShiShenGan(),ec.getMonthShiShenGan(),'일원',timeUnknown?'':timeManual?LunarUtil.SHI_SHEN[ec.getDayGan()+timeGan]:ec.getTimeShiShenGan()];
      const zhiSs=[ec.getYearShiShenZhi(),ec.getMonthShiShenZhi(),ec.getDayShiShenZhi(),timeUnknown?'':timeManual?manualHides.map(g=>LunarUtil.SHI_SHEN[ec.getDayGan()+g]):ec.getTimeShiShenZhi()];
      const stages=[ec.getYearDiShi(),ec.getMonthDiShi(),ec.getDayDiShi(),timeUnknown?'':timeManual?manualStage(ec.getDayGan(),timeZhi):timeEc.getTimeDiShi()];
      const hides=[ec.getYearHideGan(),ec.getMonthHideGan(),ec.getDayHideGan(),timeUnknown?'':timeManual?manualHides:ec.getTimeHideGan()];
      let yunEc=ec;
      // 시간 모름은 절입이 드는 날짜라면 새 월주 기준으로 계산한다.
      if(timeUnknown){
        const dayEnd=Solar.fromYmdHms(solar.getYear(),solar.getMonth(),solar.getDay(),23,59,0);
        const endEc=dayEnd.getLunar().getEightChar();endEc.setSect(1);yunEc=endEc;
        gans[0]=endEc.getYearGan();gans[1]=endEc.getMonthGan();zhis[0]=endEc.getYearZhi();zhis[1]=endEc.getMonthZhi();
        [0,1].forEach(index=>{const hide=LunarUtil.ZHI_HIDE_GAN[zhis[index]];hides[index]=hide;ganSs[index]=LunarUtil.SHI_SHEN[ec.getDayGan()+gans[index]];zhiSs[index]=hide.map(gan=>LunarUtil.SHI_SHEN[ec.getDayGan()+gan]);stages[index]=manualStage(ec.getDayGan(),zhis[index]);});
      }
      const ruleMonth=solar.getMonth(),ruleDay=solar.getDay();
      const branchElements=zhis.map(z=>effectiveZhiElement(z,ruleMonth,ruleDay));
      const branchLabels=zhis.map(z=>effectiveZhiLabel(z,ruleMonth,ruleDay));
      const monthEl=branchElements[1];
      const allElements=[...gans.map(x=>ganElement[x]),...branchElements].filter(Boolean);
      renderPillars(gans,zhis,ganSs,zhiSs,stages,hides,ec.getDayXunKong(),branchElements,branchLabels,timeUnknown);
      renderScore(allElements,monthEl,gans,zhis);
      renderDayMonthRelation(ganElement[gans[2]],monthEl,month,allElements);
      renderYun(yunEc,Number($('gender').value),ruleMonth,ruleDay);
      const correctionText=`${correction>=0?'+':''}${correction.toFixed(1)}분`;
      $('timeNotice').textContent=timeUnknown
        ?`출생시간 모름 · 시주는 공란이며, 절입일은 새 월주 기준으로 계산합니다. 대운 시작 시점은 정오 기준 참고값입니다. 자연시 보정 ${correctionText}`
        :timeManual?`시주 ${manual.text} 직접 입력 · 절입은 ${pad(hour)}:${pad(minute)} 대표시각 기준, 대운 시작 시점은 참고값입니다.`
        :`한국 표준시 ${solar.toYmdHms().slice(0,16)} → 자연시 ${naturalSolar.toYmdHms().slice(0,16)} (${correctionText}) · 시주 경계 30분 보정`;
      $('timeNotice').textContent+=` · 절입 적용: 이전 ${formatJie(prevJie)} / 다음 ${formatJie(nextJie)}`;
      const eraText=era==='bce'?'기원전 ':'';const originalYear=Math.abs(Number($('year').value));
      $('outName').textContent=$('personName').value.trim()||'이름 미입력';
      $('outBirth').textContent=`${eraText}${originalYear}.${pad(month)}.${pad(day)} ${timeUnknown?'시간 모름':timeManual?`시주 ${manual.text}`:`${pad(hour)}:${pad(minute)}`} · ${el.calendar.value==='solar'?'양력':'음력'}`;
      $('report').classList.remove('is-empty');
      saveDraft();
      updateActiveRecord();
      return true;
    }catch(err){el.error.textContent=`계산할 수 없습니다: ${err.message||err}`;return false;}
  }
  function calculateByPillars(){
    el.error.textContent='';
    try{
      const text=normalizePillars($('pillarsSearch').value);$('pillarsSearch').value=text;
      const chars=[...text],gans=[chars[0],chars[2],chars[4],chars[6]],zhis=[chars[1],chars[3],chars[5],chars[7]];
      const dayGan=gans[2],branchElements=zhis.map(zhi=>zhiElement[zhi]),allElements=[...gans.map(gan=>ganElement[gan]),...branchElements];
      const ganSs=gans.map((gan,index)=>index===2?'일원':LunarUtil.SHI_SHEN[dayGan+gan]);
      const hides=zhis.map(zhi=>LunarUtil.ZHI_HIDE_GAN[zhi]);
      const zhiSs=hides.map(hide=>hide.map(gan=>LunarUtil.SHI_SHEN[dayGan+gan]));
      const stages=zhis.map((zhi,index)=>index===2?'':manualStage(dayGan,zhi));
      const kong=LunarUtil.getXunKong?LunarUtil.getXunKong(dayGan+zhis[2]):'';
      renderPillars(gans,zhis,ganSs,zhiSs,stages,hides,kong,branchElements,['','','',''],false);
      renderScore(allElements,branchElements[1],gans,zhis);
      renderDayMonthRelation(dayGan===undefined?'':ganElement[dayGan],branchElements[1],1,allElements);
      $('fortuneBranches').textContent='생월 정보 필요';
      $('dayunDirection').textContent='원국 직접 입력은 생년월일이 없어 대운을 계산하지 않습니다.';
      $('dayunGrid').innerHTML='<p class="empty">생년월일을 입력하면 대운이 표시됩니다.</p>';
      $('taeseGrid').innerHTML='<p class="empty">생년월일을 입력하면 태세와 월운을 볼 수 있습니다.</p>';currentDaYun=[];currentTaeseYears=[];
      $('timeNotice').textContent='원국 8자 직접 계산 · 날짜 정보가 없어 대운·태세·생월 기준 발복은 계산하지 않습니다. 특수 지지 오행은 기본값으로 표시합니다.';
      $('outName').textContent=$('personName').value.trim()||'원국 직접 입력';
      $('outBirth').textContent=`${gans.map((gan,index)=>gan+zhis[index]).join(' · ')} · 원국 직접 입력`;
      $('report').classList.remove('is-empty');
      $('report').scrollIntoView({behavior:'smooth',block:'start'});
    }catch(error){el.error.textContent=`계산할 수 없습니다: ${error.message||error}`;}
  }

  function renderPillars(gans,zhis,ganSs,zhiSs,stages,hides,kong,branchElements,branchLabels,timeUnknown){
    const rows=[];
    rows.push(`<tr><th>천간</th>${gans.map(x=>td(x,`big ${elementClass[ganElement[x]]||''}`)).join('')}</tr>`);
    rows.push(`<tr><th>지지</th>${zhis.map((x,i)=>td(`${x}${branchLabels[i]?`<small class="period-badge">${branchLabels[i]}</small>`:''}`,`big ${elementClass[branchElements[i]]||''}${i===1?' month-lord':''}`)).join('')}</tr>`);
    rows.push(`<tr><th>오행</th>${gans.map((g,i)=>timeUnknown&&i===3?td(''):td(`${ganElement[g]} · ${branchElements[i]}`)).join('')}</tr>`);
    rows.push(`<tr><th>십성</th>${ganSs.map((x,i)=>td(`${x}<br><small>${Array.isArray(zhiSs[i])?zhiSs[i].join(' · '):zhiSs[i]}</small>`)).join('')}</tr>`);
    rows.push(`<tr><th>12운성</th>${stages.map((x,i)=>td(i===2?'미표시':x)).join('')}</tr>`);
    rows.push(`<tr><th>지장간</th>${hides.map((x,i)=>td((Array.isArray(x)?x:[x]).map((v,j)=>`<span class="${i===1&&j===(Array.isArray(x)?x.length-1:0)?'red':''}">${v}</span>`).join(' · '))).join('')}</tr>`);
    rows.push(`<tr><th>공망</th>${labels.map((_,i)=>td(timeUnknown&&i===3?'':kong)).join('')}</tr>`);
    $('pillarBody').innerHTML=rows.join('');
  }
  function renderScore(elements,monthEl,gans,zhis){
    const totals={木:0,火:0,土:0,金:0,水:0};elements.forEach(e=>{totals[e]+=scoreFor(e,monthEl);});
    $('scoreSummary').innerHTML=`<p>월지 <strong class="red">${zhis[1]}(${monthEl})</strong> 기준 · 여덟 글자 합계</p><small>${gans[0]}${zhis[0]} · ${gans[1]}${zhis[1]} · ${gans[2]}${zhis[2]} · ${gans[3]}${zhis[3]}</small>`;
    $('scoreBars').innerHTML=['木','火','土','金','水'].map(e=>`<div class="score-item"><small>${e}</small><b>${totals[e]}점</b></div>`).join('');
  }
  function renderDayMonthRelation(dayElement,monthElement,birthMonth,allElements){
    const cycle=['木','火','土','金','水'];
    const distance=(cycle.indexOf(monthElement)-cycle.indexOf(dayElement)+5)%5;
    let relation=['비겁','식상','재','관살','인성'][distance];
    if(relation==='관살'){
      const resourceElement=cycle.find(element=>generates[element]===dayElement);
      relation=allElements.includes(resourceElement)?'인성 있는 관살':'인성 없는 관살';
    }
    $('dayMonthRelation').textContent=relation;
    const monthBranches=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    const centerMonth=(birthMonth+5)%12+1;
    const fortuneMonths=[(centerMonth+10)%12+1,centerMonth,centerMonth%12+1];
    const fortuneText=fortuneMonths.map(month=>monthBranches[month%12]).join('·');
    $('fortuneBranches').textContent=`${fortuneText} (${fortuneMonths.join('·')}월) 발복`;
  }
  function renderYun(ec,gender,birthMonth,birthDay){
    const yun=ec.getYun(gender,2);const dayun=yun.getDaYun(9).slice(1);
    currentDaYun=dayun;
    currentBirthMonth=birthMonth;currentBirthDay=birthDay;
    const currentYear=new Date().getFullYear();
    $('dayunDirection').textContent=`${yun.isForward()?'순행':'역행'} · ${yun.getStartYear()}년 ${yun.getStartMonth()}개월 ${yun.getStartDay()}일 시작`;
    $('dayunGrid').innerHTML=dayun.map((d,i)=>{const current=currentYear>=d.getStartYear()&&currentYear<=d.getEndYear();const gz=d.getGanZhi(),gan=gz.charAt(0),zhi=gz.charAt(1);const ganClass=elementClass[ganElement[gan]]||'',zhiClass=elementClass[effectiveZhiElement(zhi,birthMonth,birthDay)]||'';return `<button type="button" class="dayun-card${current?' current':''}" data-dayun="${i}"><span class="age">${d.getStartAge()}세${current?' · 현재':''}</span><span class="gz"><span class="dayun-char ${ganClass}">${gan}</span><span class="dayun-char ${zhiClass}">${zhi}</span></span><span class="years">${d.getStartYear()}–${d.getEndYear()}</span></button>`;}).join('');
    $('taeseGrid').innerHTML='<p class="empty">대운을 선택하면 해당 10년의 태세가 표시됩니다.</p>';
  }
  function handleDaYunClick(event){const card=event.target.closest('[data-dayun]');if(!card)return;const index=Number(card.dataset.dayun),d=currentDaYun[index];if(!d)return;document.querySelectorAll('.dayun-card.selected').forEach(x=>x.classList.remove('selected'));card.classList.add('selected');const years=d.getLiuNian(10);currentTaeseYears=years;$('taeseGrid').innerHTML=`<div class="taese-title"><strong>${d.getGanZhi()} 대운</strong><span>${d.getStartYear()}–${d.getEndYear()} 태세 · 연도를 누르면 월운 표시</span></div><div class="taese-grid">${years.map((y,index)=>{const gz=y.getGanZhi(),gan=gz.charAt(0),zhi=gz.charAt(1),ganClass=elementClass[ganElement[gan]]||'',zhiClass=elementClass[effectiveZhiElement(zhi,currentBirthMonth,currentBirthDay)]||'';return `<button type="button" class="taese-card" data-taese="${index}"><small>${y.getAge()}세 · ${y.getYear()}년</small><strong><span class="${ganClass}">${gan}</span><span class="${zhiClass}">${zhi}</span></strong></button>`;}).join('')}</div><div id="monthGrid" class="month-wrap"><p class="empty">태세 연도를 누르면 해당 연도의 12개월 월운이 표시됩니다.</p></div>`;}
  function handleTaeseClick(event){const card=event.target.closest('[data-taese]');if(!card)return;const year=currentTaeseYears[Number(card.dataset.taese)];if(!year)return;document.querySelectorAll('.taese-card.selected').forEach(x=>x.classList.remove('selected'));card.classList.add('selected');const months=year.getLiuYue();$('monthGrid').innerHTML=`<div class="month-title"><strong>${year.getYear()}년 ${year.getGanZhi()} 태세 월운</strong><span>절기 기준 12개월</span></div><div class="month-grid">${months.map(month=>{const gz=month.getGanZhi(),gan=gz.charAt(0),zhi=gz.charAt(1);return `<div class="month-card"><small>${month.getMonthInChinese()}월</small><strong><span class="${elementClass[ganElement[gan]]||''}">${gan}</span><span class="${elementClass[effectiveZhiElement(zhi,currentBirthMonth,currentBirthDay)]||''}">${zhi}</span></strong></div>`;}).join('')}</div>`;}
  function saveDraft(){try{localStorage.setItem('myeongri-study-draft',JSON.stringify({name:$('personName').value,notes:el.notes.value}));}catch(_){}}
  function restoreDraft(){try{const d=JSON.parse(localStorage.getItem('myeongri-study-draft')||'{}');$('personName').value=d.name||nextDefaultName();el.notes.value=d.notes||'';}catch(_){$('personName').value=nextDefaultName();}}
  function nextDefaultName(){let max=students.length;students.forEach(s=>{const match=String(s.name||'').match(/^사주(\d+)$/);if(match)max=Math.max(max,Number(match[1]));});return `사주${max+1}`;}
  function loadStudents(){try{return JSON.parse(localStorage.getItem('myeongri-class-students-v1')||'[]');}catch(_){return [];}}
  function saveStudents(){try{localStorage.setItem('myeongri-class-students-v1',JSON.stringify(students));}catch(_){el.error.textContent='저장 공간이 부족합니다. 저장목록에서 일부 사주를 삭제한 뒤 다시 시도해 주세요.';}}
  function loadMemos(){try{return JSON.parse(localStorage.getItem('myeongri-study-memos-v1')||'[]');}catch(_){return [];}}
  function saveMemos(){try{localStorage.setItem('myeongri-study-memos-v1',JSON.stringify(memos));}catch(_){el.error.textContent='저장 공간이 부족합니다. 메모를 일부 삭제한 뒤 다시 시도해 주세요.';}}
  function formData(){const data={};fieldIds.forEach(id=>{data[id]=$(id).value;});return data;}
  function applyFormData(data){fieldIds.forEach(id=>{if(data[id]!==undefined)$(id).value=data[id];});const custom=el.region.value==='custom';el.longitude.disabled=!custom;el.leap.disabled=el.calendar.value!=='lunar';toggleTimeInputs();}
  function addPerson(){
    if(!calculate())return;
    const name=$('personName').value.trim()||nextDefaultName();
    $('personName').value=name;$('outName').textContent=name;
    const item={id:Date.now()+'-'+Math.random().toString(36).slice(2,7),name,birth:$('outBirth').textContent,data:formData(),notes:el.notes.value,report:$('report').innerHTML,pillars:currentPillars(),createdAt:new Date().toISOString()};
    students.push(item);saveStudents();renderStudentList();
    $('rosterDetails').open=true;
    el.error.textContent=`${name} 사주를 저장목록에 추가했습니다.`;
    newPerson(false);
  }
  function newPerson(clearMessage=true){
    el.form.reset();$('personName').value=nextDefaultName();el.notes.value='';activeStudentId=null;
    el.longitude.value=el.region.value;el.longitude.disabled=true;el.leap.disabled=true;toggleTimeInputs();
    $('outName').textContent='이름 미입력';$('outBirth').textContent='생년월일을 입력해 주세요';
    $('report').classList.add('is-empty');
    $('timeNotice').textContent='실제 한국시를 자연시로 환산하여 계산합니다.';
    $('pillarBody').innerHTML='<tr><th>천간</th><td colspan="4" rowspan="7" class="empty">계산 결과가 이곳에 표시됩니다.</td></tr><tr><th>지지</th></tr><tr><th>오행</th></tr><tr><th>십성</th></tr><tr><th>12운성</th></tr><tr><th>지장간</th></tr><tr><th>공망</th></tr>';
    $('scoreSummary').innerHTML='<p>월지 오행 <strong>—</strong></p>';$('scoreBars').innerHTML='';$('dayMonthRelation').textContent='—';$('fortuneBranches').textContent='—';$('dayunGrid').innerHTML='<p class="empty">계산 후 대운이 표시됩니다.</p>';$('taeseGrid').innerHTML='<p class="empty">대운을 선택하면 해당 10년의 태세가 표시됩니다.</p>';currentDaYun=[];currentTaeseYears=[];
    if(clearMessage)el.error.textContent='';renderStudentList();
  }
  function renderStudentList(){
    $('studentCount').textContent=`${students.length}명`;
    $('savedNameOptions').innerHTML=[...new Set(students.map(item=>item.name).filter(Boolean))].map(name=>`<option value="${escapeHtml(name)}"></option>`).join('');
    const entries=[...students.map((item,index)=>({type:'saju',item,index,date:item.createdAt?new Date(item.createdAt):null})),...memos.map(item=>({type:'memo',item,date:item.createdAt?new Date(item.createdAt):null}))].sort((a,b)=>(b.date?.getTime()||0)-(a.date?.getTime()||0));
    if(!entries.length){$('studentList').innerHTML='<p class="empty roster-empty">저장된 사주와 메모가 없습니다.</p>';return;}
    const groups=new Map();
    entries.forEach(entry=>{const key=entry.date&&!Number.isNaN(entry.date.getTime())?entry.date.toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'}):'기존 저장';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(entry);});
    $('studentList').innerHTML=[...groups].map(([date,items])=>`<section class="save-date-group"><h3>${date}</h3><div class="save-date-items">${items.map(entry=>{const item=entry.item;if(entry.type==='memo')return `<div class="student-card memo-card${item.id===activeMemoId?' active':''}" role="button" tabindex="0" data-memo="${item.id}"><strong>메모 · ${escapeHtml(item.title||'제목 없음')}</strong><small>${escapeHtml((item.content||'').replace(/\s+/g,' ').slice(0,80)||'내용 없음')}</small><button class="remove" type="button" data-remove-memo="${item.id}">삭제</button></div>`;return `<div class="student-card${item.id===activeStudentId?' active':''}" role="button" tabindex="0" data-id="${item.id}"><strong>${entry.index+1}. ${escapeHtml(item.name)}</strong><small>${escapeHtml(item.birth)}</small><button class="remove" type="button" data-remove="${item.id}">삭제</button></div>`;}).join('')}</div></section>`).join('');
  }
  function handleStudentList(event){
    const removeMemoId=event.target.closest('[data-remove-memo]')?.dataset.removeMemo;
    if(removeMemoId){event.stopPropagation();const target=memos.find(m=>m.id===removeMemoId);if(target&&window.confirm(`'${target.title||'제목 없음'}' 메모를 삭제할까요?`)){memos=memos.filter(m=>m.id!==removeMemoId);if(activeMemoId===removeMemoId)newMemo();saveMemos();renderStudentList();}return;}
    const removeId=event.target.closest('[data-remove]')?.dataset.remove;
    if(removeId){event.stopPropagation();const target=students.find(s=>s.id===removeId);if(target&&window.confirm(`${target.name} 사주를 저장목록에서 삭제할까요?`)){students=students.filter(s=>s.id!==removeId);if(activeStudentId===removeId)activeStudentId=null;saveStudents();renderStudentList();}return;}
    const memoCard=event.target.closest('[data-memo]');
    if(memoCard){const memo=memos.find(m=>m.id===memoCard.dataset.memo);if(!memo)return;activeMemoId=memo.id;$('memoTitle').value=memo.title||'';$('memoContent').value=memo.content||'';$('saveMemo').textContent='메모 수정 저장';$('rosterDetails').open=true;renderStudentList();return;}
    const card=event.target.closest('[data-id]');if(!card)return;const item=students.find(s=>s.id===card.dataset.id);if(!item)return;
    openStudent(item);
  }
  function newMemo(){activeMemoId=null;$('memoTitle').value='';$('memoContent').value='';$('saveMemo').textContent='메모 저장';}
  function saveMemo(){const content=$('memoContent').value.trim(),title=$('memoTitle').value.trim()||'제목 없음';if(!content){el.error.textContent='메모 내용을 입력해 주세요.';$('memoContent').focus();return;}const now=new Date().toISOString();if(activeMemoId){const memo=memos.find(m=>m.id===activeMemoId);if(memo){memo.title=title;memo.content=content;memo.updatedAt=now;}}else{activeMemoId=Date.now()+'-'+Math.random().toString(36).slice(2,7);memos.push({id:activeMemoId,title,content,createdAt:now});}saveMemos();renderStudentList();$('rosterDetails').open=true;el.error.textContent=`'${title}' 메모를 저장했습니다.`;}
  function openStudent(item){
    activeStudentId=item.id;activeMemoId=null;applyFormData(item.data);el.notes.value=item.notes||'';
    if(calculate()){
      renderStudentList();
      el.error.textContent=`${item.name} 사주를 불러왔습니다.`;
      $('report').scrollIntoView({behavior:'smooth',block:'start'});
    }
  }
  function loadStudentByName(){
    const query=$('personName').value.trim();
    if(!query){el.error.textContent='불러올 이름을 입력해 주세요.';$('personName').focus();return;}
    if(!students.length){el.error.textContent='저장된 사주가 없습니다. 먼저 사주를 저장목록에 추가해 주세요.';return;}
    const normalized=query.replace(/\s+/g,'').toLocaleLowerCase('ko-KR');
    const exact=students.filter(item=>String(item.name||'').replace(/\s+/g,'').toLocaleLowerCase('ko-KR')===normalized);
    if(exact.length){openStudent(exact[exact.length-1]);return;}
    const partial=students.filter(item=>String(item.name||'').replace(/\s+/g,'').toLocaleLowerCase('ko-KR').includes(normalized));
    if(partial.length===1){openStudent(partial[0]);return;}
    if(partial.length>1){$('rosterDetails').open=true;el.error.textContent=`비슷한 이름이 ${partial.length}개 있습니다. 저장목록에서 선택하거나 이름을 더 정확히 입력해 주세요.`;return;}
    el.error.textContent=`'${query}' 이름으로 저장된 사주를 찾지 못했습니다.`;
  }
  function loadStudentByPillars(){
    let query='';try{query=normalizePillars($('pillarsSearch').value);$('pillarsSearch').value=query;}catch(error){el.error.textContent=error.message;return;}
    const matches=students.filter(item=>savedPillars(item)===query);
    if(matches.length===1){openStudent(matches[0]);return;}
    if(matches.length>1){$('rosterDetails').open=true;el.error.textContent=`${query} 원국과 일치하는 사주가 ${matches.length}명 있습니다. 저장목록에서 선택해 주세요.`;return;}
    el.error.textContent=`${query} 원국으로 저장된 사주를 찾지 못했습니다.`;
  }
  function updateActiveNotes(){if(!activeStudentId)return;const item=students.find(s=>s.id===activeStudentId);if(item){item.notes=el.notes.value;saveStudents();}}
  function updateActiveRecord(){if(!activeStudentId)return;const item=students.find(s=>s.id===activeStudentId);if(item){item.name=$('personName').value.trim()||item.name;item.birth=$('outBirth').textContent;item.data=formData();item.notes=el.notes.value;item.report=$('report').innerHTML;item.pillars=currentPillars();saveStudents();renderStudentList();}}
  function reportToWordChildren(source,notes,allTaese){
    const {Paragraph,TextRun,Table,TableRow,TableCell,HeadingLevel,AlignmentType,WidthType,BorderStyle,ShadingType,VerticalAlign}=docx;
    const wrap=document.createElement('div');wrap.innerHTML=source;
    const text=selector=>(wrap.querySelector(selector)?.textContent||'').trim();
    const font='Apple SD Gothic Neo';
    const wordTableWidth=10540;
    const borders={top:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'},bottom:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'},left:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'},right:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'},insideHorizontal:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'},insideVertical:{style:BorderStyle.SINGLE,size:4,color:'D9D9D9'}};
    const para=(value,options={})=>new Paragraph({...options,children:[new TextRun({text:String(value||''),font,size:options.fontSize||21,bold:!!options.bold,color:options.color||'182B2A'})]});
    const cell=(value,options={})=>{const lines=Array.isArray(value)?value:[value];return new TableCell({width:options.width?{size:Math.round(wordTableWidth*options.width/100),type:WidthType.DXA}:undefined,verticalAlign:VerticalAlign.CENTER,margins:{top:110,bottom:110,left:90,right:90},shading:options.fill?{fill:options.fill,type:ShadingType.CLEAR}:undefined,children:lines.map((line,index)=>para(line,{alignment:AlignmentType.CENTER,bold:options.bold||index===0,color:options.color,fontSize:(options.fontSizes&&options.fontSizes[index])||options.fontSize||20,spacing:{after:index===lines.length-1?0:35}}))});};
    const table=(rows,columnWidths)=>new Table({width:{size:wordTableWidth,type:WidthType.DXA},columnWidths,borders,rows});
    const children=[
      new Paragraph({heading:HeadingLevel.TITLE,alignment:AlignmentType.CENTER,spacing:{after:80},children:[new TextRun({text:(text('#outName')||'사주')+' 명리학 풀이',font,size:34,bold:true,color:'000000'})]}),
      para(text('#outBirth'),{alignment:AlignmentType.CENTER,bold:true,fontSize:21,spacing:{after:80}}),
      para(text('#timeNotice'),{alignment:AlignmentType.CENTER,color:'52615E',fontSize:18,spacing:{after:180}})
    ];
    const elementColor=element=>element.classList.contains('element-wood')?'24824A':element.classList.contains('element-fire')?'C83D32':element.classList.contains('element-earth')?'C69619':element.classList.contains('element-water')?'2566B1':'111111';
    const pillarRows=[...wrap.querySelectorAll('.pillars tr')].map((tr,rowIndex)=>new TableRow({tableHeader:rowIndex===0,children:[...tr.querySelectorAll('th,td')].map((node,colIndex)=>{const badge=node.querySelector('.period-badge');let main=node.textContent.trim();if(badge){main=main.replace(badge.textContent.trim(),'').trim();}const value=badge?[main,badge.textContent.trim()]:main;return cell(value,{width:colIndex===0?16:21,fill:rowIndex===0?'174F49':colIndex===0?'EEF1EC':'FFFFFF',color:rowIndex===0?'FFFFFF':elementColor(node),bold:rowIndex===0||colIndex===0||node.classList.contains('big'),fontSizes:badge?[30,14]:undefined,fontSize:node.classList.contains('big')?30:18});})}));
    if(pillarRows.length)children.push(table(pillarRows,[1686,2213,2213,2213,2215]));
    const heading=title=>new Paragraph({heading:HeadingLevel.HEADING_2,spacing:{before:220,after:80},children:[new TextRun({text:title,font,size:24,bold:true,color:'000000'})]});
    children.push(heading('일간과 월지의 관계'));
    children.push(table([new TableRow({children:[cell('관계',{width:18,fill:'174F49',color:'FFFFFF',bold:true}),cell(text('#dayMonthRelation'),{width:32,bold:true,fontSize:22}),cell('발복',{width:18,fill:'174F49',color:'FFFFFF',bold:true}),cell(text('#fortuneBranches'),{width:32,bold:true,fontSize:22})]})],[1897,3373,1897,3373]));
    children.push(heading('대운'));
    children.push(para(text('#dayunDirection'),{fontSize:17,color:'52615E'}));
    const dayunCards=[...wrap.querySelectorAll('.dayun-card')];
    if(dayunCards.length){const widths=dayunCards.map((_,i)=>Math.floor(wordTableWidth/dayunCards.length)+(i===dayunCards.length-1?wordTableWidth%dayunCards.length:0));children.push(table([new TableRow({children:dayunCards.map(item=>cell([(item.querySelector('.age')?.textContent||'').trim(),(item.querySelector('.gz')?.textContent||'').trim(),(item.querySelector('.years')?.textContent||'').trim()],{width:100/dayunCards.length,fill:item.classList.contains('current')?'FFF0ED':'FFFFFF',color:item.classList.contains('current')?'C83D32':'182B2A',bold:true,fontSizes:[15,24,14]}))})],widths));}
    const taeseCards=[...wrap.querySelectorAll('.taese-card')];
    if(taeseCards.length&&!(Array.isArray(allTaese)&&allTaese.length)){const widths=taeseCards.map((_,i)=>Math.floor(wordTableWidth/taeseCards.length)+(i===taeseCards.length-1?wordTableWidth%taeseCards.length:0));children.push(heading('선택 대운 태세'));children.push(table([new TableRow({children:taeseCards.map(item=>cell([(item.querySelector('small')?.textContent||'').trim(),(item.querySelector('strong')?.textContent||'').trim()],{width:100/taeseCards.length,fill:'F8FAF7',fontSizes:[13,21],bold:true}))})],widths));}
    if(Array.isArray(allTaese)&&allTaese.length){
      children.push(heading('전체 대운별 10년 태세'));
      allTaese.forEach(group=>{
        children.push(para(`${group.ganZhi} 대운  ${group.startYear}-${group.endYear}`,{bold:true,fontSize:20,spacing:{before:150,after:55}}));
        const widths=group.years.map((_,i)=>Math.floor(wordTableWidth/group.years.length)+(i===group.years.length-1?wordTableWidth%group.years.length:0));
        children.push(table([new TableRow({children:group.years.map(year=>cell([`${year.age}세`,`${year.year}년`,year.ganZhi],{width:100/group.years.length,fill:'F8FAF7',fontSizes:[13,13,21],bold:true}))})],widths));
      });
    }
    children.push(heading('풀이'));
    const noteLines=String(notes||'').split(/\n/);children.push(...noteLines.map(line=>para(line||' ',{fontSize:21,spacing:{after:80}})));
    return children;
  }
  function createWordDocument(sections){
    return new docx.Document({styles:{default:{document:{run:{font:'Apple SD Gothic Neo',size:22,color:'182B2A'},paragraph:{spacing:{line:276,after:80}}}},paragraphStyles:[{id:'Title',name:'Title',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Apple SD Gothic Neo',size:34,bold:true,color:'000000'},paragraph:{spacing:{after:100}}},{id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Apple SD Gothic Neo',size:24,bold:true,color:'000000'},paragraph:{spacing:{before:220,after:80}}}]},sections:sections.map(section=>({properties:{page:{size:{width:12240,height:15840},margin:{top:850,right:850,bottom:850,left:850}}},children:section.children}))});
  }
  async function saveWordBlob(blob,fileName){
    if(window.showSaveFilePicker){
      try{const handle=await window.showSaveFilePicker({suggestedName:fileName,types:[{description:'Microsoft Word 문서',accept:{'application/vnd.openxmlformats-officedocument.wordprocessingml.document':['.docx']}}]});const writable=await handle.createWritable();await writable.write(blob);await writable.close();el.error.textContent=`${fileName} 저장을 완료했습니다.`;return;}catch(err){if(err&&err.name==='AbortError')return;}
    }
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);el.error.textContent=`${fileName} 다운로드를 시작했습니다.`;
  }
  async function exportWord(){
    if(!calculate())return;
    try{const title=($('personName').value.trim()||'사주')+'_명리학_풀이.docx';const documentFile=createWordDocument([{children:reportToWordChildren($('report').innerHTML,el.notes.value)}]);await saveWordBlob(await docx.Packer.toBlob(documentFile),title);}catch(err){el.error.textContent=`Word 저장 중 오류가 발생했습니다: ${err.message||err}`;}
  }
  async function exportPdf(){
    if(!calculate())return;
    const name=$('personName').value.trim()||'사주';
    const clone=$('report').cloneNode(true);
    const notes=clone.querySelector('#notes');
    if(notes){const noteBox=document.createElement('div');noteBox.className='pdf-notes';noteBox.textContent=el.notes.value||' ';notes.replaceWith(noteBox);}
    clone.querySelectorAll('.settings').forEach(node=>node.remove());
    clone.querySelectorAll('.score-panel').forEach(node=>node.remove());
    clone.classList.add('pdf-export-report');
    clone.style.width='680px';clone.style.maxWidth='680px';clone.style.margin='0';clone.style.padding='18px';clone.style.border='0';clone.style.borderRadius='0';clone.style.boxShadow='none';clone.style.background='#fff';
    clone.querySelectorAll('.table-scroll,.dayun-grid,.taese-wrap').forEach(node=>{node.style.overflow='visible';});
    const host=document.createElement('div');host.className='pdf-export-host';host.appendChild(clone);document.body.appendChild(host);
    try{
      const canvas=await html2canvas(clone,{scale:2,useCORS:true,backgroundColor:'#ffffff',windowWidth:720,scrollX:0,scrollY:0,width:clone.scrollWidth,height:clone.scrollHeight});
      const pdf=new jspdf.jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
      const margin=7,pageWidth=210-margin*2,pageHeight=297-margin*2;
      const pagePixelHeight=Math.floor(canvas.width*pageHeight/pageWidth);
      let sourceY=0,pageIndex=0;
      while(sourceY<canvas.height){
        const sliceHeight=Math.min(pagePixelHeight,canvas.height-sourceY);
        const pageCanvas=document.createElement('canvas');pageCanvas.width=canvas.width;pageCanvas.height=sliceHeight;
        const context=pageCanvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,pageCanvas.width,pageCanvas.height);context.drawImage(canvas,0,sourceY,canvas.width,sliceHeight,0,0,canvas.width,sliceHeight);
        if(pageIndex>0)pdf.addPage();
        const renderedHeight=sliceHeight*pageWidth/canvas.width;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg',.98),'JPEG',margin,margin,pageWidth,renderedHeight,undefined,'FAST');
        sourceY+=sliceHeight;pageIndex++;
      }
      pdf.save(`${name}_명리학_풀이.pdf`);
      el.error.textContent=`${name}_명리학_풀이.pdf 다운로드를 시작했습니다.`;
    }catch(err){el.error.textContent=`PDF 저장 중 오류가 발생했습니다: ${err.message||err}`;}
    finally{host.remove();}
  }
  async function exportFullTaeseWord(){
    if(!calculate())return;
    try{
      const allTaese=currentDaYun.map(d=>({ganZhi:d.getGanZhi(),startYear:d.getStartYear(),endYear:d.getEndYear(),years:d.getLiuNian(10).map(y=>({age:y.getAge(),year:y.getYear(),ganZhi:y.getGanZhi()}))}));
      const title=($('personName').value.trim()||'사주')+'_전체대운_태세_데모.docx';
      const documentFile=createWordDocument([{children:reportToWordChildren($('report').innerHTML,el.notes.value,allTaese)}]);
      await saveWordBlob(await docx.Packer.toBlob(documentFile),title);
    }catch(err){el.error.textContent=`전체 태세 Word 저장 중 오류가 발생했습니다: ${err.message||err}`;}
  }
  async function exportAllWord(){
    if(!students.length){el.error.textContent='먼저 사주를 저장목록에 추가해 주세요.';return;}
    try{const sections=students.map(s=>({children:reportToWordChildren(s.report,s.notes)}));const documentFile=createWordDocument(sections);await saveWordBlob(await docx.Packer.toBlob(documentFile),`사주_저장목록_${students.length}명.docx`);}catch(err){el.error.textContent=`전체 Word 저장 중 오류가 발생했습니다: ${err.message||err}`;}
  }
})();
