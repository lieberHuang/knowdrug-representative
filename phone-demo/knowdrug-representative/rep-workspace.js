/* Representative access to completed videos, account insights and KnowDrug. */
const RepWorkspace=(()=>{
 const e=RepLocal.escape;
 const authKey='direct-representative-session';
 let host, profile=null, activeRoute='home', libraryVideoId='', inviteVideoId='', videoFilter='all', homeVideoPage=1;
 let query='', expertKey='drug', expertChats={drug:[],insurance:[],compliance:[]}, expertDrafts={drug:'',insurance:'',compliance:''};
 const chatControllers=new Map(), expertPending=new Set(), expertStreaming=new Map(), expertThinking=new Map();
 let chatEpoch=0;

 const fullDate=at=>new Date(at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
 const button=(action,text,secondary=false)=>`<button type="button" class="${secondary?'secondary-button':'primary-button'}" data-rw="${action}">${text}</button>`;
 const currentRepId=()=>profile?.id||'';
 const demoEvents=()=>currentRepId()?SaishengDemo.read('events',[]).filter(event=>event.repId===currentRepId()):[];
 const demoDoctors=()=>currentRepId()?Object.values(SaishengDemo.read('doctors',{})).filter(doctor=>doctor.reps.includes(currentRepId())):[];
 const doctorNote=id=>SaishengDemo.read('notes',{})[currentRepId()]?.[id]||'';
 const orderedVideos=()=>profile?VideoDesk.videos(profile.id):[];
 const selectedVideo=()=>orderedVideos().find(record=>record.id===libraryVideoId);
 const videoTitle=record=>record.title;
 const videoTag=record=>record.type==='interaction'?'情景互动':'单人视频';
 const videoSource=record=>record.clip.src;
 const videoFallback=record=>record.clip.fallbackSrc||'';
 const videoPoster=record=>record.clip.poster;
 function videoReach(record){
  const invited=Object.values(SaishengDemo.read('invitations',{}))
   .filter(invite=>invite.videoId===record.id&&invite.repId===profile.id&&invite.doctorId);
  const rows=new Map(invited.map(({doctorId})=>[doctorId,{doctorId,plays:0,completions:0}]));
  const durations=new Map(), playbacks=new Set();
  for(const event of demoEvents().filter(item=>item.videoId===record.id)){
   if(!['play','complete','watch'].includes(event.type))continue;
   const row=rows.get(event.doctorId)||{doctorId:event.doctorId,plays:0,completions:0};
   if(event.type==='play'){row.plays++;if(event.playbackId)playbacks.add(event.playbackId);}
   if(event.type==='complete')row.completions++;
   if(event.type==='watch'&&event.playbackId&&Number.isFinite(event.seconds))durations.set(event.playbackId,Math.max(durations.get(event.playbackId)||0,event.seconds));
   rows.set(event.doctorId,row);
  }
  const doctors=[...rows.values()];
  const seconds=[...durations.values()].reduce((sum,value)=>sum+value,0);
  return {doctors,plays:doctors.reduce((sum,row)=>sum+row.plays,0),completed:doctors.reduce((sum,row)=>sum+row.completions,0),average:playbacks.size?Math.round(seconds/playbacks.size):0};
 }
 function videoStatsMarkup(record){
  const stats=videoReach(record);
  return `<div class="rw-video-metrics"><div><strong>${stats.plays}</strong><span>播放次数</span></div><div><strong>${stats.completed}</strong><span>完播次数</span></div><div><strong>${stats.average} 秒</strong><span>平均播放时长</span></div></div>`;
 }

 function videoDoctorsMarkup(record){
  const accounts=new Map(demoDoctors().map(doctor=>[doctor.id,doctor]));
  const viewers=videoReach(record).doctors;
  if(!viewers.length)return '<p class="rw-empty">暂无邀请注册账号</p>';
  return `<ul class="rw-viewer-list">${viewers.map(row=>{
   const account=accounts.get(row.doctorId);
   const created=account?.created;
   return `<li data-video-doctor="${e(row.doctorId)}">
    <div class="rw-viewer-heading"><strong>${e(account?.phone || account?.mobile || '手机号未提供')}</strong><span class="rw-watch-status ${row.completions?'':'pending'}">${row.completions?'已看完':'未看完'}</span></div>
    <dl><div><dt>备注</dt><dd>${e(doctorNote(row.doctorId)||'—')}</dd></div><div><dt>注册时间</dt><dd>${created?`<time datetime="${e(created)}">${fullDate(created)}</time>`:'—'}</dd></div><div><dt>播放次数</dt><dd>${row.plays} 次</dd></div></dl>
   </li>`;
  }).join('')}</ul>`;
 }
 function videoPreview(record){
  return `<video id="rw-library-video" class="rw-video rw-template-video" controls controlslist="nodownload" playsinline preload="metadata" poster="${e(videoPoster(record))}" src="${e(videoSource(record))}" data-fallback-src="${e(videoFallback(record))}" aria-label="${e(videoTitle(record))}"></video>
   <div class="rw-player-options">
    <label>倍速 <select id="rw-playback-rate" class="rw-input">${[0.5,1,1.25,1.5,2].map(rate=>`<option value="${rate}" ${rate===1?'selected':''}>${rate}×</option>`).join('')}</select></label>
    <label>音量 <input id="rw-playback-volume" type="range" min="0" max="1" step="0.05" value="1"></label>
    <button type="button" class="text-btn" data-rw="video-fullscreen">全屏</button>
   </div>`;
 }
 function richScript(script){
  const text=String(script||'').trim();
  const inline=line=>e(line).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
  return text.split(/\r?\n\s*\r?\n/).filter(Boolean).map(block=>{
   const lines=block.split(/\r?\n/);
   if(lines.every(line=>/^[-*] /.test(line)))return `<ul>${lines.map(line=>`<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
   return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('');
 }
 function videoCardStats(record){
  const stats=videoReach(record);
  return `<div class="rw-video-card-stats" aria-label="播放情况">
   <span><strong>${stats.plays}</strong><small>播放次数</small></span>
   <span><strong>${stats.completed}</strong><small>完播次数</small></span>
   <span><strong>${stats.average} 秒</strong><small>平均播放时长</small></span>
  </div>`;
 }
 function videoCardHeading(record, inLibrary=false){
  const title=videoTitle(record);
  return `<button class="rw-video-row" type="button" data-rw-select="${e(record.id)}" aria-label="查看${e(title)}详情">
   <img src="${e(videoPoster(record))}" alt="" loading="lazy">
   <span class="rw-video-row-copy">
    <strong>${e(title)}</strong>
    <span class="rw-video-row-meta"><time datetime="${e(record.at)}">${fullDate(record.at)}</time><b class="rw-video-kind">${e(videoTag(record))}</b>${inLibrary?'<b class="rw-video-status">已生成</b>':''}</span>
    ${inLibrary?`<span class="rw-video-row-brief">${e(record.description||title)}</span>`:''}
   </span>
   ${inLibrary?'<span class="rw-row-chevron" aria-hidden="true">›</span>':''}
  </button>`;
 }
 function homeVideos(){
  const list=orderedVideos();
  const pageSize=5,totalPages=Math.max(1,Math.ceil(list.length/pageSize));
  homeVideoPage=Math.min(homeVideoPage,totalPages);
  const start=(homeVideoPage-1)*pageSize;
  const cards=list.slice(start,start+pageSize).map(record=>`<article class="rw-video-list-item rw-home-video-card">
   ${videoCardHeading(record)}
   <button type="button" class="rw-home-share" data-rw-share-video="${e(record.id)}" aria-label="分享${e(videoTitle(record))}"><svg aria-hidden="true"><use href="#i-share"/></svg><span>分享</span></button>
  </article>`).join('');
  return `<section class="rw-home-videos" aria-labelledby="rw-home-videos-title">
   <div class="section-head"><h2 id="rw-home-videos-title">我的视频</h2></div>
   ${cards?`<div class="rw-video-list">${cards}</div>`:`<div class="panel rw-home-video-empty"><p>暂无已下发的视频</p></div>`}
   ${totalPages>1?`<nav class="rw-home-pagination" aria-label="视频列表分页"><button type="button" class="secondary-button" data-home-video-page="${homeVideoPage-1}" ${homeVideoPage===1?'disabled':''}>上一页</button><span aria-live="polite">第 ${homeVideoPage} / ${totalPages} 页</span><button type="button" class="secondary-button" data-home-video-page="${homeVideoPage+1}" ${homeVideoPage===totalPages?'disabled':''}>下一页</button></nav>`:''}
  </section>`;
 }
 function videoDetail(){
  const current=selectedVideo();if(!current)return `<section class="panel rw-card"><h2>视频不存在</h2>${button('avatar','返回我的数字人')}</section>`;
  return `<section class="panel rw-card rw-library-card rw-video-detail-media">
    ${videoPreview(current)}
    ${current.type==='interaction'?`<p class="rw-video-filing">备案号：${e(current.filingNumber||'待配置')}</p>`:''}
    <div class="rw-video-detail-heading"><span class="rw-video-kind">${e(videoTag(current))}</span><span class="rw-video-status">已生成</span></div>
    <h2 class="rw-library-title">${e(videoTitle(current))}</h2>
    <time class="rw-library-time" datetime="${e(current.at)}">创建时间 ${fullDate(current.at)}</time>
    ${current.description?`<div class="rw-video-script"><h3>剧本</h3>${richScript(current.description)}</div>`:''}
   </section>
   <section class="panel rw-card rw-video-detail-reach"><div class="rw-heading"><h3>医生查看情况</h3><button class="text-btn" data-rw="sync">刷新</button></div><div id="rw-library-stats">${videoStatsMarkup(current)}</div><div id="rw-library-doctors">${videoDoctorsMarkup(current)}</div></section><div class="rw-video-invite-dock">${button('video-invite','邀请医生')}</div>`;
 }
 function agreements(){
  return `<section class="panel rw-card rw-account-list rw-agreements" aria-label="用户协议列表">
   <p class="rw-agreement-note">以下为协议预览。</p>
   <details>
    <summary>知药代表端用户服务协议</summary>
    <p>本服务提供已下发的视频、资料问答及医生洞察。分享视频前，请核对内容及分享对象。</p>
   </details>
   <details>
    <summary>知药代表端隐私说明</summary>
    <p>本地演示的视频列表和互动记录保存在当前浏览器。使用知识库时，问题及相关对话会发送至问答服务处理，请勿输入患者身份信息。可通过「我的」退出当前代表账号。</p>
   </details>
  </section>`;
 }
 const EXPERTS={
  drug:{name:'药品专家',questions:['有哪些日达仙药品资料？','如何查阅日达仙用法用量？','日达仙用药安全有哪些核对要点？'],followUps:['合并用药需要核对哪些资料？','如何核对特殊人群的说明书条目？','如何记录不良反应相关资料出处？','如何核对说明书的版本与来源？']},
  insurance:{name:'保险专家',questions:['创新支付服务如何申请？','申请材料需要核对哪些内容？','如何查看服务申请审核进度？'],followUps:['申请材料不齐时如何整理补充清单？','如何核对保障范围与服务规则？','如何梳理需要向服务团队确认的问题？','服务开通后还需要核对哪些信息？']},
  compliance:{name:'合规专家',questions:['对外沟通话术如何做资料核对？','患者资料使用前需要确认什么？','学术材料发布前应检查哪些内容？'],followUps:['如何保留材料审核记录？','分享链接前需要核对什么？','如何核对资料版本与使用范围？','如何整理患者资料的授权与脱敏核对清单？']}
 };
 function followUpQuestions(question,key){const related=key==='drug'&&/指南|研究|文献/.test(question)?['阅读研究时如何核对适用人群？','如何记录指南资料的来源？','不同研究结论不一致时如何梳理？']:EXPERTS[key].followUps;return [...new Set([...related,...EXPERTS[key].questions])].filter(text=>text!==question).slice(0,3);}

 function expertSelector(){return `<section class="rw-expert-selector" aria-labelledby="rw-expert-label"><h3 id="rw-expert-label">专家选择</h3><div class="rw-expert-options" role="group" aria-label="专家选择">${Object.entries(EXPERTS).map(([key,expert])=>`<button type="button" data-rw-expert="${key}" class="${key===expertKey?'active':''}" aria-pressed="${key===expertKey}">${expert.name}</button>`).join('')}</div></section>`;}
 function thinkingMarkup(step,avatar){return `<article class="kd-thinking-card" role="status" aria-live="polite"><div class="kd-thinking-head"><img src="${e(avatar)}" alt="数字人助手"><strong>正在查询</strong></div><div class="kd-thinking-steps">${['正在识别意图','正在查询专属数据库'].map((label,index)=>`<div class="kd-thinking-step ${index<step?'is-done':index===step?'is-active':''}" ${index===step?'aria-current="step"':''}><span class="kd-thinking-icon" aria-hidden="true"></span><span>${label}</span></div>`).join('')}</div></article>`;}
 function streamMarkup(key,expert){const draft=expertStreaming.get(key),thinking=thinkingMarkup(expertThinking.get(key)?.step||0,profile?.photo||'assets/representative.jpg');if(!draft?.text)return thinking;return thinking+`<div class="rw-chat-message assistant rw-chat-streaming"><img src="${e(profile?.photo||'assets/representative.jpg')}" alt="数字人助手"><div class="rw-chat-answer"><span class="rw-answer-expert">${expert.name}</span><p id="rw-stream-body">${e(draft.text)}</p><span class="rw-stream-status">正在生成<span aria-hidden="true">▍</span></span></div></div>`;}
 function knowledge(){const expert=EXPERTS[expertKey],messages=expertChats[expertKey],pending=expertPending.has(expertKey);let lastQuestion='';return `<section class="rw-agent"><header class="rw-agent-heading"><img src="${e(profile?.photo||'assets/representative.jpg')}" alt="数字人助手"><h2>日达仙</h2><button type="button" class="rw-new-chat" data-rw="new-chat" aria-label="新建问答">＋</button></header>${messages.length?'':`<div class="rw-agent-welcome"><h3>问问${expert.name}</h3><div class="rw-question-list">${expert.questions.map((q,i)=>`<button data-rw-question="${i}" data-question-expert="${expertKey}">${e(q)}<span>›</span></button>`).join('')}</div></div>`}<div class="rw-chat-messages" aria-live="polite">${messages.map((message,i)=>{if(message.role==='error')return `<div class="rw-chat-error" role="status"><p>${e(message.text)}</p><button class="text-btn" data-rw-retry="${i}">重新回答</button></div>`;if(message.role==='user'){lastQuestion=message.text;return `<div class="rw-chat-message user"><div>${e(message.text)}</div></div>`;}const related=Array.isArray(message.followUps)&&message.followUps.length===3?message.followUps:followUpQuestions(lastQuestion,expertKey);return `<div class="rw-chat-message assistant"><img src="${e(profile?.photo||'assets/representative.jpg')}" alt="数字人助手"><div class="rw-chat-answer"><span class="rw-answer-expert">${expert.name}</span><h3>${e(message.answer.title)}</h3><p>${e(message.answer.body)}</p>${message.answer.sources?.length?`<div class="rw-chat-sources">${message.answer.sources.map((source,index)=>`<span>[${index+1}] ${e(source.name)} · 第 ${source.section} 段</span>`).join('')}</div>`:''}<div class="rw-answer-tools"><button class="text-btn" data-rw-answer-copy="${i}">复制回答</button></div><div class="rw-followup"><h4>猜你想问</h4>${related.map((question,index)=>`<button type="button" data-rw-followup="${index}" data-answer-index="${i}" data-question-expert="${expertKey}">${e(question)}<span>›</span></button>`).join('')}</div></div></div>`;}).join('')}${pending?streamMarkup(expertKey,expert):''}</div></section><div class="rw-chat-composer">${expertSelector()}<form id="rw-chat-form"><label class="sr-only" for="rw-query">${expert.name}问题</label><textarea id="rw-query" rows="2" maxlength="1000" placeholder="向${expert.name}提问" enterkeyhint="enter">${e(query)}</textarea><div><button class="rw-chat-send" type="submit" ${pending?'disabled':''}>发送</button></div></form></div>`;}


 async function persistKnowledge(){await RepLocal.put({id:'knowledge-chat:'+profile.id,activeExpert:expertKey,conversations:expertChats});}
 async function switchExpert(key){if(!Object.prototype.hasOwnProperty.call(EXPERTS,key)||key===expertKey)return;expertDrafts[expertKey]=query;expertKey=key;query=expertDrafts[key];refresh();try{await persistKnowledge();}catch(err){error(err);}}
 async function askKnowledge(question){const text=question.trim(),key=expertKey;if(!text||expertPending.has(key))return;const epoch=chatEpoch,controller=new AbortController();chatControllers.set(key,controller);query='';expertDrafts[key]='';expertPending.add(key);const thinking={step:0,timer:null};expertThinking.set(key,thinking);thinking.timer=setTimeout(()=>{if(epoch!==chatEpoch||!expertPending.has(key))return;thinking.step=1;if(activeRoute==='knowledge'&&expertKey===key)refresh();},700);expertChats[key].push({role:'user',text,transport:'deepseek'});refresh();try{const result=await RepKnowledgeAPI.ask(key,text,expertChats[key],controller.signal,chunk=>{if(epoch!==chatEpoch||controller.signal.aborted)return;let draft=expertStreaming.get(key);if(!draft){draft={text:''};expertStreaming.set(key,draft);}draft.text+=chunk;thinking.step=1;clearTimeout(thinking.timer);thinking.timer=null;if(activeRoute==='knowledge'&&expertKey===key){const body=document.getElementById('rw-stream-body');if(body)body.textContent=draft.text;else refresh();}});if(epoch!==chatEpoch)return;expertChats[key].push({role:'assistant',answer:result.answer,expert:key,provider:'deepseek',followUps:result.followUps});expertChats[key]=expertChats[key].slice(-60);await persistKnowledge();}catch(err){if(epoch===chatEpoch&&err.name!=='AbortError'){expertChats[key].push({role:'error',text:err.message||'暂时无法获取回答，请重试'});await persistKnowledge().catch(error);}}finally{if(expertThinking.get(key)===thinking){clearTimeout(thinking.timer);expertThinking.delete(key);}if(chatControllers.get(key)===controller)chatControllers.delete(key);if(epoch===chatEpoch){expertPending.delete(key);expertStreaming.delete(key);if(activeRoute==='knowledge'){refresh();if(expertKey===key)document.getElementById('rw-chat-form')?.scrollIntoView?.({behavior:'smooth',block:'nearest'});}}}}

 function digitalVideos(){
  const list=orderedVideos();
  const pending=VideoDesk.requests(profile.id).filter(record=>['submitted','generating','reviewing'].includes(record.status));
  const filtered=[...list,...pending].filter(item=>videoFilter==='all'||videoTag(item)===videoFilter)
   .sort((a,b)=>(b.at||b.submittedAt).localeCompare(a.at||a.submittedAt));
  const cards=filtered.map(record=>{
   if(record.clip)return `<article class="rw-video-list-item" data-video-id="${e(record.id)}">${videoCardHeading(record,true)}${videoCardStats(record)}</article>`;
   const poster=VideoDesk.gallery.find(clip=>clip.id===record.clipId)?.poster;
   return `<article class="rw-video-list-item rw-pending-video"><div class="rw-video-row">
    ${poster?`<img src="${e(poster)}" alt="" loading="lazy">`:''}
    <div class="rw-video-row-copy"><strong>${e(record.title)}</strong>
    <div class="rw-video-row-meta"><time datetime="${e(record.submittedAt)}">${fullDate(record.submittedAt)}</time><b class="rw-video-kind">${videoTag(record)}</b><b class="rw-video-status is-pending">生成中</b></div>
    <span class="rw-video-row-brief">${e(record.description)}</span></div></div></article>`;
  }).join('');
  const filters=['all','单人视频','情景互动'];
  return `<section class="panel rw-card rw-video-list-card"><div class="rw-heading"><h3>视频列表</h3><span class="rw-list-count">${list.length+pending.length} 条</span></div>
   <div class="rw-video-filters" role="group" aria-label="视频类型">${filters.map(type=>`<button type="button" data-rw-filter="${e(type)}" class="${videoFilter===type?'active':''}" aria-pressed="${videoFilter===type}">${type==='all'?'全部':e(type)}</button>`).join('')}</div>
   <div class="rw-video-list">${cards||'<p class="rw-list-empty">暂无符合条件的视频</p>'}</div>
  </section>`;
 }
 function avatar(){
  if(!profile.modeled)return `<section class="rw-avatar-onboard"><div class="rw-onboard-portrait"><img src="assets/avatar-empty.svg" alt=""></div><h2>创建我的数字人</h2>${button('modeling','开始建模')}</section>`;
  const hasVideos=orderedVideos().length||VideoDesk.requests(profile.id).some(request=>request.status!=='rejected');
  return `<section class="rw-avatar-summary" aria-label="数字人形象"><img src="${e(profile.photo)}" alt="${e(profile.name)}的数字人形象"><div><h2>${e(profile.name)}</h2><span>数字人已建模</span></div></section>
   <section class="panel rw-card rw-create-video-card"><h3>创建新视频</h3>${button('scripts','选择话术')}</section>
   ${hasVideos?digitalVideos():`<section class="panel rw-card rw-video-empty-state"><img src="assets/avatar-empty.svg" alt=""><h3>暂无生成视频</h3></section>`}`;
 }
 function scripts(){
  if(!profile.modeled)return avatar();
  const quota=VideoDesk.quota(profile.id);
  return `<section class="panel rw-card rw-script-choices">${VideoDesk.gallery.map(clip=>`
   <button type="button" class="rw-link-row" data-rw-request="${e(clip.id)}" ${quota[clip.type]?'':'disabled'}>
    <span><strong>${e(clip.title)}</strong><small>${videoTag(clip)} · ${quota[clip.type]?'可提交申请':'额度已用完'}</small></span><b aria-hidden="true">›</b>
   </button>`).join('')}</section>`;
 }
 function generationRecords(){
  const requests=VideoDesk.requests(profile.id);
  if(!requests.length)return '<div class="rw-empty">暂无生成申请记录</div>';
  return `<ul class="panel rw-card rw-account-list" aria-label="生成申请记录">${requests.map(request=>`
   <li class="rw-generation-record"><div><h3>${e(request.video?.title||request.title)}</h3><p>${videoTag(request)} · <time datetime="${e(request.submittedAt)}">${fullDate(request.submittedAt)}</time></p></div>
    <span class="rw-generation-status" data-status="${request.status==='published'?'generated':e(request.status)}">${VideoDesk.statusLabels[request.status]}</span></li>`).join('')}</ul>`;
 }
 function openInvitation(videoId){
  const record=videoId?orderedVideos().find(item=>item.id===videoId):selectedVideo();
  if(!record){host.toast('暂无可分享的视频');return;}
  inviteVideoId=record.id;
  document.getElementById('rw-library-video')?.pause();
  host.modal('邀请医生',`<div class="rw-invite-video rw-invite-preview"><img src="${e(videoPoster(record))}" alt=""><div><strong>${e(record.title)}</strong><time>${fullDate(record.at)}</time></div></div><div class="rw-invite-share-actions">${button('share-doctor','分享')}${button('copy-invite','复制链接',true)}</div>`);
 }
 function newInvitation(record){
  const token=SaishengDemo.uid();
  SaishengDemo.update('invitations',{},items=>({...items,[token]:{repId:profile.id,videoId:record.id,created:new Date().toISOString()}}));
  return token;
 }
 function invitationURL(token){
  const url=new URL('../knowdrug-doctor/',location.href);
  url.searchParams.set('invite',token);
  return url.href;
 }
 async function copyInvitation(token){
  await navigator.clipboard.writeText(invitationURL(token));
  host.toast('链接已复制');
 }
 function inviteNote(token, simulated=false){
  host.modal('补充备注',`<form id="rw-invite-note">
   <label class="rw-label" for="rw-invite-note-input">备注（选填，最多 12 字）</label>
   <input class="rw-input" id="rw-invite-note-input" name="note" maxlength="12" placeholder="例如：心内科">
   <input type="hidden" name="token" value="${e(token)}">
   ${simulated?`<button type="button" class="text-btn" data-copy-shared-invite="${e(token)}">复制此次邀请链接</button><textarea class="rw-input" aria-label="此次邀请链接" rows="2" readonly hidden>${e(invitationURL(token))}</textarea>`:''}
   <div class="rw-invite-share-actions">${button('skip-invite-note','跳过',true)}<button type="submit" class="primary-button">保存备注</button></div>
  </form>`);
 }
 function simulateShare(record){
  host.modal('模拟微信分享',`<div class="rw-invite-video"><img src="${e(videoPoster(record))}" alt=""><strong>${e(record.title)}</strong></div>
   <p>模拟选择联系人并发送视频卡片。</p><div class="rw-invite-share-actions">${button('back-invitation','取消',true)}${button('simulate-send','发送给演示联系人')}</div>`);
 }
 async function copyVideoInvite(record){
  if(!record||!profile){host.toast('暂无可分享的视频');return;}
  const token=newInvitation(record);
  try{await copyInvitation(token);}
  catch{host.modal('复制邀请链接',`<textarea class="rw-input" aria-label="邀请链接" rows="5" readonly>${e(invitationURL(token))}</textarea>`);}
 }
 function saveInviteNote(form){
  const {token,note}=form.elements, text=note.value.trim();
  if([...text].length>12){host.toast('备注最多 12 字');return;}
  const invitation=SaishengDemo.read('invitations',{})[token.value];
  if(!invitation||invitation.repId!==profile?.id)return;
  if(text){
   SaishengDemo.update('invitations',{},links=>({...links,[token.value]:{...links[token.value],note:text}}));
   if(invitation.doctorId){
    SaishengDemo.update('notes',{},notes=>({...notes,[profile.id]:{...notes[profile.id],[invitation.doctorId]:text}}));
   }
  }
  host.closeThen(()=>{if(text)host.toast('备注已保存');});
 }
 function myMarkup(){
  if(!profile)return '';
  const quota=VideoDesk.quota(profile.id);
  return `<div class="rw-my-profile"><img src="${e(profile.photo)}" alt=""><div><h3>${e(profile.name)}</h3><span>${e(profile.id)}</span></div></div>
    <section class="rw-my-quota" aria-labelledby="rw-my-quota-title">
     <h3 id="rw-my-quota-title">当前额度</h3>
     <div class="rw-my-quota-grid">
      <div><h4>口播视频</h4><p>当月剩余 <strong>${quota.narration}</strong> 条</p></div>
      <div><h4>情景互动</h4><p>当前剩余 <strong>${quota.interaction}</strong> 条</p></div>
     </div>
    </section>
    <div class="rw-my-menu">
     <button type="button" class="rw-link-row" data-rw="generation-records"><span>生成记录查看</span><b aria-hidden="true">›</b></button>
     <button type="button" class="rw-link-row" data-rw="phone-login"><span>切换绑定账号</span><b aria-hidden="true">›</b></button>
     <button type="button" class="rw-link-row" data-rw="agreements"><span>用户协议</span><b aria-hidden="true">›</b></button>
    </div>
    <button type="button" class="rw-logout" data-rw="logout">退出登录</button>`;
 }
 function openPhoneLogin(){
  const switching=Boolean(profile);
  host.modal(switching?'切换绑定账号':'使用手机号登录',`<form id="rw-phone-login-form" class="rw-phone-login-form" novalidate>
   ${switching?`<p class="rw-phone-current">当前账号：${e(profile.name)}。验证另一手机号后，将切换到该号码绑定的账号。</p>`:''}
   <label class="rw-label" for="rw-login-phone">手机号</label>
   <input class="rw-input" id="rw-login-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="请输入 11 位手机号" aria-describedby="rw-phone-help rw-phone-error" required>
   <label class="rw-label" for="rw-login-code">验证码</label>
   <div class="rw-phone-code-row">
    <input class="rw-input" id="rw-login-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="输入 6 位验证码" aria-describedby="rw-phone-demo-code rw-phone-error" required>
    <button type="button" class="secondary-button" data-send-code>获取验证码</button>
   </div>
   <p id="rw-phone-help">演示模式，验证码会显示在这里，不发送短信。</p>
   <p id="rw-phone-demo-code" role="status" hidden></p>
   <p id="rw-phone-error" role="alert" hidden></p>
   <div class="rw-phone-login-actions">
    <button type="button" class="secondary-button" data-cancel-phone-login>取消</button>
    <button type="submit" class="primary-button">${switching?'确认切换':'登录'}</button>
   </div>
  </form>`);
  bindPhoneLogin(document.getElementById('rw-phone-login-form'),switching);
 }

 function findPhoneAccount(phone){
  const matches=Object.values(VideoDesk.representatives()).filter(rep=>rep.phone===phone);
  if(matches.length!==1)return null;
  const [account]=matches;
  return SaishengDemo.read('employment',{})[account.id]==='离职'?null:account;
 }

 function bindPhoneLogin(form,switching){
  const {phone,code}=form.elements;
  const send=form.querySelector('[data-send-code]');
  const submit=form.querySelector('button[type="submit"]');
  const cancel=form.querySelector('[data-cancel-phone-login]');
  const preview=form.querySelector('#rw-phone-demo-code');
  const message=form.querySelector('#rw-phone-error');
  const sheet=form.closest('dialog');
  let challenge=null,cooldownTimer=null;

  function clearError(){
   message.hidden=true;
   phone.removeAttribute('aria-invalid');
   code.removeAttribute('aria-invalid');
  }
  function showError(text,field){
   clearError();
   message.textContent=text;
   message.hidden=false;
   if(field){field.setAttribute('aria-invalid','true');field.focus();}
  }
  function clearChallenge(){
   clearInterval(cooldownTimer);
   cooldownTimer=null;
   challenge=null;
   send.disabled=false;
   send.textContent='获取验证码';
   code.value='';
   preview.hidden=true;
   preview.textContent='';
  }
  function updateCountdown(){
   if(!form.isConnected||!sheet.open){clearChallenge();return;}
   const seconds=Math.max(0,Math.ceil((challenge.resendAt-Date.now())/1000));
   send.disabled=seconds>0;
   send.textContent=seconds?`${seconds} 秒后重发`:'重新获取';
   if(!seconds){clearInterval(cooldownTimer);cooldownTimer=null;}
  }
  sheet.addEventListener('close',clearChallenge,{once:true});
  cancel.addEventListener('click',()=>{
   clearChallenge();
   sheet.removeEventListener('close',clearChallenge);
   if(switching)host.modal('我的',myMarkup());
   else host.closeThen(()=>{});
  });
  phone.addEventListener('input',()=>{clearError();clearChallenge();});
  code.addEventListener('input',clearError);
  send.addEventListener('click',()=>{
   const number=phone.value.trim();
   if(!/^1[3-9]\d{9}$/.test(number)){showError('请输入有效的 11 位手机号。',phone);return;}
   const account=findPhoneAccount(number);
   if(!account){showError('该手机号无法登录，请核对后重试或联系项目负责人。',phone);return;}
   clearError();
   clearChallenge();
   const digits=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
   const now=Date.now();
   challenge={number,repId:account.id,digits,expiresAt:now+300000,resendAt:now+60000};
   preview.textContent=`模拟验证码：${digits}（5 分钟内有效）`;
   preview.hidden=false;
   cooldownTimer=setInterval(updateCountdown,1000);
   updateCountdown();
   code.focus();
  });
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(submit.disabled)return;
   const number=phone.value.trim();
   if(!/^1[3-9]\d{9}$/.test(number)){showError('请输入有效的 11 位手机号。',phone);return;}
   if(!challenge||challenge.number!==number){showError('请先获取此手机号的验证码。',send);return;}
   if(Date.now()>=challenge.expiresAt){clearChallenge();showError('验证码已过期，请重新获取。',send);return;}
   if(code.value.trim()!==challenge.digits){showError('验证码不正确，请重新输入。',code);return;}
   const account=findPhoneAccount(number);
   if(account?.id!==challenge.repId){
    clearChallenge();
    showError('手机号绑定状态已变更，请重新获取验证码。',phone);
    return;
   }
   clearError();
   clearChallenge();
   for(const field of [phone,code,send,submit,cancel])field.disabled=true;
   try{
    if(!await enter(account.id)){
     showError('该手机号无法登录，请核对后重试或联系项目负责人。');
     return;
    }
    host.closeThen(()=>{host.go('home',true);host.toast(switching?'已切换账号':'已登录');});
   }catch{
    showError('暂时无法登录，请重新获取验证码。');
   }finally{
    for(const field of [phone,code,send,submit,cancel])field.disabled=false;
   }
  });
  phone.focus();
 }
 function setVisibility(){
  document.querySelector('.app-shell').hidden=!profile;
  document.getElementById('rep-login').hidden=!!profile;
 }
 function loadOptions(){
  const form=document.getElementById('rep-login-form');
  const employment=SaishengDemo.read('employment',{});
  form.elements.representative.innerHTML=Object.values(VideoDesk.representatives()).map(rep=>
   `<option value="${e(rep.id)}" ${employment[rep.id]==='离职'?'disabled':''}>${e(rep.name)} · ${e(rep.id)}</option>`).join('');
 }
 async function enter(id){
  const rep=VideoDesk.representatives()[id];
  if(!rep||SaishengDemo.read('employment',{})[id]==='离职')return false;
  sessionStorage.setItem(authKey,id);
  if(profile?.id!==id)resetAccountView();
  profile=rep;
  setVisibility();
  host.updateProfile(rep);
  const revision=++chatEpoch;
  const saved=await RepLocal.get('knowledge-chat:'+rep.id).catch(()=>null);
  if(revision===chatEpoch&&saved?.conversations){
   for(const key of Object.keys(expertChats))expertChats[key]=Array.isArray(saved.conversations[key])?saved.conversations[key]:[];
   if(EXPERTS[saved.activeExpert])expertKey=saved.activeExpert;
   if(activeRoute==='knowledge')refresh();
  }
  return true;
 }
 function resetAccountView(){
  chatEpoch++;
  for(const controller of chatControllers.values())controller.abort();
  for(const state of expertThinking.values())clearTimeout(state.timer);
  chatControllers.clear();expertThinking.clear();expertPending.clear();expertStreaming.clear();
  query='';expertKey='drug';expertChats={drug:[],insurance:[],compliance:[]};expertDrafts={drug:'',insurance:'',compliance:''};
  videoFilter='all';libraryVideoId='';inviteVideoId='';homeVideoPage=1;
 }
 function logout(){
  resetAccountView();
  sessionStorage.removeItem(authKey);profile=null;setVisibility();loadOptions();
  host.closeThen(()=>{host.go('home',true);document.getElementById('rep-login-form').elements.representative.focus();});
 }
 function init(config){
  host=config;
  loadOptions();
  const form=document.getElementById('rep-login-form');
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(await enter(form.elements.representative.value)){host.go('home',true);return;}
   document.getElementById('rep-login-message').textContent='此代表账号不可用，请选择其他账号。';
  });
  const active=sessionStorage.getItem(authKey);
  if(active)enter(active);
  setVisibility();
  document.addEventListener('click',event=>{
   const target=event.target.closest('button');
   if(!target)return;
   if(target.dataset.rw==='phone-login'){openPhoneLogin();return;}
   if(!profile)return;
   const {rw, rwSelect, rwFilter, rwShareVideo, rwExpert, rwQuestion, rwFollowup, rwRetry, rwRequest}=target.dataset;
   const record=id=>orderedVideos().find(item=>item.id===id);
   if(target.dataset.homeVideoPage){homeVideoPage=Number(target.dataset.homeVideoPage);refresh();return;}
   if(rwRequest){
    try{VideoDesk.requestVideo(profile.id,rwRequest);host.go('generationRecords');host.toast('生成申请已提交');}catch(err){error(err);}
    return;
   }
   if(rw==='scripts'||rw==='modeling'){host.go(rw);return;}
   if(rw==='generation-records'){host.closeThen(()=>host.go('generationRecords'));return;}
   if(rwSelect){host.go('videoDetail',{id:rwSelect});return;}
   if(rwFilter){videoFilter=rwFilter;refresh();return;}
   if(rwShareVideo){openInvitation(rwShareVideo);return;}
   if(rw==='video-invite'){openInvitation();return;}
   if(rw==='share-doctor'){
    const video=record(inviteVideoId);
    if(video)simulateShare(video);
    return;
   }
   if(rw==='copy-invite'){copyVideoInvite(record(inviteVideoId)).catch(error);return;}
   if(rw==='back-invitation'){openInvitation(inviteVideoId);return;}
   if(rw==='simulate-send'){
    const video=record(inviteVideoId);
    if(video){try{inviteNote(newInvitation(video),true);}catch(err){error(err);}}
    return;
   }
   if(target.dataset.copySharedInvite){
    copyInvitation(target.dataset.copySharedInvite).catch(()=>{
     const field=target.form.querySelector('textarea');field.hidden=false;field.select();
    });
    return;
   }
   if(rw==='skip-invite-note'){host.closeThen(()=>{});return;}
   if(rw==='video-fullscreen'){
    const video=document.getElementById('rw-library-video');
    if(video?.requestFullscreen)video.requestFullscreen().catch(error);
    else if(video?.webkitEnterFullscreen)video.webkitEnterFullscreen();
    else host.toast('当前浏览器不支持视频全屏');
    return;
   }
   if(rw==='sync'){updateVideoStats();host.toast('播放情况已刷新');return;}
   if(rw==='agreements'){host.closeThen(()=>host.go('agreements'));return;}
   if(rw==='logout'){logout();return;}
   if(rwExpert){switchExpert(rwExpert);return;}
   if(rwQuestion!==undefined){askKnowledge(EXPERTS[expertKey].questions[Number(rwQuestion)]||'');return;}
   if(rwFollowup!==undefined){
    const index=Number(target.dataset.answerIndex), messages=expertChats[expertKey], reply=messages[index];
    const next=reply?.followUps?.[Number(rwFollowup)]||followUpQuestions(messages[index-1]?.text||'',expertKey)[Number(rwFollowup)];
    if(next)askKnowledge(next);
    return;
   }
   if(rwRetry!==undefined){
    const index=Number(rwRetry), messages=expertChats[expertKey], previous=messages[index-1];
    if(previous?.role==='user'){if(index===messages.length-1)messages.splice(index-1,2);askKnowledge(previous.text);}
    return;
   }
   if(rw==='new-chat'){
    if(expertPending.has(expertKey))return;
    expertChats[expertKey]=[];query='';expertDrafts[expertKey]='';persistKnowledge().catch(error);refresh();
   }
  });
  document.addEventListener('input',event=>{
   if(event.target.id==='rw-playback-volume'){
    const video=document.getElementById('rw-library-video');
    if(video){video.volume=Number(event.target.value);video.muted=video.volume===0;}
   }
   if(event.target.id==='rw-query'){query=event.target.value;expertDrafts[expertKey]=query;}
  });
  document.addEventListener('change',event=>{
   if(event.target.id==='rw-playback-rate')document.getElementById('rw-library-video').playbackRate=Number(event.target.value);
  });
  document.addEventListener('submit',event=>{
   if(event.target.id==='rw-invite-note'){event.preventDefault();try{saveInviteNote(event.target);}catch(err){error(err);}return;}
   if(event.target.id==='rw-chat-form'){event.preventDefault();askKnowledge(document.getElementById('rw-query').value);}
  });
  SaishengDemo.watch(['published-videos','video-requests','video-quota','events','notes','doctors','employment','representatives'],()=>{
   if(!profile){loadOptions();return;}
   const updated=VideoDesk.representatives()[profile.id];
   if(updated){profile=updated;host.updateProfile(profile);}
   if(activeRoute==='videoDetail'){updateVideoStats();return;}
   if(activeRoute!=='knowledge'&&!document.querySelector('dialog[open]'))refresh();
  });
 }
 function updateVideoStats(){
  const current=selectedVideo();
  const stats=document.getElementById('rw-library-stats'),doctors=document.getElementById('rw-library-doctors');
  if(current&&stats&&doctors){stats.innerHTML=videoStatsMarkup(current);doctors.innerHTML=videoDoctorsMarkup(current);}
 }
 function render(route,params){
  activeRoute=route;
  document.body.classList.toggle('rw-avatar-has-video',route==='avatar'&&orderedVideos().length>0);
  if(!profile)return '';
  if(route==='avatar')return avatar();
  if(route==='modeling')return '';
  if(route==='scripts')return scripts();
  if(route==='generationRecords')return generationRecords();
  if(route==='videoDetail'){libraryVideoId=params.id;return videoDetail();}
  if(route==='knowledge')return knowledge();
  if(route==='agreements')return agreements();
  return null;
 }
 function error(err){host.toast(err.message||'操作未完成，请重试');}
 function refresh(){
  const field=document.activeElement;
  const selection=field?.id==='rw-query'?[field.selectionStart,field.selectionEnd]:null;
  host.refresh();
  if(selection){
   const next=document.getElementById('rw-query');next?.focus({preventScroll:true});next?.setSelectionRange(...selection);
  }
 }
 return {init,render,homeVideos,demoEvents,demoDoctors,doctorNote,currentRepId,myMarkup};
})();
