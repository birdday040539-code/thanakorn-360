const DB_NAME='thanakorn360', DB_VERSION=1, STORE='records';
const $=s=>document.querySelector(s);
const money=n=>'฿'+Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const nowLocal=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)};
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function save(record){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(record);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
async function all(){const db=await openDB();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>(b.date||'').localeCompare(a.date||'')));r.onerror=()=>reject(r.error);});}
function fileToDataURL(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file);});}
function dateToday(s){return (s||'').slice(0,10)===new Date().toISOString().slice(0,10);}
function escapeHTML(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function amountOf(x){return Number(x.amount||0);}
function keyDate(s){return String(s||'').slice(0,10);}
function groupSum(rows,keyFn,valueFn){const m=new Map();rows.forEach(x=>{const k=keyFn(x)||'ไม่ระบุ';m.set(k,(m.get(k)||0)+Number(valueFn(x)||0));});return [...m.entries()].sort((a,b)=>b[1]-a[1]);}
async function refresh(){
 const rows=await all(), today=rows.filter(x=>dateToday(x.date));
 const income=today.filter(x=>x.type==='income').reduce((s,x)=>s+amountOf(x),0);
 const expense=today.filter(x=>x.type==='expense'||x.type==='fuel').reduce((s,x)=>s+amountOf(x),0);
 const fuel=today.filter(x=>x.type==='fuel').reduce((s,x)=>s+amountOf(x),0);
 const distance=today.filter(x=>x.type==='mileage').reduce((s,x)=>s+Number(x.distance||0),0);
 $('#netToday').textContent=money(income-expense);$('#incomeToday').textContent=money(income);$('#expenseToday').textContent=money(expense);$('#fuelToday').textContent=money(fuel);$('#distanceToday').textContent=distance.toLocaleString('th-TH')+' กม.';
 $('#history').innerHTML=rows.length?rows.slice(0,15).map(x=>`<div class="history-item"><div><strong>${escapeHTML(x.title)}</strong><small>${new Date(x.date).toLocaleString('th-TH')} ${x.receipts?.length?' · มีใบเสร็จ '+x.receipts.length+' รูป':''}</small></div><div class="amount">${x.type==='income'?'+':x.type==='mileage'?'':'−'}${money(x.amount??0)}</div></div>`).join(''):'<p class="muted">ยังไม่มีรายการบันทึก</p>';
 renderAnalytics(rows);
}
function drawBars(id,items,formatter=v=>Number(v).toLocaleString('th-TH')){
 const canvas=document.getElementById(id);if(!canvas)return;const ctx=canvas.getContext('2d'),w=canvas.clientWidth||320,h=190,dpr=window.devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
 if(!items.length){ctx.fillStyle='#829087';ctx.font='12px sans-serif';ctx.fillText('ยังไม่มีข้อมูล',12,28);return;}
 const top=items.slice(0,6),max=Math.max(1,...top.map(x=>x[1])),left=10,right=8,usable=w-left-right,barH=15,gap=12;
 top.forEach(([label,val],i)=>{const y=10+i*(barH+gap),bw=Math.max(2,(usable-95)*val/max);ctx.fillStyle='#e8eee9';ctx.fillRect(left+92,y,usable-95,barH);ctx.fillStyle='#2f6848';ctx.fillRect(left+92,y,bw,barH);ctx.fillStyle='#34463c';ctx.font='11px sans-serif';ctx.textAlign='right';ctx.fillText(String(label).slice(0,13),left+84,y+12);ctx.textAlign='left';ctx.fillStyle='#23352b';ctx.fillText(formatter(val),left+96+bw,y+12);});
}
function renderAnalytics(rows){
 const income=rows.filter(x=>x.type==='income'),expense=rows.filter(x=>x.type==='expense'),fuel=rows.filter(x=>x.type==='fuel'),miles=rows.filter(x=>x.type==='mileage');
 drawBars('chartIncome',groupSum(income,x=>(x.title||'').split(' · ')[0],amountOf),money);
 drawBars('chartExpense',groupSum(expense,x=>(x.title||'').split(' · ')[0],amountOf),money);
 drawBars('chartStation',groupSum(fuel,x=>x.station||'ไม่ระบุ',amountOf),money);
 const months={};rows.forEach(x=>{const k=keyDate(x.date).slice(0,7);if(!k)return;months[k]??={income:0,cost:0};if(x.type==='income')months[k].income+=amountOf(x);if(x.type==='expense'||x.type==='fuel')months[k].cost+=amountOf(x);});
 drawBars('chartMonthly',Object.entries(months).map(([k,v])=>[k,v.income-v.cost]).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),money);
 const last30=new Date();last30.setDate(last30.getDate()-29);const dailyKeys=Array.from({length:30},(_,i)=>{const d=new Date(last30);d.setDate(d.getDate()+i);return d.toISOString().slice(0,10);});
 const daily=(type,field)=>dailyKeys.map(k=>[k.slice(5),rows.filter(x=>keyDate(x.date)===k&&x.type===type).reduce((s,x)=>s+Number(x[field]||0),0)]).filter(x=>x[1]>0);
 drawBars('chartDailyIncome',daily('income','amount'),money);
 drawBars('chartDailyCost',daily('expense','amount').concat(daily('fuel','amount')).reduce((a,x)=>{const f=a.find(y=>y[0]===x[0]);if(f)f[1]+=x[1];else a.push(x);return a;},[]),money);
 drawBars('chartDistance',daily('mileage','distance'),v=>Number(v).toFixed(0)+' กม.');
 drawBars('chartFuelType',groupSum(fuel,x=>x.fuelType||'ไม่ระบุ',x=>x.litres||0),v=>Number(v).toFixed(2)+' ล.');
 const full=fuel.filter(x=>x.fullTank);drawBars('chartFullTank',[['เติมเต็มถัง',full.length],['เติมไม่เต็มถัง',fuel.length-full.length]],v=>v+' ครั้ง');
 const ordered=full.filter(x=>Number.isFinite(Number(x.odometer))).sort((a,b)=>Number(a.odometer)-Number(b.odometer));let km=0,litres=0;
 for(let i=1;i<ordered.length;i++){const delta=Number(ordered[i].odometer)-Number(ordered[i-1].odometer);if(delta>0){km+=delta;litres+=Number(ordered[i].litres||0);}}
 $('#kmPerLitre').textContent=litres>0?(km/litres).toFixed(2)+' กม./ลิตร':'— กม./ลิตร';
}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.entry-form').forEach(f=>f.classList.add('hidden'));$('#'+b.dataset.tab+'Form').classList.remove('hidden');}));
function bindCustomSelect(selectId,wrapId,inputId){const s=$(selectId),w=$(wrapId),i=$(inputId);s.addEventListener('change',()=>{const custom=s.value==='__custom';w.classList.toggle('hidden',!custom);i.required=custom;if(!custom)i.value='';});}
bindCustomSelect('#stationPreset','#stationCustomWrap','#stationCustom');bindCustomSelect('#fuelPreset','#fuelCustomWrap','#fuelCustom');
['income','expense','fuel'].forEach(type=>$('#'+type+'Form').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,d=new FormData(f),amount=Number(d.get('amount'));if(!(amount>0))return alert('กรุณากรอกจำนวนเงินให้มากกว่า 0');
 const record={id:crypto.randomUUID(),type,date:d.get('date'),amount,title:type==='income'?`${d.get('category')} · ${d.get('note')||'รายรับ'}`:type==='expense'?`${d.get('category')} · ${d.get('note')||'รายจ่าย'}`:`เติมน้ำมัน · ${(d.get('stationPreset')==='__custom'?d.get('stationCustom'):d.get('stationPreset'))||'ไม่ระบุปั๊ม'}`,createdAt:new Date().toISOString()};
 if(type==='fuel'){record.litres=Number(d.get('litres'));record.odometer=Number(d.get('odometer'));record.fuelType=d.get('fuelPreset')==='__custom'?d.get('fuelCustom'):d.get('fuelPreset');record.fullTank=d.get('fullTank')==='on';record.station=d.get('stationPreset')==='__custom'?d.get('stationCustom'):d.get('stationPreset');record.receipts=await Promise.all([...f.elements.receipts.files].map(fileToDataURL));if(!(record.litres>0))return alert('กรุณากรอกจำนวนลิตรให้ถูกต้อง');}
 await save(record);f.reset();$('#stationCustomWrap').classList.add('hidden');$('#fuelCustomWrap').classList.add('hidden');$('#stationCustom').required=false;$('#fuelCustom').required=false;f.elements.date.value=nowLocal();await refresh();alert('บันทึกข้อมูลในอุปกรณ์นี้แล้ว');
}));
$('#mileageForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),start=Number(d.get('start')),end=Number(d.get('end'));if(end<start)return alert('เลขไมล์สิ้นสุดต้องไม่น้อยกว่าเลขไมล์เริ่มต้น');await save({id:crypto.randomUUID(),type:'mileage',date:d.get('date')+'T23:59',start,end,distance:end-start,amount:0,title:'ระยะทางประจำวัน · '+(end-start)+' กม.',createdAt:new Date().toISOString()});f.reset();f.elements.date.value=new Date().toISOString().slice(0,10);await refresh();alert('บันทึกระยะทางแล้ว');});
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function exportCSV(rows){const head=['วันที่','ประเภท','รายการ','จำนวนเงิน','ระยะทางกม.','จำนวนลิตร','ชนิดน้ำมัน','สถานีบริการ','เลขไมล์','เติมเต็มถัง','จำนวนใบเสร็จ'];const lines=[head,...rows.map(x=>[x.date,x.type,x.title,x.amount??'',x.distance??'',x.litres??'',x.fuelType??'',x.station??'',x.odometer??'',x.fullTank?'ใช่':'ไม่',x.receipts?.length??0])].map(r=>r.map(csvCell).join(',')).join('\r\n');downloadBlob(new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}),'thanakorn-360-records.csv');}
function exportExcel(rows){const head=['วันที่','ประเภท','รายการ','จำนวนเงิน','ระยะทางกม.','จำนวนลิตร','ชนิดน้ำมัน','สถานีบริการ','เลขไมล์','เติมเต็มถัง','จำนวนใบเสร็จ'];const body=rows.map(x=>[x.date,x.type,x.title,x.amount??'',x.distance??'',x.litres??'',x.fuelType??'',x.station??'',x.odometer??'',x.fullTank?'ใช่':'ไม่',x.receipts?.length??0]);const cell=v=>`<Cell><Data ss:Type="${typeof v==='number'?'Number':'String'}">${escapeHTML(v)}</Data></Cell>`;const xml=`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="THANAKORN 360"><Table><Row>${head.map(cell).join('')}</Row>${body.map(r=>`<Row>${r.map(cell).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;downloadBlob(new Blob([xml],{type:'application/vnd.ms-excel;charset=utf-8'}),'thanakorn-360-report.xls');}
$('#exportCsv').addEventListener('click',async()=>exportCSV(await all()));
$('#exportXls').addEventListener('click',async()=>exportExcel(await all()));
$('#exportPdf').addEventListener('click',()=>window.print());
$('#exportJpeg').addEventListener('click',async()=>{
 const rows=await all(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1200;canvas.height=1500;ctx.fillStyle='#f3f6f4';ctx.fillRect(0,0,1200,1500);ctx.fillStyle='#14251f';ctx.fillRect(0,0,1200,170);ctx.fillStyle='#fff';ctx.font='bold 48px sans-serif';ctx.fillText('THANAKORN 360',55,75);ctx.font='24px sans-serif';ctx.fillText('สรุปรายงานการเงินและการวิ่งงาน',55,120);
 const sum=(type)=>rows.filter(x=>x.type===type).reduce((s,x)=>s+Number(x.amount||0),0);const vals=[['รายรับรวม',sum('income')],['รายจ่ายรวม',sum('expense')],['ค่าน้ำมันรวม',sum('fuel')],['กำไรสุทธิ',sum('income')-sum('expense')-sum('fuel')]];
 ctx.fillStyle='#203d30';ctx.font='bold 30px sans-serif';ctx.fillText('สรุปภาพรวม',55,235);ctx.font='26px sans-serif';vals.forEach((v,i)=>{const y=300+i*78;ctx.fillStyle='#fff';ctx.fillRect(45,y-40,1110,62);ctx.fillStyle='#30443a';ctx.fillText(v[0],70,y);ctx.textAlign='right';ctx.fillText(money(v[1]),1120,y);ctx.textAlign='left';});
 ctx.fillStyle='#203d30';ctx.font='bold 30px sans-serif';ctx.fillText('รายการล่าสุด',55,700);ctx.font='20px sans-serif';rows.slice(0,12).forEach((x,i)=>{const y=750+i*48;ctx.fillStyle='#34463c';ctx.fillText((x.date||'').slice(0,10)+'  '+String(x.title||'').slice(0,38),60,y);ctx.textAlign='right';ctx.fillText(money(x.amount||0),1120,y);ctx.textAlign='left';});
 ctx.fillStyle='#718078';ctx.font='18px sans-serif';ctx.fillText('สร้างจากข้อมูลที่บันทึกไว้ในอุปกรณ์นี้',55,1400);canvas.toBlob(blob=>downloadBlob(blob,'thanakorn-360-report.jpg'),'image/jpeg',.92);
});
window.addEventListener('online',()=>$('#syncStatus').textContent='ออนไลน์ · ข้อมูลยังเก็บในอุปกรณ์');window.addEventListener('offline',()=>$('#syncStatus').textContent='ออฟไลน์พร้อมบันทึก');
document.querySelectorAll('input[type="datetime-local"]').forEach(x=>x.value=nowLocal());$('#mileageForm input[type="date"]').value=new Date().toISOString().slice(0,10);
refresh().catch(err=>{console.error(err);alert('เปิดฐานข้อมูลไม่ได้ กรุณาเปิดผ่านเว็บเซิร์ฟเวอร์หรือโฮสต์ที่รองรับ');});
window.addEventListener('resize',()=>all().then(renderAnalytics));
