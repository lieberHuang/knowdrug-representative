const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const icon=name=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORE='knowdrug-video-desk-representative-';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(STORE+key))??fallback;}catch{return fallback;}};
function save(key,value){try{localStorage.setItem(STORE+key,JSON.stringify(value));return true;}catch{toast('当前设备存储空间不足');return false;}}
let published={name:'',photo:'assets/avatar-empty.svg'};
let period=[7,30].includes(read('period',7))?read('period',7):7;
let page='home',params={},doctorSearch='',currentMetric='qa',previewSpeaking=false;
const names={home:'首页',avatar:'我的数字人',videoDetail:'视频详情',shareVideo:'选择聊天',insights:'医生洞察',topic:'医生列表',stats:'使用统计',feature:'使用详情',doctor:'医生洞察详情',knowledge:'知识库问答',agreements:'用户协议',scripts:'选择话术',scriptPreview:'视频预览',generationRecords:'生成记录',modeling:'数字人建模'};
let toastTimer;
let afterSheetClose=null;
function finishSheetAction(){const action=afterSheetClose;afterSheetClose=null;if(action)action();}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2800);}
function formatDate(value){return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
const loginTimeFormat=new Intl.DateTimeFormat('zh-CN',{
 timeZone:'Asia/Shanghai',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'
});
const shanghaiDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const dayStamp=value=>Date.parse(shanghaiDate.format(new Date(value))+'T00:00:00Z');
function dayLabel(day){const date=new Date(dayStamp(Date.now())-day*86400000);return `${date.getUTCMonth()+1}/${date.getUTCDate()}`;}
const sampleLogins=[...new Map(EVENTS.map(event=>[`${event.doctor}:${event.day}`,{...event,type:'login'}])).values()];
function linkedActivity(invitedOnly=false){
 const kinds={login:'login',ask:'qa',play:'video'};
 const today=dayStamp(Date.now());
 const invited=new Set(invitedOnly?RepWorkspace.demoDoctors().filter(doctor=>{
  if(doctor.registrationSource!=='invite'&&doctor.registrationSource)return false;
  const repId=RepWorkspace.currentRepId();
  if(doctor.registrationRepId)return doctor.registrationRepId===repId;
  // Older invitation registrations linked a representative just after account creation.
  const linked=Object.values(doctor.linkedAt||{}).map(at=>Date.parse(at));
  const created=Date.parse(doctor.created);
  const linkedHere=Date.parse(doctor.linkedAt?.[repId]);
  return Math.abs(linkedHere-created)<1000&&linked.filter(at=>Math.abs(at-created)<1000).length===1;
 }).map(doctor=>doctor.id):[]);
 return RepWorkspace.demoEvents().filter(event=>(!invitedOnly||invited.has(event.doctorId))&&kinds[event.type]&&Number.isFinite(Date.parse(event.at))).map(event=>({
  doctor:event.doctorId,type:kinds[event.type],at:event.at,day:(today-dayStamp(event.at))/86400000,
  question:event.type==='ask'?{text:event.question,topic:event.topic}:null
 }));
}
const overviewReferenceEvents=[...sampleLogins,...EVENTS];
const overviewReferenceBadge='<span class="rep-reference-badge">参考数据</span>';
function projectOverview(){
 const activity=linkedActivity(true);
 const reference=activity.length===0;
 return {reference,events:(reference?overviewReferenceEvents:activity).filter(withinPeriod)};
}
function doctorActivity(){
 return [...EVENTS,...sampleLogins,...linkedActivity()];
}
function withinPeriod(event){return event.day>=0&&event.day<period;}
function eventsFor(doctor=null,type=null){
 return doctorActivity().filter(event=>withinPeriod(event)&&(!doctor||event.doctor===doctor)&&(!type||event.type===type));
}
function typeCount(events,type){return events.filter(e=>e.type===type).length;}
function countDoctors(events){return new Set(events.map(e=>e.doctor)).size;}
function insightTopic(event){
 if(event.type==='qa')return VideoDesk.drugNameText(event.question?.topic||event.topic||'胸腺法新问答');
 return {video:'数字人观看',guides:'相关指南'}[event.type]||'';
}
function topTopics(events){
 const counts=new Map();
 for(const event of events){
  const topic=insightTopic(event);
  if(topic)counts.set(topic,(counts.get(topic)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));
}
function focusRankings(){
 const doctors=new Map(insightDoctors().map(doctor=>[doctor.id,doctor]));
 const topics=new Map();
 for(const event of eventsFor()){
  const topic=insightTopic(event);
  if(!topic||!doctors.has(event.doctor))continue;
  if(!topics.has(topic))topics.set(topic,new Map());
  const counts=topics.get(topic);
  counts.set(event.doctor,(counts.get(event.doctor)||0)+1);
 }
 return [...topics].map(([topic,counts])=>{
  const rows=[...counts].map(([id,count])=>({doctor:doctors.get(id),count}))
   .sort((a,b)=>b.count-a.count||doctorUserId(a.doctor).localeCompare(doctorUserId(b.doctor)));
  return {topic,rows,total:rows.reduce((sum,row)=>sum+row.count,0)};
 }).sort((a,b)=>b.total-a.total||a.topic.localeCompare(b.topic,'zh-CN'));
}
function doctorFocus(){
 const topics=focusRankings().slice(0,5);
 return `<section class="panel rep-doctor-focus" aria-labelledby="rep-doctor-focus-title">
  <div class="section-head"><h2 id="rep-doctor-focus-title">医生关注重点</h2></div>
  ${topics.length?`<ol class="rep-focus-list">${topics.map(({topic,total},index)=>`<li>
   <a href="${esc(routeUrl('topic',topic))}" class="rep-focus-row" data-topic="${esc(topic)}">
    <span class="rep-focus-rank" aria-hidden="true">${index+1}</span><span class="rep-focus-name">${esc(topic)}</span>
    <span class="rep-focus-count">${total} 次</span>${icon('chevron')}
   </a></li>`).join('')}</ol>`:'<p class="rep-focus-empty">暂无洞察词条</p>'}
 </section>`;
}
function latestLogin(doctorId){
 const logins=[
  ...sampleLogins.filter(event=>event.doctor===doctorId),
  ...RepWorkspace.demoEvents().filter(event=>event.doctorId===doctorId&&event.type==='login')
 ];
 const latest=logins.reduce((maximum,event)=>Math.max(maximum,Date.parse(event.at)||0),0);
 return latest?new Date(latest).toISOString():'';
}
function periodControl(){return `<div class="period-switch" role="group" aria-label="统计周期"><button data-period="7" class="${period===7?'active':''}" aria-pressed="${period===7}">近7天</button><button data-period="30" class="${period===30?'active':''}" aria-pressed="${period===30}">近30天</button></div>`;}
function metricPanel(events,{home=false}={}){
 const doctors=home?events.filter(event=>event.type==='login'):events;
 const usageMetrics=[...MODULES,{id:'video',name:'数字人观看',icon:'play'}].map(({id,name,icon})=>
  home&&id==='guides'
   ? {label:'新注册医生',icon:'clock',count:insightDoctors().length,unit:'位',target:'data-page="insights"'}
   : {label:name,icon,count:typeCount(events,id),unit:'次',target:`data-feature="${id}"`});
 const metrics=[
  {label:'活跃医生',icon:'person',count:countDoctors(doctors),unit:'位',target:'data-page="insights"'},
  ...usageMetrics
 ];
 return `<div class="metrics-panel">${metrics.map(metric=>`<button type="button" class="metric" ${metric.target}>
  <span class="metric-label">${icon(metric.icon)}${metric.label}</span>
  <span class="metric-value">${metric.count}<span>${metric.unit}</span></span>
 </button>`).join('')}</div>`;
}
function moduleRows(events,onlyClinical=false){const items=onlyClinical?MODULES.filter(m=>m.id!=='qa'):MODULES;const max=Math.max(1,...items.map(m=>typeCount(events,m.id)));return items.map(m=>{const total=typeCount(events,m.id);const doctors=countDoctors(events.filter(e=>e.type===m.id));return `<button class="module-row" data-feature="${m.id}"><span class="module-icon">${icon(m.icon)}</span><div><h3>${m.name}</h3><div class="module-bar"><i style="width:${total/max*100}%"></i></div></div><strong>${total}</strong><span class="chevron">›</span></button>`;}).join('');}
function photo(profile,cls='',alt='数字人形象'){return `<img class="${cls}" src="${esc(profile.photo)}" alt="${esc(alt)}">`;}
function home(){
 const {events}=projectOverview();
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'numeric',hour12:false}).format(new Date()));
 const greeting=hour<11?'上午好':hour<14?'中午好':'晚上好';
 return `<div class="greeting"><h1>${published.name?`<span class="rep-greeting-name">${esc(published.name)}</span>，${greeting} ~`:'欢迎使用知药'}</h1></div>
  <section class="portrait-card"><img class="portrait" src="${esc(published.photo)}" alt="${esc(published.name)}的数字人"><div class="portrait-info">
   <h2>我的数字人</h2>
   <button class="text-btn" data-page="avatar">查看详情 ${icon('chevron')}</button>
  </div></section>
  <section class="rep-overview" aria-labelledby="rep-overview-title"><div class="section-head"><h2 id="rep-overview-title">项目概览</h2>${periodControl()}</div>${metricPanel(events,{home:true})}</section>
  ${doctorFocus()}
  ${RepWorkspace.homeVideos()}`;
}
function doctorAccounts(){
 const fixtures=DOCTORS.map((doctor,index)=>({...doctor,created:new Date(Date.now()-(index+1)*86400000).toISOString()}));
 const linked=RepWorkspace.demoDoctors().map(doctor=>({...doctor,name:doctor.id}));
 return [...linked,...fixtures];
}
function insightDoctors(){
 const now=Date.now(),today=dayStamp(now);
 return doctorAccounts().filter(doctor=>{
  const registered=Date.parse(doctor.created);
  return registered<=now&&withinPeriod({day:(today-dayStamp(registered))/86400000});
 }).sort((a,b)=>Date.parse(b.created)-Date.parse(a.created));
}
const doctorUserId=doctor=>doctor.userId||doctor.id;
function doctorCardHeading(doctor,label){
 const sampleIndex=DOCTORS.findIndex(item=>item.id===doctor.id);
 const avatarIndex=sampleIndex>=0?sampleIndex:Array.from(doctor.id).reduce((index,character)=>(index*31+character.codePointAt(0))%9,0);
 const affiliation=doctor.hospital&&doctor.department?`（${doctor.hospital} ${doctor.department}）`:'';
 return `<div class="doctor-card-top">
  <span class="rw-insight-avatar rw-avatar-sprite" style="--rw-avatar-position:${RepWorkspace.avatarPosition(avatarIndex)}" aria-hidden="true"></span>
  <div class="rw-insight-identity"><h3>${esc(label)}${affiliation?`<span class="rw-insight-affiliation">${esc(affiliation)}</span>`:''}</h3><div class="doctor-meta">注册于 <time datetime="${esc(doctor.created)}">${esc(formatDate(doctor.created))}</time></div></div>
 </div>`;
}
function doctorLogin(doctorId){
 const login=latestLogin(doctorId);
 return `<div class="rw-insight-login"><span>最近登录</span>${login?`<time datetime="${login}">${esc(loginTimeFormat.format(new Date(login)))}</time>`:'<span>暂无记录</span>'}</div>`;
}
function insightTerms(topics){
 return topics.length?`<ul class="rw-insight-topic-list">${topics.map(([topic,count])=>`<li class="tag">${esc(topic)} <span>${count} 次</span></li>`).join('')}</ul>`:'<span>暂无词条</span>';
}
function doctorCard(doctor,focus=null){
 const note=RepWorkspace.doctorNote(doctor.id), activity=eventsFor(doctor.id);
 const label=note||doctorUserId(doctor);
 const questions=typeCount(activity,'qa');
 const topics=focus?[[focus.topic,focus.count]]:topTopics(activity);
 return `<article class="doctor-card rw-insight-card">
  <a href="${esc(routeUrl('doctor',doctor.id))}" class="rw-insight-open" data-doctor="${esc(doctor.id)}" aria-label="查看${esc(label)}的洞察详情">
   ${doctorCardHeading(doctor,label)}
   ${doctorLogin(doctor.id)}
   <div class="rw-insight-topics"><span>洞察词条</span>${insightTerms(topics)}</div>
   <span class="rw-insight-chevron" aria-hidden="true">查看详情 ${icon('chevron')}</span>
  </a>
  <div class="rw-insight-foot"><span class="qa-count">${questions} 次提问</span><button class="text-btn" type="button" data-edit-doctor-note="${esc(doctor.id)}">${note?'修改备注':'添加备注'}</button></div>
 </article>`;
}
function insights(){
 return `<div class="page-toolbar rw-insight-period">${periodControl()}</div><label class="search-field">${icon('search')}<input id="doctor-search" type="search" placeholder="按备注或用户 ID 搜索" value="${esc(doctorSearch)}" aria-label="按备注或用户 ID 搜索"></label><div id="doctor-list">${doctorList()}</div>`;
}
function doctorList(){
 const term=doctorSearch.toLowerCase();
 const list=insightDoctors().filter(doctor=>doctorUserId(doctor).toLowerCase().includes(term)||RepWorkspace.doctorNote(doctor.id).toLowerCase().includes(term));
 return list.length?list.map(doctor=>doctorCard(doctor)).join(''):`<div class="empty">${icon('search')}暂无匹配的医生</div>`;
}
function focusTopicDetail(){
 const topic=params.topic;
 const result=focusRankings().find(item=>item.topic===topic);
 return `<section class="panel rep-topic-summary" aria-labelledby="rep-topic-title">
  <div class="section-head"><h2 id="rep-topic-title">${esc(topic)}</h2>${periodControl()}</div>
  <p>${result?.rows.length||0} 位医生 · ${result?.total||0} 次触发</p>
 </section>
 <div class="rep-topic-doctors">${result?result.rows.map(({doctor,count})=>doctorCard(doctor,{topic,count})).join(''):'<p class="empty">暂无触发该词条的医生</p>'}</div>`;
}
function editDoctorNote(id){
 openSheet('医生备注',`<label class="sr-only" for="doctor-note">备注（最多 12 字）</label><textarea class="rw-input" id="doctor-note" rows="2" maxlength="12" placeholder="请输入备注内容（最多12字）">${esc(RepWorkspace.doctorNote(id))}</textarea><button type="button" class="primary-button full" data-save-doctor-note="${esc(id)}">保存备注</button>`,'note');
}
function doctorDetail(){
 const doctor=doctorAccounts().find(item=>item.id===params.id);
 if(!doctor)return `<section class="panel rw-card"><h2>暂无此医生账号</h2><button type="button" class="text-btn" data-page="insights">返回医生洞察</button></section>`;
 const activity=doctorActivity().filter(event=>event.doctor===doctor.id);
 const current=activity.filter(withinPeriod);
 const records=activity.filter(event=>event.type==='qa').sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const questions=typeCount(current,'qa'), plays=typeCount(current,'video');
 const logins=typeCount(current,'login'), topics=topTopics(current);
 const questionMarkup=records.map(record=>`<li>
  <p class="rw-question-text">${esc(VideoDesk.drugNameText(record.question?.text||'该条提问未保存正文'))}</p>
  <div class="rw-question-meta">${record.question?.topic?`<span class="tag">${esc(VideoDesk.drugNameText(record.question.topic))}</span>`:''}
   <time datetime="${esc(record.at)}">${esc(loginTimeFormat.format(new Date(record.at)))}</time>
  </div>
 </li>`).join('');
 return `<section class="panel rw-card rw-doctor-analysis" aria-labelledby="doctor-analysis-title">
  ${doctorCardHeading(doctor,RepWorkspace.doctorNote(doctor.id)||doctorUserId(doctor))}
  <div class="rw-doctor-section-head"><h2 id="doctor-analysis-title">洞察分析</h2><span>近 ${period} 天</span></div>
  <dl class="rw-doctor-metrics">
   <div><dt>提问次数</dt><dd>${questions}</dd></div><div><dt>视频播放</dt><dd>${plays}</dd></div><div><dt>登录次数</dt><dd>${logins}</dd></div>
  </dl>
  ${doctorLogin(doctor.id)}
  <div class="rw-insight-topics"><span>洞察词条</span>${insightTerms(topics)}</div>
 </section>
 <section class="panel rw-card rw-doctor-questions" aria-labelledby="doctor-questions-title">
  <div class="rw-doctor-section-head"><h2 id="doctor-questions-title">提问记录</h2><span>${records.length} 条</span></div>
  ${questionMarkup?`<ol class="rw-doctor-question-list">${questionMarkup}</ol>`:'<p class="rw-question-empty">暂无提问记录</p>'}
 </section>`;
}
function chartData(events,type){const count=(older,newer)=>events.filter(e=>e.type===type&&e.day<=older&&e.day>=newer).length;return period===7?Array.from({length:7},(_,i)=>({label:dayLabel(6-i),full:dayLabel(6-i),count:count(6-i,6-i)})):Array.from({length:6},(_,i)=>{const older=29-i*5;return {label:dayLabel(older),full:dayLabel(older)+'–'+dayLabel(older-4),count:count(older,older-4)};});}
function chartHTML(events,type,id='trend'){
 const points=chartData(events,type),last=points.at(-1);
 const max=Math.max(1,...points.map(point=>point.count));
 const step=Math.ceil(max/4);
 const label=point=>`${point.full}（${point.count} 次）`;
 return `<div class="chart-value" id="${id}-value" aria-live="polite">${label(last)}</div>
  <div class="rep-trend"><div class="rep-trend-scale" aria-hidden="true">${[4,3,2,1,0].map(tick=>`<span>${tick*step}次</span>`).join('')}</div>
  <div class="chart" aria-label="功能使用趋势">${points.map((point,index)=>`<button class="chart-column ${index===points.length-1?'selected':''}" style="--bar:${point.count/(step*4)*100}%" data-chart="${id}" data-chart-label="${label(point)}" aria-label="${label(point)}"><span class="bar-track"><i></i></span><small>${point.label}</small></button>`).join('')}</div></div>`;
}
function stats(){const events=eventsFor();return `<div class="page-toolbar"><h2>数据总览</h2><button class="text-btn" id="export-stats">${icon('download')}导出</button></div><div class="page-toolbar"><span class="status-badge">${period===7?'近7天':'近30天'}</span>${periodControl()}</div>${metricPanel(events)}<div class="section-head"><h2>使用趋势</h2></div><section class="panel"><div class="stat-heading"><h3>${[...MODULES,{id:'video',name:'数字人观看'}].find(m=>m.id===currentMetric).name}</h3><select id="trend-metric" aria-label="选择趋势指标">${[...MODULES,{id:'video',name:'数字人观看'}].map(m=>`<option value="${m.id}" ${m.id===currentMetric?'selected':''}>${m.name}</option>`).join('')}</select></div>${chartHTML(events,currentMetric)}</section><div class="section-head"><h2>功能明细</h2></div><section class="panel">${moduleRows(events)}<button class="module-row" data-feature="video"><span class="module-icon">${icon('play')}</span><div><h3>数字人观看</h3><div class="module-bar"><i style="width:100%"></i></div></div><strong>${typeCount(events,'video')}</strong><span class="chevron">›</span></button></section>`;}
function render(){
 const workspace=RepWorkspace.render(page,params);
 const view={home,insights,topic:focusTopicDetail,stats,doctor:doctorDetail,feature:featureDetail}[page];
 $('#main').innerHTML=workspace??view();
 if(page==='videoDetail'||page==='scriptPreview')RepWorkspace.mountVideoPlayer();
 $('#screen-title').textContent=page==='feature'?featureName(params.type):names[page];
 $('#back').setAttribute('aria-label',page==='shareVideo'?'关闭':'返回');
 $('#profile img').src=published.photo;$('#profile img').alt=published.name;
}
function renderKeepScroll(){
 const y=scrollY,chatScroll=$('#rw-chat-scroll')?.scrollTop;
 render();
 if(chatScroll!==undefined){
  const chat=$('#rw-chat-scroll');
  if(chat)chat.scrollTop=chatScroll;
 }else window.scrollTo({top:y,behavior:'instant'});
}
function routeUrl(target,value){
 const url=new URL(location.href);
 url.searchParams.delete('doctor');
 url.searchParams.delete('topic');
 if(value&&['doctor','topic'].includes(target))url.searchParams.set(target,value);
 return url.href;
}
function navigate(target,newParams={},fromHistory=false,replace=false){
 if(!names[target])target='home';
 stopSpeech();page=target;params=newParams;document.body.dataset.page=page;
 MobileCompat.measure();
 const selected=['videoDetail','scripts','scriptPreview','modeling'].includes(page)?'avatar':page==='doctor'?'insights':page;
 $$('.tab').forEach(button=>{const on=button.dataset.page===selected;button.classList.toggle('active',on);button.setAttribute('aria-current',on?'page':'false');});
 if(!fromHistory)history[replace?'replaceState':'pushState']({page,params},'',routeUrl(page,page==='doctor'?params.id:params.topic));
 render();window.scrollTo({top:0,behavior:'instant'});
}
history.scrollRestoration='manual';
const entryParams=new URL(location.href).searchParams;
const initialDoctor=entryParams.get('doctor');
const initialTopic=VideoDesk.drugNameText(entryParams.get('topic'));
if(!initialDoctor&&!initialTopic)history.replaceState({page:'home',params:{}},'');
window.addEventListener('popstate',event=>{
 const state=event.state||{page:'home',params:{}};
 if($('#sheet').open&&!state.sheet)$('#sheet').close();
 if(state.sheet&&!$('#sheet').open){$('#sheet').showModal();focusSheetContent();}
 if(state.page!==page||JSON.stringify(state.params||{})!==JSON.stringify(params))navigate(state.page,state.params||{},true);
 if(!state.sheet)finishSheetAction();
});
$('#back').onclick=()=>{
 if(page==='videoDetail')navigate('avatar');
 else if(page==='doctor'&&!params.fromList)navigate('insights',{},false,true);
 else if(page==='topic'&&!params.fromHome)navigate('home',{},false,true);
 else history.back();
};
$('#brand').onclick=e=>{e.preventDefault();navigate('home');};
function focusSheetContent(){
 const title=$('#sheet-title');
 const target=title.getClientRects().length?title:$('#sheet-body');
 target.focus({preventScroll:true});
}
function openSheet(title,body,variant=''){
 stopSpeech();$('#rw-library-video')?.pause();
 const sheet=$('#sheet');sheet.dataset.variant=variant;
 $('#sheet-title').textContent=title;$('#sheet-body').innerHTML=body;
 if(!sheet.open){history.pushState({page,params,sheet:true},'');sheet.showModal();}
 focusSheetContent();
}
$('#close-sheet').onclick=()=>$('#sheet').close();
$('#sheet').addEventListener('close',()=>{if(history.state?.sheet)history.back();else finishSheetAction();});
$('#sheet').addEventListener('click',e=>{if(e.target===$('#sheet')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
let touchStart=null;$('#sheet').addEventListener('touchstart',e=>{touchStart=$('#sheet').scrollTop<=0?e.touches[0].clientY:null;},{passive:true});$('#sheet').addEventListener('touchend',e=>{if(touchStart!==null&&e.changedTouches[0].clientY-touchStart>90)$('#sheet').close();touchStart=null;},{passive:true});
function openProfile(){openSheet('我的',RepWorkspace.myMarkup(),'profile');}
$('#profile').onclick=openProfile;
$('#knowledge-menu').onclick=openProfile;

const featureName=type=>MODULES.find(module=>module.id===type)?.name||'数字人观看';
function featureDetail(){
 const {type,source,doctorId}=params;
 const overview=source==='home'?projectOverview():null;
 const all=overview?overview.events.filter(event=>event.type===type):eventsFor(doctorId,type);
 const ranked=doctorAccounts().map(doctor=>({doctor,count:all.filter(event=>event.doctor===doctor.id).length})).filter(row=>row.count).sort((a,b)=>b.count-a.count);
 return `<section class="panel rep-feature-card"><div class="rep-data-heading"><h2>${featureName(type)}</h2>${overview?.reference?overviewReferenceBadge:''}</div>
  <div class="feature-detail-metrics"><div><span class="detail-label">使用次数</span><div class="detail-number">${all.length} <small>次</small></div></div><div><span class="detail-label">使用医生</span><div class="detail-number">${countDoctors(all)} <small>位</small></div></div></div>
  ${chartHTML(all,type,'feature')}<h3>医生使用排名</h3>
  ${ranked.length?ranked.map(({doctor,count})=>`<div class="rank-row"><span>${esc(doctor.name)}</span><strong>${count} 次</strong></div>`).join(''):'<p class="rep-feature-empty">暂无使用记录</p>'}</section>`;
}
function stopSpeech(){if(window.speechSynthesis)window.speechSynthesis.cancel();previewSpeaking=false;const button=$('#preview-play');if(button)button.innerHTML=`${icon('play')}播放介绍`;}
function exportStats(){const events=eventsFor();const rows=[['统计周期',`近${period}天`],['指标','次数','使用医生数'],...MODULES.map(m=>[m.name,typeCount(events,m.id),countDoctors(events.filter(e=>e.type===m.id))]),['数字人观看',typeCount(events,'video'),countDoctors(events.filter(e=>e.type==='video'))]];const csv='\ufeff'+rows.map(row=>row.map(cell=>'"'+String(cell).replace(/"/g,'""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`knowdrug-代表端-近${period}天.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('统计报表已导出');}
document.addEventListener('click',event=>{
 const target=event.target.closest('button,a');if(!target)return;
 if(target.dataset.editDoctorNote){editDoctorNote(target.dataset.editDoctorNote);return;}
 if(target.dataset.saveDoctorNote){
  const note=$('#doctor-note').value.trim(), id=target.dataset.saveDoctorNote, repId=RepWorkspace.currentRepId();
  if(note.length>12){toast('备注最多 12 字');return;}
  SaishengDemo.update('notes',{},notes=>({...notes,[repId]:{...notes[repId],[id]:note}}));
  $('#sheet').close();renderKeepScroll();toast('备注已保存');return;
 }
 if(target.dataset.page){if(target.dataset.page==='insights')doctorSearch='';navigate(target.dataset.page);return;}
 if(target.dataset.period){period=Number(target.dataset.period);save('period',period);renderKeepScroll();return;}
 if(target.dataset.feature){navigate('feature',{type:target.dataset.feature,source:page,doctorId:page==='doctor'?params.id:null});return;}
 if(target.dataset.doctor||target.dataset.topic){
  if(target.tagName==='A'&&(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey))return;
  event.preventDefault();
  if(target.dataset.topic)navigate('topic',{topic:target.dataset.topic,fromHome:true});
  else navigate('doctor',{id:target.dataset.doctor,fromList:['insights','topic'].includes(page)});
  return;
 }
 if(target.dataset.chart){const root=target.closest('.panel')||$('#sheet-body');$$(`[data-chart="${target.dataset.chart}"]`,root).forEach(b=>b.classList.toggle('selected',b===target));$('#'+target.dataset.chart+'-value',root).textContent=target.dataset.chartLabel;return;}
 switch(target.id){
  case 'export-stats':exportStats();break;
 }
});
document.addEventListener('input',event=>{
 const el=event.target;
 if(el.id==='doctor-search'){doctorSearch=el.value.trim();$('#doctor-list').innerHTML=doctorList();}

});
document.addEventListener('change',event=>{
 if(event.target.id==='trend-metric'){currentMetric=event.target.value;renderKeepScroll();}

});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSpeech();});
VideoDesk.ready.then(()=>{
 RepWorkspace.init({profile:()=>published,back:()=>history.back(),go:(target,paramsOrReplace=false)=>navigate(target,typeof paramsOrReplace==='object'?paramsOrReplace:{},false,paramsOrReplace===true),refresh:()=>renderKeepScroll(),toast,modal:openSheet,closeThen:action=>{if($('#sheet').open){afterSheetClose=action;$('#sheet').close();}else action();},updateProfile:p=>{published={...published,name:p.name,photo:p.photo};$('#profile img').src=p.photo;$('#profile img').alt=p.name;}});
 if(initialDoctor)navigate('doctor',{id:initialDoctor},false,true);
 else if(initialTopic)navigate('topic',{topic:initialTopic},false,true);
 else render();
});
