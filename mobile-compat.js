/* Shared browser-local viewport measurements and progressive dialog/UUID fallbacks. */
const MobileCompat=(()=>{
 const root=document.documentElement,stack=[];
 const touchLayout=window.matchMedia('(pointer: coarse)');
 let restingWidth=0,restingHeight=0;
 function measure(){
  const width=window.innerWidth||root.clientWidth||360,height=window.innerHeight||root.clientHeight||640,vv=window.visualViewport;
  const unzoomed=!vv||!vv.scale||vv.scale<1.05,visible=vv&&unzoomed?vv.height:height,top=vv&&unzoomed?vv.offsetTop||0:0;
  const body=document.body,knowledge=body.dataset.page==='knowledge',editing=knowledge&&document.activeElement?.id==='rw-query';
  const keyboardWasOpen=knowledge&&body.classList.contains('rw-keyboard-open');
  if(width!==restingWidth||(!editing&&!keyboardWasOpen)){restingWidth=width;restingHeight=height;}
  const keyboard=unzoomed&&(height-visible>100||touchLayout.matches&&restingHeight-height>100&&(editing||keyboardWasOpen));
  body.classList.toggle('rw-keyboard-open',knowledge&&keyboard);
  root.style.setProperty('--mobile-height',height+'px');
  root.style.setProperty('--mobile-view-height',visible+'px');
  root.style.setProperty('--mobile-top',top+'px');
  root.style.setProperty('--mobile-offset',Math.max(0,height-visible-top)+'px');
  root.style.setProperty('--app-right',Math.max(0,(width-480)/2)+'px');
 }
 function uuid(){if(window.crypto&&typeof window.crypto.randomUUID==='function')return window.crypto.randomUUID();if(!window.crypto||!window.crypto.getRandomValues)throw new Error('当前浏览器不支持安全存储标识，请使用新版浏览器');const bytes=window.crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0'));return hex.slice(0,4).join('')+'-'+hex.slice(4,6).join('')+'-'+hex.slice(6,8).join('')+'-'+hex.slice(8,10).join('')+'-'+hex.slice(10).join('');}
 function isVisible(element){return element.getClientRects().length>0&&getComputedStyle(element).visibility==='visible';}
 function focusableControls(dialog){
  return Array.from(dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]'))
   .filter(element=>element.tabIndex>=0&&isVisible(element));
 }
 function focusFirst(dialog){
  const preferred=dialog.querySelector('[autofocus]');
  const target=preferred&&isVisible(preferred)?preferred:focusableControls(dialog)[0]||dialog;
  try{target.focus({preventScroll:true});}catch{target.focus();}
 }
 function cancel(dialog){const event=new Event('cancel',{cancelable:true});if(dialog.dispatchEvent(event))dialog.close();}
 function prepareDialog(dialog){if(typeof dialog.showModal==='function')return dialog;if(dialog.dataset.mobilePrepared)return dialog;dialog.dataset.mobilePrepared='true';dialog.setAttribute('role','dialog');dialog.setAttribute('tabindex','-1');if(!('open'in dialog))Object.defineProperty(dialog,'open',{configurable:true,get(){return this.hasAttribute('open');}});
  dialog.showModal=function(){if(this.open)return;const backdrop=document.createElement('div');backdrop.className='mobile-dialog-backdrop';const previous=document.activeElement;const entry={dialog:this,backdrop,previous};stack.push(entry);document.body.append(backdrop);this.setAttribute('open','');this.setAttribute('aria-modal','true');this.dataset.mobileModal='true';this.style.zIndex=String(1001+stack.length*2);backdrop.style.zIndex=String(1000+stack.length*2);backdrop.addEventListener('click',()=>{if(stack[stack.length-1]===entry)cancel(this);});document.body.classList.add('mobile-modal-open');focusFirst(this);};
  dialog.close=function(value){if(!this.open)return;if(value!==undefined)this.returnValue=value;const index=stack.findIndex(entry=>entry.dialog===this),entry=index>=0?stack.splice(index,1)[0]:null;this.removeAttribute('open');this.removeAttribute('aria-modal');delete this.dataset.mobileModal;this.style.removeProperty('z-index');if(entry)entry.backdrop.remove();if(!stack.length)document.body.classList.remove('mobile-modal-open');this.dispatchEvent(new Event('close'));const top=stack[stack.length-1];if(top)focusFirst(top.dialog);else if(entry&&entry.previous&&entry.previous.isConnected){try{entry.previous.focus({preventScroll:true});}catch{}}};return dialog;
 }
 document.addEventListener('keydown',event=>{
  const entry=stack[stack.length-1];if(!entry)return;
  if(event.key==='Escape'){event.preventDefault();cancel(entry.dialog);return;}
  if(event.key!=='Tab')return;
  const controls=focusableControls(entry.dialog);
  if(!controls.length){event.preventDefault();entry.dialog.focus();return;}
  const at=controls.indexOf(document.activeElement);
  const atEdge=event.shiftKey?at===0:at===controls.length-1;
  if(at<0||atEdge){
   event.preventDefault();
   controls[event.shiftKey?controls.length-1:0].focus();
  }
 });
 document.addEventListener('focusin',event=>{const top=stack[stack.length-1];if(top&&!top.dialog.contains(event.target))focusFirst(top.dialog);});
 document.querySelectorAll('dialog').forEach(prepareDialog);window.addEventListener('resize',measure);window.addEventListener('orientationchange',measure);window.visualViewport&&window.visualViewport.addEventListener('resize',measure);window.visualViewport&&window.visualViewport.addEventListener('scroll',measure);measure();return {measure,uuid,prepareDialog};
})();
