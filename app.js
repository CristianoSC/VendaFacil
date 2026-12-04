import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const $ = (id) => document.getElementById(id);
const money = (v) => Number(v || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
let db=null, user=null, profile=null, products=[], cart=new Map(), currentView="catalog";
const toast=(msg)=>{const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200)};
const esc=(s="")=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const roleName={admin:"Administrador",staff:"Funcionário",customer:"Cliente"};
const cfgKey="vendafacil.supabase.config";
function show(id,on=true){$(id).classList.toggle("hidden",!on)}
function clearNfeTemporaryData(){nfeDraftRows=[];const file=$("nfePdf");if(file)file.value="";const review=$("nfeReview");if(review)review.classList.add("hidden");const status=$("nfeStatus");if(status)status.textContent="";const rows=$("nfeRows");if(rows)rows.replaceChildren();}
function setView(view){if(view!=="products")clearNfeTemporaryData();currentView=view;document.querySelectorAll(".view").forEach(x=>x.classList.add("hidden"));$("view-"+view).classList.remove("hidden");document.querySelectorAll(".navbtn").forEach(x=>x.classList.toggle("active",x.dataset.view===view));if(view==="catalog")renderCatalog();if(view==="cart")renderCart();if(view==="orders")loadOrders();if(view==="products")renderManageProducts();if(view==="operations")loadOperations();if(view==="admin")loadAdmin()}
function updateRoleUI(){document.querySelectorAll(".staff-only").forEach(x=>x.classList.toggle("hidden",!["admin","staff"].includes(profile.role)));document.querySelectorAll(".admin-only").forEach(x=>x.classList.toggle("hidden",profile.role!=="admin"));$("rolePill").textContent=roleName[profile.role]||"Cliente";$("roleLabel").textContent=roleName[profile.role]||"Cliente"}
async function connect(url,key){db=createClient(url,key);const {data:{session}}=await db.auth.getSession();$("connection").textContent="Banco conectado";show("setupNotice",false);show("authPanel",!session);if(session){user=session.user;await loadProfile()}db.auth.onAuthStateChange((_e,s)=>{user=s?.user||null;if(user){setTimeout(()=>loadProfile().catch(e=>toast(e.message)),0)}else{clearNfeTemporaryData();profile=null;show("appPanel",false);show("authPanel",true);$("logoutBtn").classList.add("hidden")}})}
$("connectBtn").onclick=async()=>{const url=$("supabaseUrl").value.trim(),key=$("supabaseKey").value.trim();if(!url||!key)return toast("Informe a URL e a chave pública.");try{localStorage.setItem(cfgKey,JSON.stringify({url,key}));await connect(url,key)}catch(e){toast("Falha na conexão: "+e.message)}};
const publicConfig=window.VENDAFACIL_CONFIG||{};
const saved=localStorage.getItem(cfgKey);
if(publicConfig.url&&publicConfig.anonKey){$("supabaseUrl").value=publicConfig.url;$("supabaseKey").value=publicConfig.anonKey;connect(publicConfig.url,publicConfig.anonKey).catch(e=>toast(e.message));}
else if(saved){try{const c=JSON.parse(saved);$("supabaseUrl").value=c.url;$("supabaseKey").value=c.key;connect(c.url,c.key).catch(e=>toast(e.message))}catch{}}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));show("loginForm",b.dataset.tab==="login");show("signupForm",b.dataset.tab==="signup")});
$("loginForm").onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$("loginEmail").value,password:$("loginPassword").value});if(error)toast(error.message)};
$("signupForm").onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signUp({email:$("signupEmail").value,password:$("signupPassword").value,options:{data:{full_name:$("signupName").value}}});if(error)toast(error.message);else toast("Cadastro enviado. Confirme o e-mail, se solicitado, e entre.")};
$("logoutBtn").onclick=()=>db.auth.signOut();
async function loadProfile(){const {data,error}=await db.from("profiles").select("*").eq("id",user.id).single();if(error){toast("Perfil não encontrado. Verifique a instalação SQL.");return}profile=data;show("authPanel",false);show("appPanel",true);$("logoutBtn").classList.remove("hidden");$("welcomeTitle").textContent="Olá, "+(profile.full_name||user.email);updateRoleUI();updatePaymentOptions();await loadProducts();setView("catalog")}
async function loadProducts(){const {data,error}=await db.from("products").select("*").eq("active",true).order("name");if(error){toast(error.message);return}products=data||[];if(profile?.role==="admin"){const {data:costs,error:costError}=await db.from("product_costs").select("product_id,cost");if(costError){toast("Não foi possível carregar custos internos: "+costError.message);return}const byId=new Map((costs||[]).map(x=>[x.product_id,Number(x.cost)]));products=products.map(x=>({...x,cost:byId.get(x.id)??0}))}if(currentView==="catalog")renderCatalog()}
function renderCatalog(){const q=($("productSearch").value||"").toLowerCase();const rows=products.filter(p=>[p.name,p.brand,p.category,p.sku].join(" ").toLowerCase().includes(q));$("catalogGrid").innerHTML=rows.map(p=>`<article class="product">${p.image_url?`<img loading="lazy" src="${esc(p.image_url)}" alt="${esc(p.name)}" onerror="this.style.display='none'">`:`<div class="placeholder">✦</div>`}<div class="product-body"><div class="meta">${esc(p.brand||"")} ${p.category?"· "+esc(p.category):""}</div><h3>${esc(p.name)}</h3><div class="meta">${esc(p.size||"")}</div><p>${esc(p.description||"")}</p>${Number(p.reference_price||p.price)>Number(p.price)?`<div class="meta"><s>${money(p.reference_price)}</s> · ${Math.round((p.reference_price-p.price)/p.reference_price*100)}% de desconto</div>`:""}<div class="price">${money(p.price)}</div><div class="meta">${p.stock>0?`Disponível: ${p.stock}`:"Indisponível"}</div><button data-add="${p.id}" ${p.stock<1?"disabled":""}>Adicionar ao carrinho</button></div></article>`).join("")||"<p>Nenhum produto disponível.</p>";document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const p=products.find(x=>x.id===b.dataset.add);const current=cart.get(p.id)||0;if(current>=p.stock||current>=99)return toast("Limite de quantidade disponível atingido.");cart.set(p.id,current+1);updateCartCount();toast("Adicionado ao carrinho.")})}
$("productSearch").oninput=renderCatalog;
function updateCartCount(){$("cartCount").textContent=[...cart.values()].reduce((a,b)=>a+b,0)}
function updatePaymentOptions(){const option=$("paymentMethod").querySelector('option[value="a_combinar"]');option.hidden=!(profile?.role==="customer"&&profile?.admin_validated);if(!(profile?.role==="customer"&&profile?.admin_validated)&&$("paymentMethod").value==="a_combinar")$("paymentMethod").value="pix";}
function updateInstallmentOptions(total){const enabled=profile?.role==="customer"&&profile?.admin_validated&&$("paymentMethod").value==="a_combinar"&&total>100;show("installmentsWrap",enabled);const select=$("installments");const max=enabled?Math.min(99,Math.floor(total/50)):1;const current=Number(select.value||1);select.innerHTML='<option value="1">À vista</option>'+Array.from({length:Math.max(0,max-1)},(_,i)=>{const n=i+2;return `<option value="${n}">${n}x de ${money(total/n)}</option>`}).join('');select.value=String(enabled?Math.min(current,max):1);}
function renderCart(){const items=[...cart].map(([id,qty])=>({p:products.find(x=>x.id===id),qty})).filter(x=>x.p);$("cartItems").innerHTML=items.map(({p,qty})=>`<div class="item-row"><div><strong>${esc(p.name)}</strong><p>${money(p.price)} cada</p></div><div class="actions"><button class="secondary smallbtn" data-dec="${p.id}">−</button><b>${qty}</b><button class="secondary smallbtn" data-inc="${p.id}">+</button><button class="danger smallbtn" data-del="${p.id}">×</button></div></div>`).join("")||"<p class='muted'>Seu carrinho está vazio.</p>";$("cartDiscount").textContent=money(items.reduce((s,x)=>s+Math.max(0,Number(x.p.reference_price||x.p.price)-Number(x.p.price))*x.qty,0));const total=items.reduce((s,x)=>s+x.p.price*x.qty,0);$("cartTotal").textContent=money(total);updateInstallmentOptions(total);document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{const n=(cart.get(b.dataset.dec)||1)-1;if(n<=0)cart.delete(b.dataset.dec);else cart.set(b.dataset.dec,n);updateCartCount();renderCart()});document.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{const product=products.find(x=>x.id===b.dataset.inc);const current=cart.get(b.dataset.inc)||0;if(!product||current>=product.stock||current>=99)return toast("Limite de quantidade disponível atingido.");cart.set(b.dataset.inc,current+1);updateCartCount();renderCart()});document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{cart.delete(b.dataset.del);updateCartCount();renderCart()})}
$("paymentMethod").onchange=()=>renderCart();
$("checkoutBtn").onclick=async()=>{if(!cart.size)return toast("Adicione produtos antes de finalizar.");const items=[...cart].map(([product_id,quantity])=>({product_id,quantity}));$("checkoutBtn").disabled=true;try{const {data,error}=await db.rpc("place_order",{p_items:items,p_notes:$("orderNotes").value,p_payment_method:$("paymentMethod").value,p_installments:Number($("installments").value||1)});if(error)throw error;cart.clear();updateCartCount();$("orderNotes").value="";toast("Pedido #"+data+" registrado com sucesso.");setView("orders")}catch(e){toast("Não foi possível finalizar: "+e.message)}finally{$("checkoutBtn").disabled=false}};
async function loadOrders(){const {data,error}=await db.from("orders").select("*,order_items(id,quantity,unit_price,products(name))").order("created_at",{ascending:false});if(error)return toast(error.message);$("ordersList").innerHTML=(data||[]).map(o=>`<div class="panel"><div class="section-head"><div><strong>Pedido #${o.id.slice(0,8)}</strong><p class="muted">${new Date(o.created_at).toLocaleString("pt-BR")}</p></div><strong>${money(o.total)}</strong></div>${Number(o.discount_total||0)>0?`<p>Desconto promocional: <b>${money(o.discount_total)}</b></p>`:""}<p>Pagamento: <b>${({a_combinar:"A combinar",pix:"Pix",dinheiro:"Dinheiro",cartao:"Cartão"})[o.payment_method]||"Pix"}</b>${Number(o.installments||1)>1? ` · ${o.installments}x de ${money(Number(o.total)/Number(o.installments))}`:""}</p><p>Status: <b>${({pending:"Pendente",confirmed:"Confirmado",preparing:"Em preparação",ready:"Pronto",completed:"Concluído",cancelled:"Cancelado"})[o.status]||esc(o.status)}</b></p><p>${(o.order_items||[]).map(i=>`${esc(i.products?.name||"Produto")} × ${i.quantity}`).join(" · ")}</p></div>`).join("")||"<p class='muted'>Nenhum pedido encontrado.</p>"}
$("productForm").onsubmit=async e=>{e.preventDefault();const id=$("editProductId").value;const payload={name:$("pName").value.trim(),brand:$("pBrand").value.trim(),category:$("pCategory").value.trim(),sku:$("pSku").value.trim()||null,reference_price:Number($("pReferencePrice").value||$("pPrice").value),price:Number($("pPrice").value),stock:Number($("pStock").value),size:$("pSize").value.trim(),image_url:$("pImage").value.trim()||null,description:$("pDescription").value.trim()};if(id)payload.active=true;if(payload.reference_price<payload.price){toast("O preço de referência não pode ser menor que o preço de venda.");return}const q=id?db.from("products").update(payload).eq("id",id).select("id").single():db.from("products").insert(payload).select("id").single();const {data:saved,error}=await q;if(error){toast(error.message);return}if(profile.role==="admin"){const {error:costError}=await db.from("product_costs").upsert({product_id:saved.id,cost:Number($("pCost").value||0)});if(costError){toast("Produto salvo, mas houve erro ao salvar o custo: "+costError.message);return}}toast("Produto salvo.");$("productForm").reset();$("editProductId").value="";await loadProducts();renderManageProducts()};
$("clearProduct").onclick=()=>{$("productForm").reset();$("editProductId").value=""};
async function deleteProductsSafely(ids){
 if(profile?.role!=="admin")return toast("Somente administradores podem excluir produtos.");
 let deleted=0,archived=0,failed=0;
 for(const id of [...new Set(ids)]){
  const {data:used,error:usedError}=await db.from("order_items").select("id").eq("product_id",id).limit(1);
  if(usedError){failed++;continue;}
  if(used?.length){
   const {error}=await db.from("products").update({active:false}).eq("id",id);
   if(error)failed++;else archived++;
  }else{
   const {error:costError}=await db.from("product_costs").delete().eq("product_id",id);
   if(costError){failed++;continue;}
   const {error}=await db.from("products").delete().eq("id",id);
   if(error)failed++;else deleted++;
  }
 }
 await loadProducts();await renderManageProducts();
 toast("Exclusão: "+deleted+" removido(s), "+archived+" desativado(s) para preservar pedidos, "+failed+" com erro.");
}
async function renderManageProducts(){
 const {data:inactive,error:inactiveError}=await db.from("products").select("*").eq("active",false).order("name");
 if(inactiveError)toast("Não foi possível carregar produtos inativos: "+inactiveError.message);
 const actionBar='<div class="actions" style="margin:10px 0"><button class="danger smallbtn" id="deleteSelectedProducts">Excluir selecionados</button><span class="muted">Itens usados em pedidos serão apenas desativados.</span></div>';
 $("manageProducts").innerHTML=actionBar+`<div class="table-wrap"><table><thead><tr><th><input type="checkbox" id="selectAllActive" aria-label="Selecionar produtos ativos"></th><th>Produto</th><th>Marca</th><th>Referência / venda</th><th>Estoque</th><th>Ações</th></tr></thead><tbody>${products.map(p=>`<tr><td><input type="checkbox" class="product-select" value="${p.id}" aria-label="Selecionar ${esc(p.name)}"></td><td>${esc(p.name)}</td><td>${esc(p.brand||"")}</td><td>${money(p.reference_price||p.price)} / ${money(p.price)}${Number(p.reference_price||p.price)>Number(p.price)?` · -${Math.round((p.reference_price-p.price)/p.reference_price*100)}%`:""}</td><td>${p.stock}</td><td><button class="secondary smallbtn" data-edit="${p.id}">Editar</button> <button class="danger smallbtn" data-hide="${p.id}">Desativar</button> <button class="danger smallbtn" data-delete-product="${p.id}">Excluir</button></td></tr>`).join("")}</tbody></table></div>`;
 $("inactiveProducts").innerHTML=(inactive||[]).length?actionBar+`<div class="panel"><h3>Produtos desativados / aguardando preços</h3><p class="muted">Estes itens não aparecem aos clientes. Edite e informe os preços antes de reativá-los. Você também pode excluí-los.</p><div class="table-wrap"><table><thead><tr><th><input type="checkbox" id="selectAllInactive" aria-label="Selecionar produtos desativados"></th><th>Produto</th><th>Código</th><th>Estoque</th><th>Ação</th></tr></thead><tbody>${(inactive||[]).map(p=>`<tr><td><input type="checkbox" class="product-select" value="${p.id}" aria-label="Selecionar ${esc(p.name)}"></td><td>${esc(p.name)}</td><td>${esc(p.sku||"—")}</td><td>${p.stock}</td><td><button class="secondary smallbtn" data-edit-inactive="${p.id}">Definir preços / editar</button> <button class="danger smallbtn" data-delete-product="${p.id}">Excluir</button></td></tr>`).join("")}</tbody></table></div></div>`:"";
 const fillForm=async(id)=>{const p=(inactive||[]).find(x=>x.id===id)||products.find(x=>x.id===id);if(!p)return;$("editProductId").value=p.id;$("pName").value=p.name;$("pBrand").value=p.brand||"";$("pCategory").value=p.category||"";$("pSku").value=p.sku||"";$("pPrice").value=p.price||"";$("pReferencePrice").value=p.reference_price||"";$("pStock").value=p.stock;$("pSize").value=p.size||"";$("pImage").value=p.image_url||"";$("pDescription").value=p.description||"";if(profile.role==="admin"){const {data:cost}=await db.from("product_costs").select("cost").eq("product_id",id).maybeSingle();$("pCost").value=cost?.cost??0;}window.scrollTo({top:0,behavior:"smooth"});};
 document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>fillForm(b.dataset.edit));
 document.querySelectorAll("[data-edit-inactive]").forEach(b=>b.onclick=()=>fillForm(b.dataset.editInactive));
 document.querySelectorAll("[data-hide]").forEach(b=>b.onclick=async()=>{if(!confirm("Desativar este produto? Ele continuará cadastrado e não aparecerá aos clientes."))return;const {error}=await db.from("products").update({active:false}).eq("id",b.dataset.hide);if(error)toast(error.message);else{await loadProducts();renderManageProducts()}});
 document.querySelectorAll("[data-delete-product]").forEach(b=>b.onclick=async()=>{if(!confirm("Excluir este produto? Se ele já estiver em algum pedido, será apenas desativado para preservar o histórico."))return;await deleteProductsSafely([b.dataset.deleteProduct]);});
 const bindSelectAll=(id)=>{const master=$(id);if(master)master.onchange=()=>{const scope=master.closest(".table-wrap");scope?.querySelectorAll(".product-select").forEach(x=>x.checked=master.checked);};};
 bindSelectAll("selectAllActive");bindSelectAll("selectAllInactive");
 document.querySelectorAll("#manageProducts #deleteSelectedProducts,#inactiveProducts #deleteSelectedProducts").forEach(b=>b.onclick=async()=>{const ids=[...document.querySelectorAll("#manageProducts .product-select:checked,#inactiveProducts .product-select:checked")].map(x=>x.value);if(!ids.length)return toast("Selecione ao menos um produto.");if(!confirm("Excluir "+ids.length+" produto(s) selecionado(s)? Produtos usados em pedidos serão apenas desativados."))return;await deleteProductsSafely(ids);});
}
async function loadOperations(){const {data,error}=await db.from("orders").select("*,profiles(full_name),order_items(quantity,products(name))").order("created_at",{ascending:false});if(error)return toast(error.message);const next={pending:["pending","confirmed","cancelled"],confirmed:["confirmed","preparing","cancelled"],preparing:["preparing","ready","cancelled"],ready:["ready","completed","cancelled"],completed:["completed"],cancelled:["cancelled"]};$("operationsList").innerHTML=(data||[]).map(o=>{const terminal=["completed","cancelled"].includes(o.status);return `<div class="panel"><div class="section-head"><div><b>Pedido #${o.id.slice(0,8)}</b><p class="muted">${esc(o.profiles?.full_name||"Cliente")} · ${new Date(o.created_at).toLocaleString("pt-BR")}</p></div><b>${money(o.total)}</b></div><p>Pagamento: <b>${({a_combinar:"A combinar",pix:"Pix",dinheiro:"Dinheiro",cartao:"Cartão"})[o.payment_method]||"Pix"}</b>${Number(o.installments||1)>1? ` · ${o.installments}x de ${money(Number(o.total)/Number(o.installments))}`:""}</p><p>${(o.order_items||[]).map(i=>`${esc(i.products?.name||"Item")} × ${i.quantity}`).join(" · ")}</p><div class="actions"><select data-status="${o.id}" ${terminal?"disabled":""}>${(next[o.status]||[o.status]).map(st=>`<option ${o.status===st?"selected":""} value="${st}">${({pending:"Pendente",confirmed:"Confirmado",preparing:"Em preparação",ready:"Pronto",completed:"Concluído",cancelled:"Cancelado"})[st]||st}</option>`).join("")}</select><button class="smallbtn" data-save-status="${o.id}" ${terminal?"disabled":""}>Atualizar status</button></div></div>`}).join("")||"<p>Nenhum pedido.</p>";document.querySelectorAll("[data-save-status]").forEach(b=>b.onclick=async()=>{const status=document.querySelector(`[data-status="${b.dataset.saveStatus}"]`).value;const {error}=await db.rpc("set_order_status",{p_order_id:b.dataset.saveStatus,p_status:status});toast(error?"Erro: "+error.message:"Status atualizado.");if(!error)loadOperations()})}
async function loadAdmin(){const [{data:orders},{data:users},{data:expenses},{data:prods}]=await Promise.all([db.from("orders").select("total,status"),db.from("profiles").select("*").order("created_at"),db.from("expenses").select("*").order("created_at",{ascending:false}),db.from("products").select("id").eq("active",true)]);const revenue=(orders||[]).filter(o=>o.status!=="cancelled").reduce((s,o)=>s+Number(o.total),0);$("stats").innerHTML=`<div class="stat"><span>Pedidos registrados</span><strong>${orders?.length||0}</strong></div><div class="stat"><span>Vendas registradas*</span><strong>${money(revenue)}</strong></div><div class="stat"><span>Produtos ativos</span><strong>${prods?.length||0}</strong></div>`;$("usersList").innerHTML=`<div class="table-wrap"><table><thead><tr><th>Nome / e-mail</th><th>Perfil</th><th>Cadastro validado</th><th>Alterar perfil</th></tr></thead><tbody>${(users||[]).map(u=>`<tr><td>${esc(u.full_name||"")}<br>${esc(u.email||"")}</td><td>${roleName[u.role]||u.role}</td><td><select data-validated="${u.id}"><option value="false" ${!u.admin_validated?"selected":""}>Não</option><option value="true" ${u.admin_validated?"selected":""}>Sim</option></select><button class="smallbtn" data-validation-save="${u.id}">Salvar</button></td><td><select data-role="${u.id}">${["customer","staff","admin"].map(r=>`<option value="${r}" ${u.role===r?"selected":""}>${roleName[r]}</option>`).join("")}</select><button class="smallbtn" data-role-save="${u.id}">Salvar</button></td></tr>`).join("")}</tbody></table></div>`;$("expensesList").innerHTML=(expenses||[]).map(x=>`<div class="item-row"><span>${esc(x.description)}<p>${new Date(x.created_at).toLocaleDateString("pt-BR")}</p></span><b>${money(x.amount)}</b></div>`).join("")||"<p class='muted'>Sem despesas registradas.</p>";$("statsNote")?.remove();$("stats").insertAdjacentHTML("afterend","<p id='statsNote' class='muted'>*Indicador gerencial de pedidos não cancelados; não substitui conciliação financeira ou contabilidade.</p>");document.querySelectorAll("[data-role-save]").forEach(b=>b.onclick=async()=>{const role=document.querySelector(`[data-role="${b.dataset.roleSave}"]`).value;const {error}=await db.from("profiles").update({role}).eq("id",b.dataset.roleSave);toast(error?"Erro: "+error.message:"Permissão atualizada.");if(!error)loadAdmin()});document.querySelectorAll("[data-validation-save]").forEach(b=>b.onclick=async()=>{const admin_validated=document.querySelector(`[data-validated="${b.dataset.validationSave}"]`).value==="true";const {error}=await db.from("profiles").update({admin_validated}).eq("id",b.dataset.validationSave);toast(error?"Erro: "+error.message:(admin_validated?"Cadastro validado.":"Validação removida."));if(!error)loadAdmin()})}
let nfeDraftRows=[];
function nfeNumber(v){const s=String(v??"").trim().replace(/\s/g,"");if(!s)return 0;const n=Number(s.includes(",")?(s.includes(".")?s.replace(/\./g,"").replace(",","."):s.replace(",",".")):s);return Number.isFinite(n)?n:0;}
function renderNfeRows(){
  $("nfeRows").innerHTML=nfeDraftRows.map((r,i)=>"<tr>"+
    "<td><input data-nfe=\"name\" data-i=\""+i+"\" value=\""+esc(r.name||"")+"\" aria-label=\"Nome do produto\"></td>"+
    "<td><input data-nfe=\"sku\" data-i=\""+i+"\" value=\""+esc(r.sku||"")+"\" aria-label=\"Código\"></td>"+
    "<td><input data-nfe=\"stock\" data-i=\""+i+"\" type=\"number\" min=\"0\" step=\"1\" value=\""+esc(r.stock??1)+"\" aria-label=\"Quantidade\"></td>"+
    "<td><input data-nfe=\"cost\" data-i=\""+i+"\" type=\"number\" min=\"0\" step=\"0.01\" value=\""+esc(r.cost??0)+"\" aria-label=\"Custo unitário\"></td>"+
    "<td><input data-nfe=\"reference\" data-i=\""+i+"\" type=\"number\" min=\"0.01\" step=\"0.01\" value=\""+esc(r.reference??"")+"\" aria-label=\"Preço de referência\"></td>"+
    "<td><input data-nfe=\"price\" data-i=\""+i+"\" type=\"number\" min=\"0.01\" step=\"0.01\" value=\""+esc(r.price??"")+"\" aria-label=\"Preço de venda\"></td>"+
    "<td><button type=\"button\" class=\"danger smallbtn\" data-nfe-remove=\""+i+"\">Remover</button></td></tr>").join("");
  document.querySelectorAll("[data-nfe]").forEach(el=>el.onchange=()=>{nfeDraftRows[Number(el.dataset.i)][el.dataset.nfe]=el.value;});
  document.querySelectorAll("[data-nfe-remove]").forEach(el=>el.onclick=()=>{nfeDraftRows.splice(Number(el.dataset.nfeRemove),1);renderNfeRows()});
}
function getNfeProductSection(pages){
 const section=[];
 const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/\s+/g," ").trim();
 const isProductStart=line=>{
  const n=norm(line);
  return /^(?:\d{1,3}\s+)?\d{4,8}\s+.+\s+(?:\d{4}\.\d{2}\.\d{2}|\b\d{8}\b)(?:\s|$)/.test(n);
 };
 const isFooter=n=>n.includes("DADOS ADICIONAIS")||n.includes("INFORMACOES COMPLEMENTARES")||n.includes("RESERVADO AO FISCO");
 for(let p=0;p<pages.length;p++){
  const lines=pages[p]||[];
  let active=false;
  for(const raw of lines){
   const line=String(raw||"").trim(),n=norm(line);
   if(!active){
    if(p===0){
     if(n.includes("DADOS DO PRODUTO")&&n.includes("SERVICO")){active=true;continue;}
     continue;
    }
    if(!isProductStart(line))continue;
    active=true;
   }
   if(isFooter(n))break;
   if(n.includes("COD PROD")||n.includes("DESCRICAO DO PRODUTO")||n.includes("NCM SH CST"))continue;
   section.push(line);
  }
 }
 return section;
}
function detectNfeProducts(lines){
 const found=[],seen=new Set();
 const units=new Set(["UN","UND","UNID","PC","PÇ","PCA","CX","KIT","JG","FR","LT","ML","KG","G","PAR"]);
 for(const raw of lines){
  const line=String(raw).replace(/\s+/g," ").trim();
  if(!line)continue;
  const m=line.match(/^(?:\d{1,3}\s+)?(\d{4,8})\s+(.+)$/);
  if(!m)continue;
  const sku=m[1];
  if(seen.has(sku))continue;
  const tokens=m[2].split(" ").filter(Boolean);
  const unitIndex=tokens.findIndex(t=>units.has(t.toUpperCase().replace(/[.,]$/,"")));
  let nameEnd=unitIndex;
  if(nameEnd<0)nameEnd=tokens.findIndex(t=>/^\d{8}$/.test(t));
  if(nameEnd<1)continue;
  const name=tokens.slice(0,nameEnd).join(" ").replace(/\s+/g," ").trim();
  const numeric=[];
  if(unitIndex>=0){
   for(let j=unitIndex+1;j<tokens.length;j++){
    if(/^\d+(?:[.,]\d+)?$/.test(tokens[j]))numeric.push(nfeNumber(tokens[j]));
   }
  }else{
   for(let j=nameEnd+1;j<tokens.length;j++){
    if(/^\d+(?:[.,]\d+)?$/.test(tokens[j]))numeric.push(nfeNumber(tokens[j]));
   }
  }
  if(name.length<3||numeric.length<3)continue;
  let qty=numeric[0],cost=numeric[1];
  if(!(qty>0&&cost>=0))continue;
  found.push({sku,name,stock:Math.round(qty),cost:Number(cost.toFixed(2)),reference:"",price:""});
  seen.add(sku);
 }
 return found;
}
$("readNfeBtn").onclick=async()=>{
 const file=$("nfePdf").files[0];if(!file)return toast("Selecione um arquivo PDF primeiro.");
 const btn=$("readNfeBtn");btn.disabled=true;$("nfeStatus").textContent="Preparando o leitor de PDF...";
 try{
  if(window.VENDAFACIL_PDF_READY)await window.VENDAFACIL_PDF_READY;
  const pdfjs=window.pdfjsLib;if(!pdfjs)throw new Error("O leitor PDF.js não ficou disponível. A rede pode estar bloqueando o acesso aos serviços externos.");
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdf.worker.min.js",document.baseURI).href;
  $("nfeStatus").textContent="Lendo o PDF neste navegador...";
  const bytes=await file.arrayBuffer();const pdf=await pdfjs.getDocument({data:bytes}).promise;const allPagesLines=[];
 for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p),content=await page.getTextContent(),groups=[],pageLines=[];for(const item of content.items){if(!item.str?.trim())continue;const y=item.transform?.[5]??0;const parts=String(item.str).split(/\r?\n/).map(v=>v.trim()).filter(Boolean);for(const part of parts){let g=groups.find(x=>Math.abs(x.y-y)<4.5);if(!g){g={y,items:[]};groups.push(g);}g.items.push({x:item.transform?.[4]??0,s:part});}}groups.sort((x,y)=>y.y-x.y);for(const g of groups){const line=g.items.sort((x,y)=>x.x-y.x).map(x=>x.s).join(" ").replace(/\s+/g," ").trim();if(line)pageLines.push(line);}allPagesLines.push(pageLines);}
 const productLines=getNfeProductSection(allPagesLines);nfeDraftRows=detectNfeProducts(productLines);const detected=nfeDraftRows.length;if(!detected)nfeDraftRows=[{name:"",sku:"",stock:1,cost:0,reference:"",price:""}];renderNfeRows();$("nfeReview").classList.remove("hidden");$("nfeStatus").textContent="PDF lido: "+pdf.numPages+" página(s). "+(detected||"Nenhuma")+" linha(s) reconhecida(s)."+(detected?"" :" Confira a disposição dos itens e, se necessário, adicione-os manualmente.");
 }catch(e){$("nfeStatus").textContent="Não foi possível ler este PDF: "+e.message;toast("Falha na leitura da nota fiscal.");}finally{btn.disabled=false;}
};
$("addNfeRow").onclick=()=>{nfeDraftRows.push({name:"",sku:"",stock:1,cost:0,reference:"",price:""});renderNfeRows()};
$("importNfeRows").onclick=async()=>{
 if(!nfeDraftRows.length)return toast("Não há produtos para importar.");const btn=$("importNfeRows");btn.disabled=true;let added=0,updated=0,failed=0,pending=0;
 try{for(const r of nfeDraftRows){const stock=Number(r.stock),cost=nfeNumber(r.cost),price=nfeNumber(r.price),reference=nfeNumber(r.reference);const name=String(r.name||"").trim();if(!name||!Number.isInteger(stock)||stock<0||!Number.isFinite(cost)||cost<0){failed++;continue;}
 const hasPrices=Number.isFinite(price)&&price>0&&Number.isFinite(reference)&&reference>=price;
 const payload={name,brand:"O Boticário",category:"",sku:String(r.sku||"").trim()||null,reference_price:hasPrices?reference:0,price:hasPrices?price:0,stock,size:"",image_url:null,description:hasPrices?"Importado de nota fiscal":"Importado de nota fiscal — aguardando definição dos preços",active:hasPrices};let result;
 if(payload.sku){const {data:existing,error:lookupError}=await db.from("products").select("id").eq("sku",payload.sku).maybeSingle();if(lookupError){failed++;continue;}if(existing){result=await db.from("products").update(payload).eq("id",existing.id).select("id").single();if(!result.error)updated++;}else{result=await db.from("products").insert(payload).select("id").single();if(!result.error)added++;}}else{result=await db.from("products").insert(payload).select("id").single();if(!result.error)added++;}
 if(result?.error){failed++;continue;}if(!hasPrices)pending++;if(profile.role==="admin"){const {error}=await db.from("product_costs").upsert({product_id:result.data.id,cost});if(error)failed++;}}
 await loadProducts();renderManageProducts();toast("NF-e: "+added+" novos, "+updated+" atualizados, "+pending+" aguardando preços, "+failed+" com erro.");if(!failed){nfeDraftRows=[];$("nfeReview").classList.add("hidden");$("nfePdf").value="";$("nfeStatus").textContent="Produtos cadastrados. Itens sem preços ficaram desativados até revisão do administrador.";}
 }catch(e){toast("Falha ao cadastrar produtos: "+e.message);}finally{btn.disabled=false;}
};
function parseCsvNumber(value,fallback=NaN){const raw=String(value??"").trim().replace(/\s/g,"");if(!raw)return fallback;let normalized=raw;if(raw.includes(",")&&raw.includes("."))normalized=raw.replace(/\./g,"").replace(",",".");else if(raw.includes(","))normalized=raw.replace(",",".");const n=Number(normalized);return Number.isFinite(n)?n:fallback;}
function parseCsv(text){
  text=text.replace(/^\uFEFF/,"");const first=(text.split(/\r?\n/,1)[0]||"");const delim=(first.split(";").length>first.split(",").length)?";":",";
  const rows=[];let row=[],field="",quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===delim&&!quoted){row.push(field);field="";}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field="";}else field+=c;}
  row.push(field);if(row.some(v=>v.trim()))rows.push(row);
  if(rows.length<2)throw new Error("A planilha precisa ter cabeçalho e ao menos um produto.");
  const headers=rows.shift().map(x=>x.trim().toLowerCase());return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||"").trim()])));
}
$("downloadCsvTemplate").onclick=()=>{
  const csv="name;brand;category;sku;reference_price;price;stock;size;image_url;description;cost\nExemplo;O Boticário;Perfume;SKU-001;119,90;89,90;10;100 ml;;Descrição do produto;45,00";
  const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="modelo-catalogo-vendafacil.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("importCsvBtn").onclick=async()=>{
  const file=$("catalogCsv").files[0];if(!file)return toast("Escolha um arquivo CSV primeiro.");
  const btn=$("importCsvBtn");btn.disabled=true;let added=0,updated=0,failed=0;
  try{
    const rows=parseCsv(await file.text());
    for(const r of rows){
      const salePrice=parseCsvNumber(r.price),referencePrice=parseCsvNumber(r.reference_price,salePrice),stock=Number(r.stock||0),cost=parseCsvNumber(r.cost,0);if(!r.name||!Number.isFinite(salePrice)||salePrice<=0||!Number.isFinite(referencePrice)||referencePrice<salePrice||!Number.isInteger(stock)||stock<0||(r.cost!==undefined&&r.cost!==""&&(!Number.isFinite(cost)||cost<0))){failed++;continue;}const payload={name:r.name,brand:r.brand||"",category:r.category||"",sku:r.sku||null,reference_price:referencePrice,price:salePrice,stock,size:r.size||"",image_url:r.image_url||null,description:r.description||"",active:true};
      let q;
      if(payload.sku){const {data:existing}=await db.from("products").select("id").eq("sku",payload.sku).maybeSingle();if(existing){q=await db.from("products").update(payload).eq("id",existing.id).select("id").single();if(!q.error)updated++;}else{q=await db.from("products").insert(payload).select("id").single();if(!q.error)added++;}}
      else {q=await db.from("products").insert(payload).select("id").single();if(!q.error)added++;}
      if(q?.error){failed++;continue;}
      if(profile.role==="admin"&&r.cost!==undefined&&r.cost!==""){const {error}=await db.from("product_costs").upsert({product_id:q.data.id,cost});if(error)failed++;}
    }
    await loadProducts();renderManageProducts();toast(`Importação concluída: ${added} novos, ${updated} atualizados, ${failed} com erro.`);$("catalogCsv").value="";
  }catch(e){toast("Falha na importação: "+e.message)}finally{btn.disabled=false;}
};

$("expenseForm").onsubmit=async e=>{e.preventDefault();const {error}=await db.from("expenses").insert({description:$("expenseDescription").value,amount:Number($("expenseAmount").value),created_by:user.id});if(error)toast(error.message);else{$("expenseForm").reset();toast("Despesa registrada.");loadAdmin()}};
$("exportBtn").onclick=async()=>{const btn=$("exportBtn");btn.disabled=true;try{const [{data:p,error:pe},{data:o,error:oe}]=await Promise.all([db.from("products").select("id,name,price,stock"),db.from("orders").select("id,status,total,created_at,payment_method")]);if(pe)throw pe;if(oe)throw oe;const csv=[["tipo","id","nome/status","preco/total","estoque/data","pagamento"],...(p||[]).map(x=>["produto",x.id,x.name,x.price,x.stock]),...(o||[]).map(x=>["pedido",x.id,x.status,x.total,x.created_at,({a_combinar:"A combinar",pix:"Pix",dinheiro:"Dinheiro",cartao:"Cartão"})[x.payment_method]||"A combinar"])].map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\n");const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="vendafacil-relatorio.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){toast("Falha ao exportar: "+e.message)}finally{btn.disabled=false}};
document.querySelectorAll(".navbtn").forEach(b=>b.onclick=()=>setView(b.dataset.view));
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));