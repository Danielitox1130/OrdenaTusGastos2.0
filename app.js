const STORAGE_KEY = "ordenatusgastos_v1";
const ACCOUNT_DEFAULTS = [
  {id:"cash",name:"Efectivo",detail:"Dinero en mano",icon:"▣",balance:200,style:"cash"},
  {id:"yape",name:"Yape",detail:"Billetera digital",icon:"Y",balance:350,style:"yape"},
  {id:"plin",name:"Plin",detail:"Billetera digital",icon:"P",balance:150,style:"plin"},
  {id:"bank",name:"Banco",detail:"Cuenta bancaria",icon:"▤",balance:550,style:"bank"}
];
const EXPENSE_CATEGORIES = ["Alimentación","Vivienda","Movilidad","Ocio","Educación","Servicios","Otros"];
const INCOME_CATEGORIES = ["Sueldo","Trabajos adicionales","Ventas","Otros ingresos"];
const money = n => "S/ " + Number(n || 0).toLocaleString("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2});
const today = () => new Date().toISOString().slice(0,10);
let state = loadState(), currentView = "home", movementType = "income", historyFilter = "all", chart = null, toastTimer;

function freshState(){return {accounts:structuredClone(ACCOUNT_DEFAULTS),movements:[]};}
function loadState(){try{const raw=localStorage.getItem(STORAGE_KEY);if(!raw)return freshState();const parsed=JSON.parse(raw);if(!parsed.accounts||!parsed.movements) return freshState();return parsed;}catch(e){return freshState();}}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function account(id){return state.accounts.find(a=>a.id===id);}
function totals(){const income=state.movements.filter(m=>m.type==="income").reduce((s,m)=>s+m.amount,0);const expense=state.movements.filter(m=>m.type==="expense").reduce((s,m)=>s+m.amount,0);return {income,expense,balance:state.accounts.reduce((s,a)=>s+a.balance,0)};}
function showToast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
function dateLabel(value){if(!value)return "";const [y,m,d]=value.split("-");return `${d}/${m}/${y}`;}
function typeLabel(type){return type==="income"?"Ingreso":type==="expense"?"Gasto":"Transferencia";}
function typeSign(m){return m.type==="income"?"+":m.type==="expense"?"−":"";}
function movementIcon(m){return m.type==="income"?"↗":m.type==="expense"?"↘":"⇄";}
function render(){
 const t=totals();
 document.getElementById("totalBalance").textContent=money(t.balance);
 document.getElementById("accountsTotal").textContent=money(t.balance);
 document.getElementById("homeIncome").textContent=money(t.income);
 document.getElementById("homeExpense").textContent=money(t.expense);
 document.getElementById("reportIncome").textContent=money(t.income);
 document.getElementById("reportExpense").textContent=money(t.expense);
 document.getElementById("netBalance").textContent=money(t.income-t.expense);
 document.getElementById("chartTotal").textContent=money(t.expense).replace(".00","");
 document.getElementById("reportMonth").textContent=new Date().toLocaleDateString("es-PE",{month:"long",year:"numeric"});
 renderMovements();renderAccounts();renderChart();
}
function movementMarkup(m){
 const cls=m.type==="income"?"positive":m.type==="expense"?"negative":"transfer-color";
 const sign=typeSign(m), amount=m.type==="transfer"?money(m.amount):`${sign} ${money(m.amount)}`;
 const detail=m.type==="transfer"?`${account(m.from)?.name||"Cuenta"} → ${account(m.to)?.name||"Cuenta"}`:`${m.category||typeLabel(m.type)} · ${account(m.account)?.name||""}`;
 return `<div class="movement-item"><div class="movement-icon ${m.type}">${movementIcon(m)}</div><div class="movement-info"><strong>${escapeHtml(m.description||m.category||typeLabel(m.type))}</strong><small>${escapeHtml(detail)} · ${dateLabel(m.date)}</small></div><div class="movement-amount ${cls}">${amount}</div></div>`;
}
function renderMovements(){
 const sorted=[...state.movements].sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""));
 document.getElementById("recentList").innerHTML=sorted.slice(0,4).map(movementMarkup).join("")||`<div class="empty-state"><span>◷</span><strong>Sin movimientos todavía</strong><p>Registra tu primer ingreso o gasto.</p></div>`;
 const filtered=historyFilter==="all"?sorted:sorted.filter(m=>m.type===historyFilter);
 document.getElementById("historyList").innerHTML=filtered.map(movementMarkup).join("");
 document.getElementById("emptyHistory").classList.toggle("hidden",filtered.length>0);
 document.getElementById("historyList").classList.toggle("hidden",filtered.length===0);
}
function renderAccounts(){
 document.getElementById("accountsList").innerHTML=state.accounts.map(a=>`<div class="account-row"><div class="account-icon ${a.style}">${a.icon}</div><div class="account-meta"><strong>${a.name}</strong><small>${a.detail}</small></div><div class="account-balance">${money(a.balance)}</div></div>`).join("");
}
function renderChart(){
 const sums={};state.movements.filter(m=>m.type==="expense").forEach(m=>sums[m.category]=(sums[m.category]||0)+m.amount);
 const entries=Object.entries(sums).sort((a,b)=>b[1]-a[1]);const colors=["#087653","#3978c8","#e4b34f","#9b78c5","#55a9a0","#dc7777","#9aa69f"];
 const total=entries.reduce((s,e)=>s+e[1],0);
 document.getElementById("categoryLegend").innerHTML=entries.map(([name,value],i)=>`<div class="legend-row"><span class="legend-dot" style="background:${colors[i%colors.length]}"></span><span>${escapeHtml(name)}</span><small>${(value/(total||1)*100).toFixed(1)}%</small><strong>${money(value)}</strong></div>`).join("")||`<p class="muted small">Aún no tienes gastos registrados.</p>`;
 const canvas=document.getElementById("expenseChart");
 if(chart)chart.destroy();
 if(window.Chart){chart=new Chart(canvas,{type:"doughnut",data:{labels:entries.map(e=>e[0]),datasets:[{data:entries.map(e=>e[1]),backgroundColor:colors,borderWidth:0,hoverOffset:5}]},options:{responsive:true,maintainAspectRatio:false,cutout:"72%",plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.label}: ${money(c.raw)}`}}}}});}
 document.getElementById("reportInsight").textContent=total?`Tu categoría con mayor gasto es ${entries[0][0]} (${(entries[0][1]/total*100).toFixed(1)} %).`:"Registra tus gastos para descubrir en qué utilizas tu dinero.";
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function navigate(view){currentView=view;document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${view}`));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));render();}
function showApp(){document.getElementById("welcome").classList.add("hidden");document.getElementById("mainApp").classList.remove("hidden");render();}
function openMovement(type="income"){
 movementType=type;document.getElementById("movementForm").reset();document.getElementById("date").value=today();document.getElementById("movementError").textContent="";
 document.getElementById("movementTitle").textContent=type==="income"?"Registrar ingreso":"Registrar gasto";
 document.querySelectorAll("#typeSelector button").forEach(b=>b.classList.toggle("selected",b.dataset.type===type));
 const acc=document.getElementById("account");acc.innerHTML='<option value="">Selecciona una cuenta</option>'+state.accounts.map(a=>`<option value="${a.id}">${a.name} · ${money(a.balance)}</option>`).join("");
 fillCategories();document.getElementById("movementDialog").showModal();
}
function fillCategories(){const cats=movementType==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES;document.getElementById("category").innerHTML='<option value="">Selecciona una categoría</option>'+cats.map(c=>`<option>${c}</option>`).join("");}
function openTransfer(){
 document.getElementById("transferForm").reset();document.getElementById("transferError").textContent="";
 const opts=state.accounts.map(a=>`<option value="${a.id}">${a.name}</option>`).join("");
 document.getElementById("fromAccount").innerHTML=opts;document.getElementById("toAccount").innerHTML=opts;
 document.getElementById("fromAccount").value="cash";document.getElementById("toAccount").value="yape";updateTransferNotes();
 document.getElementById("transferDialog").showModal();
}
function updateTransferNotes(){const from=account(document.getElementById("fromAccount").value),to=account(document.getElementById("toAccount").value);document.getElementById("fromAvailable").textContent=from?`Disponible: ${money(from.balance)}`:"";document.getElementById("toAvailable").textContent=to?`Saldo actual: ${money(to.balance)}`:"";}
function closeDialogs(){document.querySelectorAll("dialog[open]").forEach(d=>d.close());}
function showSuccess(title,text,details){document.getElementById("successTitle").textContent=title;document.getElementById("successText").textContent=text;document.getElementById("successDetails").innerHTML=details;document.getElementById("successDialog").showModal();}
function submitMovement(e){
 e.preventDefault();const amount=Number(document.getElementById("amount").value),accountId=document.getElementById("account").value,category=document.getElementById("category").value,date=document.getElementById("date").value,description=document.getElementById("description").value.trim();
 const err=document.getElementById("movementError");err.textContent="";
 if(!Number.isFinite(amount)||amount<=0){err.textContent="Ingresa un importe mayor que cero.";return;}
 if(!accountId||!category||!date){err.textContent="Completa todos los campos obligatorios.";return;}
 const acc=account(accountId);if(movementType==="expense"&&amount>acc.balance){err.textContent=`Saldo insuficiente. Disponible: ${money(acc.balance)}.`;return;}
 if(movementType==="income")acc.balance=round(acc.balance+amount);else acc.balance=round(acc.balance-amount);
 const m={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type:movementType,amount,account:accountId,category,description:description||category,date,createdAt:new Date().toISOString()};
 state.movements.push(m);saveState();closeDialogs();render();
 showSuccess("¡Movimiento registrado!","Tu registro se guardó correctamente.",`<strong>${typeLabel(m.type)}</strong><br>${escapeHtml(m.description)}<br>${escapeHtml(acc.name)} · ${dateLabel(date)}<br><strong>${typeSign(m)} ${money(amount)}</strong>`);
}
function submitTransfer(e){
 e.preventDefault();const fromId=document.getElementById("fromAccount").value,toId=document.getElementById("toAccount").value,amount=Number(document.getElementById("transferAmount").value),desc=document.getElementById("transferDescription").value.trim(),err=document.getElementById("transferError");err.textContent="";
 if(fromId===toId){err.textContent="Selecciona dos cuentas diferentes.";return;}
 if(!Number.isFinite(amount)||amount<=0){err.textContent="Ingresa un importe mayor que cero.";return;}
 const from=account(fromId),to=account(toId);if(amount>from.balance){err.textContent=`Saldo insuficiente. Disponible: ${money(from.balance)}.`;return;}
 from.balance=round(from.balance-amount);to.balance=round(to.balance+amount);
 state.movements.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type:"transfer",amount,from:fromId,to:toId,description:desc||"Transferencia entre cuentas",category:"Transferencia",date:today(),createdAt:new Date().toISOString()});
 saveState();closeDialogs();render();showSuccess("¡Transferencia realizada!","El dinero se movió correctamente entre tus cuentas.",`<strong>${escapeHtml(from.name)} → ${escapeHtml(to.name)}</strong><br>${escapeHtml(desc||"Transferencia entre cuentas")}<br><strong>${money(amount)}</strong><br>Tu saldo total no ha cambiado.`);
}
function round(n){return Math.round((n+Number.EPSILON)*100)/100;}
function exportBackup(){const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="OrdenaTusGastos-respaldo.json";a.click();URL.revokeObjectURL(url);showToast("Copia de seguridad descargada.");}
function resetData(){if(!confirm("¿Restablecer los datos? Se eliminarán los movimientos guardados y volverán los saldos iniciales."))return;state=freshState();saveState();closeDialogs();render();showToast("Datos restablecidos.");}

document.getElementById("startBtn").addEventListener("click",showApp);
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>b.dataset.action==="transfer"?openTransfer():openMovement(b.dataset.action)));
document.getElementById("fabAdd").addEventListener("click",()=>openMovement("expense"));
document.getElementById("movementForm").addEventListener("submit",submitMovement);
document.getElementById("transferForm").addEventListener("submit",submitTransfer);
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDialogs));
document.querySelectorAll("#typeSelector button").forEach(b=>b.addEventListener("click",()=>{movementType=b.dataset.type;document.querySelectorAll("#typeSelector button").forEach(x=>x.classList.toggle("selected",x===b));document.getElementById("movementTitle").textContent=movementType==="income"?"Registrar ingreso":"Registrar gasto";fillCategories();}));
document.getElementById("fromAccount").addEventListener("change",updateTransferNotes);document.getElementById("toAccount").addEventListener("change",updateTransferNotes);
document.getElementById("historyFilters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;historyFilter=b.dataset.filter;document.querySelectorAll(".filter-pill").forEach(x=>x.classList.toggle("selected",x===b));renderMovements();});
document.getElementById("successDone").addEventListener("click",()=>{closeDialogs();navigate("home");});
document.getElementById("successHistory").addEventListener("click",()=>{closeDialogs();navigate("history");});
document.getElementById("settingsBtn").addEventListener("click",()=>document.getElementById("settingsDialog").showModal());
document.getElementById("exportBtn").addEventListener("click",exportBackup);document.getElementById("resetBtn").addEventListener("click",resetData);
document.querySelectorAll("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target===d)d.close();}));
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("service-worker.js").catch(()=>{});
