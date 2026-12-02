(() => {
 const c=window.HESVPN_CONFIG||{},ok=c.SUPABASE_URL?.startsWith('https://')&&c.SUPABASE_ANON_KEY&&!c.SUPABASE_ANON_KEY.includes('YOUR_'),sb=ok?supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
 const $=id=>document.getElementById(id);let orders=[],filter='all',currentTab='orders';
 const toast=m=>{const e=$('toast');e.textContent=m;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2400)};
 const label=s=>({under_review:'در انتظار بررسی',approved:'تأیید پرداخت',rejected:'رد شده',delivered:'تحویل شده'})[s]||s;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 $('loginForm').onsubmit=async e=>{e.preventDefault();if(!sb)return $('loginError').textContent='ابتدا config.js را تنظیم کنید.';const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)$('loginError').textContent='ورود ناموفق بود؛ ایمیل و رمز را بررسی کنید.';else init();};
 async function init(){if(!sb)return;const {data:{session}}=await sb.auth.getSession();if(!session){$('loginView').hidden=false;$('appView').hidden=true;return;}const {data:admin}=await sb.from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();if(!admin){await sb.auth.signOut();$('loginError').textContent='این حساب دسترسی مدیریت ندارد.';return;} $('loginView').hidden=true;$('appView').hidden=false;$('adminEmail').textContent=session.user.email;loadOrders();loadPlans();}
 $('logout').onclick=async()=>{await sb.auth.signOut();init();};
 async function loadOrders(){const {data,error}=await sb.from('orders').select('*').order('created_at',{ascending:false});if(error){$('orders').innerHTML='<div class="empty">دریافت سفارش‌ها ناموفق بود.</div>';return;}orders=data||[];render();}
 function render(){const list=orders.filter(o=>(filter==='all'||o.status===filter)&&(! $('search').value||[o.order_code,o.customer_name,o.phone,o.telegram_user_id].join(' ').toLowerCase().includes($('search').value.toLowerCase())));$('total').textContent=orders.length.toLocaleString('fa-IR');$('pending').textContent=orders.filter(o=>o.status==='under_review').length.toLocaleString('fa-IR');$('approved').textContent=orders.filter(o=>['approved','delivered'].includes(o.status)).length.toLocaleString('fa-IR');$('revenue').textContent=orders.filter(o=>['approved','delivered'].includes(o.status)).reduce((a,o)=>a+Number(o.amount||0),0).toLocaleString('fa-IR')+' تومان';
 $('orders').innerHTML=list.length?list.map(o=>`<article class="order"><div><h3>${esc(o.plan_name)} — ${Number(o.amount).toLocaleString('fa-IR')} تومان</h3><p>کد: ${esc(o.order_code||o.id)} | منبع: ${o.source==='bot'?'ربات':'فروشگاه'}</p><p>مشتری: ${esc(o.customer_name||'کاربر ربات')} | موبایل: ${esc(o.phone||'—')} | Telegram ID: ${esc(o.telegram_user_id||'—')} | ارسال تلگرام: ${esc(deliveryLabel(o.telegram_delivery_status))}</p><p>${new Date(o.created_at).toLocaleString('fa-IR')} — <span class="pill">${label(o.status)}</span></p></div><div class="actions"><button data-open="${o.id}">بررسی سفارش</button></div></article>`).join(''):'<div class="empty">سفارشی در این بخش وجود ندارد.</div>';
 document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openOrder(orders.find(o=>o.id===b.dataset.open)));}
 $('search').oninput=render;document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));render();});
 async function openOrder(o){
  let receipt='';
  if(o.receipt_path){const {data,error}=await sb.storage.from('payment-receipts').createSignedUrl(o.receipt_path,300);if(!error)receipt=data.signedUrl;}
  const attempts=Number(o.telegram_delivery_attempts||0);
  $('detailBody').innerHTML=`<h2>جزئیات سفارش ${esc(o.order_code||o.id)}</h2>
  <div class="detail-grid">
   <p><b>نام مشتری:</b> ${esc(o.customer_name||'—')}</p><p><b>شماره موبایل:</b> ${esc(o.phone||'—')}</p>
   <p><b>شناسه عددی تلگرام:</b> ${esc(o.telegram_user_id||'ثبت نشده')}</p><p><b>کد سفارش:</b> ${esc(o.order_code||o.id)}</p>
   <p><b>پلن:</b> ${esc(o.plan_name)}</p><p><b>مبلغ:</b> ${Number(o.amount).toLocaleString('fa-IR')} تومان</p>
   <p><b>وضعیت سفارش:</b> ${label(o.status)}</p><p><b>وضعیت ارسال:</b> ${esc(deliveryLabel(o.telegram_delivery_status))}</p>
   <p><b>آخرین تلاش ارسال:</b> ${o.telegram_delivery_attempted_at?new Date(o.telegram_delivery_attempted_at).toLocaleString('fa-IR'):'—'}</p>
   <p><b>تعداد تلاش:</b> ${attempts.toLocaleString('fa-IR')}</p>
  </div>
  ${o.telegram_delivery_error?`<p class="error-text"><b>دلیل آخرین خطا:</b> ${esc(o.telegram_delivery_error)}</p>`:''}
  ${receipt?`<a href="${receipt}" target="_blank" rel="noopener">باز کردن تصویر رسید</a><img src="${receipt}" alt="رسید پرداخت">`:'<p>برای این سفارش تصویر رسیدی ثبت نشده است.</p>'}
  <label>لینک اشتراک VPN</label><input id="subUrl" value="${esc(o.subscription_url||'')}" placeholder="https://...">
  <label>لینک حجم و مصرف</label><input id="usageUrl" value="${esc(o.usage_url||'')}" placeholder="https://...">
  <label>شناسه عددی تلگرام مشتری (قابل ثبت دستی)</label><input id="telegramId" inputmode="numeric" value="${esc(o.telegram_user_id||'')}" placeholder="مثلاً 123456789">
  <label>یادداشت مدیر</label><input id="note" value="${esc(o.admin_note||'')}" placeholder="توضیح اختیاری">
  <div class="buttons">
   <button class="primary" id="approve">ثبت و تحویل سفارش</button>
   <button class="send-telegram" id="sendTelegram">ارسال از طریق ربات تلگرام</button>
   <button class="danger" id="reject">رد سفارش</button>
  </div>
  <div class="history" id="orderHistory"><b>تاریخچه وضعیت سفارش</b><p>در حال دریافت…</p></div>`;
  $('detail').hidden=false;
  $('approve').onclick=()=>approveOrder(o);
  $('sendTelegram').onclick=()=>sendTelegram(o);
  $('reject').onclick=()=>updateOrder(o,'rejected');
  loadOrderHistory(o.id);
 }
 function deliveryLabel(s){return ({not_sent:'ارسال نشده',sent:'ارسال موفق',failed:'ارسال ناموفق'})[s]||s||'ارسال نشده';}
 async function loadOrderHistory(id){
  const box=$('orderHistory');if(!box)return;
  const {data,error}=await sb.from('order_status_history').select('old_status,new_status,changed_at,note').eq('order_id',id).order('changed_at',{ascending:false}).limit(20);
  if(error){box.innerHTML='<b>تاریخچه وضعیت سفارش</b><p>تاریخچه در دسترس نیست؛ Migration را بررسی کنید.</p>';return;}
  box.innerHTML='<b>تاریخچه وضعیت سفارش</b>'+(data?.length?data.map(x=>`<p>${esc(label(x.old_status||'ایجاد'))} ← ${esc(label(x.new_status))} | ${new Date(x.changed_at).toLocaleString('fa-IR')} ${x.note?`— ${esc(x.note)}`:''}</p>`).join(''):'<p>تغییر وضعیتی ثبت نشده است.</p>');
 }
 async function backendPost(path,payload){
  const {data:{session}}=await sb.auth.getSession();
  const base=(c.BOT_API_URL||'').replace(/\/+$/,'');
  if(!base||base.includes('SET_YOUR_'))throw new Error('آدرس Backend ربات در admin/config.js تنظیم نشده است.');
  const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify(payload)});
  let result={};try{result=await response.json();}catch{}
  if(!response.ok)throw new Error(result.error||`خطای Backend (${response.status})`);
  return result;
 }
 async function approveOrder(o){
  const subscription_url=$('subUrl').value.trim(),usage_url=$('usageUrl').value.trim(),admin_note=$('note').value.trim();
  if(!/^https?:\/\/.+/i.test(subscription_url)||!/^https?:\/\/.+/i.test(usage_url)){toast('هر دو لینک باید معتبر باشند.');return;}
  try{
   await backendPost('/api/admin/approve-order',{order_id:o.id,subscription_url,usage_url,admin_note});
   $('detail').hidden=true;toast('سفارش با موفقیت ثبت و تحویل شد.');await loadOrders();
  }catch(err){toast(err.message||'ثبت تحویل ناموفق بود.');}
 }
 async function sendTelegram(o){
  const raw=$('telegramId').value.trim(),telegram_user_id=raw;
  if(!/^[1-9]\d{4,19}$/.test(telegram_user_id)){toast('شناسه عددی معتبر تلگرام را وارد کنید.');return;}
  try{
   const result=await backendPost('/api/admin/send-telegram',{order_id:o.id,telegram_user_id});
   $('detail').hidden=true;toast(result.message||'نتیجه ارسال در سفارش ثبت شد.');await loadOrders();
  }catch(err){toast(err.message||'ارسال تلگرام ناموفق بود.');await loadOrders();}
 }
 async function updateOrder(o,status){
  const admin_note=$('note').value.trim();
  if(status==='rejected'){
   try{await backendPost('/api/admin/reject-order',{order_id:o.id,admin_note});}
   catch(err){toast(err.message||'رد سفارش ناموفق بود.');return;}
  }else{
   const {error}=await sb.from('orders').update({status,admin_note,reviewed_at:new Date().toISOString()}).eq('id',o.id);
   if(error){toast('ذخیره تغییرات ناموفق بود.');return;}
  }
  $('detail').hidden=true;toast('وضعیت سفارش ذخیره شد.');await loadOrders();
 }
 $('closeDetail').onclick=()=>$('detail').hidden=true;
 document.querySelectorAll('nav [data-tab]').forEach(b=>b.onclick=()=>{currentTab=b.dataset.tab;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x===b));['orders','plans','settings'].forEach(t=>$(t+'Tab').hidden=t!==currentTab);});
 async function loadPlans(){const {data}=await sb.from('plans').select('*').order('sort_order');$('plansList').innerHTML=(data||[]).map(p=>`<article class="order"><div><h3>${esc(p.name)} — ${Number(p.price).toLocaleString('fa-IR')} تومان</h3><p>${esc(p.volume)} / ${p.duration_days} روز — ${p.active?'فعال':'غیرفعال'}</p></div><div class="actions"><button data-edit="${p.id}">ویرایش</button></div></article>`).join('');document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editPlan(data.find(p=>p.id===b.dataset.edit)));}
 function editPlan(p){$('planForm').hidden=false;$('planFormTitle').textContent=p?'ویرایش پلن':'پلن جدید';$('planId').value=p?.id||'';$('planName').value=p?.name||'';$('planDesc').value=p?.description||'';$('planPrice').value=p?.price||'';$('planVolume').value=p?.volume||'';$('planDays').value=p?.duration_days||30;$('planFeatured').checked=!!p?.featured;$('planActive').checked=p?p.active:true;}
 $('addPlan').onclick=()=>editPlan(null);$('cancelPlan').onclick=()=>$('planForm').hidden=true;
 $('planForm').onsubmit=async e=>{e.preventDefault();const id=$('planId').value,row={name:$('planName').value,description:$('planDesc').value,price:Number($('planPrice').value),volume:$('planVolume').value,duration_days:Number($('planDays').value),featured:$('planFeatured').checked,active:$('planActive').checked};const q=id?sb.from('plans').update(row).eq('id',id):sb.from('plans').insert(row);const {error}=await q;if(error){toast('ذخیره پلن ناموفق بود.');return;}toast('پلن ذخیره شد.');$('planForm').hidden=true;loadPlans();};
 if(!ok){$('loginError').textContent='ابتدا URL و anon key را در admin/config.js وارد کنید.';}else init();
})();