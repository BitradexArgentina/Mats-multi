/* ===== Capa Multi Mats: cada tienda con su academia propia ===== */
/* MATS lo arma el servidor con los datos de la tienda (src/lib/academia.ts). */
function hexRgb(h){h=String(h||"").replace("#","");if(!/^[0-9a-f]{6}$/i.test(h))return"";return[0,2,4].map(function(i){return parseInt(h.substr(i,2),16)}).join(",")}
/* Colores y logo: los propios de la academia (Panel → Sitio → Diseño) o, si no eligió, los de su tienda. */
function theme(){var r=document.documentElement.style,S=(typeof D!=="undefined"&&D&&D.site)||{},c=hexRgb(S.ac1)?S.ac1:MATS.c,c2=hexRgb(S.ac2)?S.ac2:MATS.c2;
 r.setProperty("--b",c);r.setProperty("--g",c2);r.setProperty("--mb",c);r.setProperty("--mg",c2);r.setProperty("--mbr",hexRgb(c)||MATS.rgb);r.setProperty("--mgr",hexRgb(c2)||MATS.rgb2);
 try{LOGO=S.alogo||MATS.logo}catch(e){}}
theme();document.title=MATS.title;
/* funciones que Mats habilita a cada tienda (panel maestro) */
function P(k){return MATS.allow[k]!==false&&(!D.perm||D.perm[k]!==false)}
function pPerm(){var L=[["cuotas","Pago en cuotas","Aparece la opción de 2 o 3 cuotas en el checkout. Apagado: solo seña o pago total."],["examen","Examen y certificado","Examen final con nota mínima y certificado verificable."],["live","Clases en vivo (Zoom)","Calendario de clases en vivo y reservas de lugar."],["comu","Comunidad de estudiantes","Botón del grupo de WhatsApp en el campus."],["ref","Código para recomendar","Cada estudiante recibe un código para compartir."],["kit","Kit de materiales","Kit en la academia y oferta después de comprar."],["mentoria","Mentoría individual","Muestra los cursos de tipo mentoría."],["resenas","Reseñas de estudiantes","Tus estudiantes dejan su opinión (con foto si quieren). Vos las aprobás y aparecen solas en la web de la academia."]];
 var ok=L.filter(function(x){return MATS.allow[x[0]]!==false}),no=L.filter(function(x){return MATS.allow[x[0]]===false});
 return'<div class="card"><h3>Qué funciones usa la academia</h3><p class="m" style="font-size:13px">Un interruptor por función. Al apagarla desaparece del sitio y del campus. No se borra ningún dato.</p>'+ok.map(function(x){return'<div class="swr"><div><b>'+x[1]+'</b><small>'+x[2]+'</small></div><label class="sw"><input type="checkbox" data-perm="'+x[0]+'"'+(P(x[0])?" checked":"")+'><i></i></label></div>'}).join("")+
 (no.length?'<div class="ban" style="margin-top:12px">No incluidas en tu plan: <b>'+no.map(function(x){return x[1]}).join(", ")+'</b>. Para sumarlas, escribinos.</div>':"")+'</div>'}
/* contenido inicial genérico con la marca de la tienda */
function realSeed(){var b=seed(),N=MATS.name,S=b.site;b.msgs=Object.assign({},b.msgs||{},NEWMSG);
 S.kick=(/academ/i.test(N)?"":"ACADEMIA ")+N.toUpperCase();S.t1="Aprendé con";S.acc=N;S.q="Formación profesional online, a tu ritmo y con certificado";
 S.about="En "+N+" formamos profesionales con un método claro y paso a paso: clases grabadas, material descargable, acompañamiento y certificado al finalizar.";
 S.tiles=matsTiles();S.trust="Formación profesional con acompañamiento real";S.tv="FORMACIÓN ONLINE • CLASES GRABADAS • CERTIFICADO • "+N.toUpperCase();S.nums="100%|Online\n24 h|Acceso al campus\n1:1|Acompañamiento";S.hvid="";S.comu="";
 S.svcs=MATS.svcs||"";
 S.areas="🎬|Clases grabadas|Aprendé a tu ritmo, cuando quieras y desde el celular\n📚|Material descargable|Guías y recursos para practicar\n🏅|Certificado|Certificado digital verificable al finalizar\n💬|Acompañamiento|Consultas directas por WhatsApp";
 S.steps="Elegí tu curso|Mirá todo el detalle antes de inscribirte\nReservá y pagá|Mercado Pago o transferencia\nVerificamos tu pago|Te enviamos tu usuario y clave por WhatsApp\nEntrá al campus|Clases, material y certificado en tu celular";
 S.bens="Clases grabadas que ves cuando quieras\nMaterial para descargar\nAcompañamiento directo\nCertificado digital al finalizar\nAcceso desde celular, tablet o computadora";
 S.faqs="¿Necesito experiencia previa?|No, empezamos desde cero.\n¿Cómo pago?|Con Mercado Pago o transferencia bancaria. Después subís el comprobante.\n¿Cuándo entro al campus?|Apenas verificamos tu pago te enviamos tu usuario y una clave temporal.\n¿Puedo cambiar mi mail y contraseña?|Sí, desde Mi cuenta en el campus, cuando quieras.";
 var dm=acaDemo();b.courses=dm.courses;b.lessons=dm.lessons;
 b.works=(MATS.works||[]).map(function(w){return{s:w.url,cap:w.caption||"",on:true}});
 b.testi=[];b.leads=[];b.lives=[];b.codes=[];b.students=[];b.notifs=[];b.certs=[];b.refUses=[];b.ord=0;b.promo={};
 b.kit={t:"Kit de materiales",desc:"Todo lo que necesitás para empezar.",price:0,img:"k:aca"};
 b.perm={cuotas:true,examen:true,live:false,comu:false,ref:false,kit:false,mentoria:false};
 b.pay={senia:30,meses:12,garantia:"",upOff:0,passPct:70,ref:10};b.sv=3;matsSync(b);return b}
function migrateSeed(){if((D.sv||0)>=SEEDV)return false;D.msgs=Object.assign({},NEWMSG,D.msgs||{});D.msgsV=SEEDV;D.sv=SEEDV;return true}
/* lo que viene de la tienda manda siempre: WhatsApp, redes y datos de cobro */
function matsTiles(){return["🎬|Clases grabadas|Aprendé a tu ritmo",MATS.allow.live?"🎥|En vivo por Zoom|Clases y dudas en vivo":"📚|Material|Guías para descargar",MATS.allow.examen?"🏅|Certificado|Con código verificable":"💬|Acompañamiento|Consultas por WhatsApp",MATS.allow.cuotas?"💳|Cuotas|Hasta 3 pagos":"📱|Desde el celular|Campus siempre abierto"].join("\n")}
function matsSync(d){d=d||D;if(!d||!d.site)return;var S=d.site;S.wa=MATS.wa||"";S.igU=MATS.ig||"";S.ig=MATS.ig||"";S.addr=MATS.addr||"";S.fbU=MATS.fb||"";S.ttU=MATS.tt||"";
 d.pay=d.pay||{};var p=MATS.pay||{};d.pay.alias=p.alias||"";d.pay.cbu=p.cbu||"";d.pay.titular=p.titular||"";d.pay.banco=p.banco||"";d.pay.mp=!!(p.mplink||MATS.mpauto)}
async function studioSync(){matsSync()}
matsSync();
function matsPayNote(){return'<div class="ban">Los datos de cobro (alias, CBU, titular y link de Mercado Pago) se toman de tu tienda, así no los cargás dos veces. <a href="'+MATS.admin+'/cobros" style="color:var(--g)"><b>Cambiarlos en «Cómo te pagan»</b></a></div>'}
function matsCur(){var p=(location.hash||"").split("/");var id=decodeURIComponent(p[2]||"");return D.students.filter(function(x){return x.id===id})[0]}
async function matsMP(){var u=MATS.pay&&MATS.pay.mplink;
 if(!MATS.mpauto){if(u){window.open(u,"_blank","noopener")}else toast("Pagá por transferencia y subí el comprobante");return}
 var s=matsCur();if(!s){toast("Volvé a elegir el curso");return}toast("Abriendo Mercado Pago…");
 for(var i=0;i<4&&!s.rid;i++){await cloudPush();if(!s.rid)await new Promise(function(r){setTimeout(r,800)})}
 if(!s.rid){toast("No se pudo conectar. Probá de nuevo.");return}
 try{var back=location.protocol==="https:"?location.origin+location.pathname+"?mp="+encodeURIComponent(s.id)+location.hash:undefined;
  var r=await fetch(SB_URL+"/functions/v1/mats-mp",{method:"POST",headers:{"content-type":"application/json",apikey:SB_KEY,authorization:"Bearer "+SB_KEY},body:JSON.stringify({action:"curso",slug:MATS.slug,sid:s.rid,email:s.mail||s.email,back:back})});
  var j=await r.json();if(j.url){location.assign(j.url);return}
  toast(j.error==="MP_NO_CONFIGURADO"&&u?"Abrimos el link de pago":"No se pudo abrir Mercado Pago. Probá por transferencia.");if(j.error==="MP_NO_CONFIGURADO"&&u)window.open(u,"_blank","noopener")}catch(e){toast("No se pudo conectar. Probá de nuevo.")}}
/* vuelta de Mercado Pago: esperar la acreditación y mostrar el acceso */
(function(){var m=/[?&]mp=([^&#]+)/.exec(location.search);if(!m)return;var id=decodeURIComponent(m[1]),n=0;
 history.replaceState(null,"",location.pathname+location.hash);
 var chk=async function(){n++;var s=D.students.filter(function(x){return x.id===id})[0];if(!s||!s.rid||!CL.sb){if(n<15)setTimeout(chk,2000);return}
  var r=await CL.sb.rpc("aca_cred",{p_business:BIZ,p_id:s.rid,p_email:s.mail||s.email});var d=r.data;
  if(d&&d.status==="pagado"){Object.assign(s,(d.s||{}),{id:s.id,rid:s.rid,st:"pagado"});saveLocal();var pass=d.pass||"(la que ya usás)";
   var o=modal('<h2>¡Pago acreditado!</h2><p class="m">Tu acceso al campus ya está listo. Guardá estos datos:</p><div class="card"><div class="m" style="font-size:13px">Usuario</div><b style="overflow-wrap:anywhere">'+esc(d.login)+'</b><div class="m" style="font-size:13px;margin-top:8px">Clave'+(d.pass?" temporal":"")+'</div><b>'+esc(pass)+'</b></div><button class="btn w g" id="mpgo">Entrar al campus</button>');
   $("#mpgo",o).onclick=function(){o.remove();nav("#/ingresar/"+encodeURIComponent(d.login))};return}
  if(d&&d.status==="senia"){Object.assign(s,(d.s||{}),{id:s.id,rid:s.rid,st:"senia"});saveLocal();toast("¡Seña acreditada! Tu lugar está reservado.");render();return}
  if(n<20)setTimeout(chk,3000);else toast("Tu pago se está acreditando. Te avisamos por WhatsApp.")};
 setTimeout(chk,1500)})();
function matsCanAdd(){var n=(D.courses||[]).filter(function(c){return!c.src}).length;if(MATS.max!=null&&n>=MATS.max){toast("Tu plan incluye hasta "+MATS.max+" cursos. Para sumar más, escribinos.");return false}return true}
/* alta de el estudiante con la base de Mats (misma cuenta si ya tiene una) */
function matsGrant(rid){return CL.sb.rpc("academia_grant",{p_student:rid}).then(function(r){if(r.error)return{data:null,error:r.error};var d=r.data||{};if(d.ok&&d.existing)d.password="(la que ya usás)";return{data:d,error:null}})}
async function matsSelf(e){var u=CL.ses&&CL.ses.user;if(u&&String(u.email||"").toLowerCase()===e)return{data:{ok:true},error:null};var r=await CL.sb.auth.updateUser({email:e});return r.error?{data:{ok:false,error:"No se pudo guardar el correo"},error:null}:{data:{ok:true},error:null}}
/* fotos que sube el dueño: al almacenamiento de la tienda (livianas), no dentro del texto */
function shrink(f,cb){shrink_o(f,function(d){if(!(CL&&CL.sb&&CL.owner&&/^data:image/.test(d))){cb(d);return}
 fetch(d).then(function(r){return r.blob()}).then(function(bl){var path=BIZ+"/academia/"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+".jpg";
  return CL.sb.storage.from("media").upload(path,bl,{contentType:"image/jpeg",cacheControl:"31536000"}).then(function(up){cb(up.error?d:CL.sb.storage.from("media").getPublicUrl(path).data.publicUrl)})}).catch(function(){cb(d)})})}
/* ===== Campus ordenado tipo plataforma (pedido de Maty) ===== */
(function(){var st=document.createElement("style");st.textContent=
".cx .cxh{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:6px 0 16px}.cx .cxh h2{margin:2px 0 0}.cxb{display:flex;gap:8px;flex-wrap:wrap}"+
".cxg{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.cxc{border:1px solid var(--l);border-radius:18px;overflow:hidden;background:rgba(255,255,255,.03);display:flex;flex-direction:column}"+
".cxc img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}.cxc .in{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;flex:1}.cxc h3{margin:0;font-size:17px;line-height:1.3}"+
".cxp{height:8px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}.cxp i{display:block;height:100%;background:linear-gradient(90deg,var(--b),var(--g));border-radius:9px}"+
".cxm{font-size:13px;opacity:.75}.cxs{font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--g);font-weight:600;margin:22px 0 10px}"+
".cxbk{background:none;border:0;color:var(--g);font:inherit;font-size:14px;cursor:pointer;padding:0;margin:0 0 10px}"+
".cxhero{border:1px solid var(--l);border-radius:18px;padding:16px;margin-bottom:12px;background:linear-gradient(135deg,rgba(var(--mbr),.14),rgba(var(--mbr),.02))}.cxhero h2{margin:4px 0 10px;font-size:22px}"+
".cxt{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px;padding-bottom:2px}.cxt button{flex:none;border:1px solid var(--l);background:none;color:inherit;border-radius:99px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer}.cxt button.on{background:var(--b);border-color:var(--b);color:#fff;font-weight:600}"+
".cxl{display:grid;gap:12px}@media(min-width:900px){.cxl{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:start}.cxl .cxside{position:sticky;top:12px;max-height:80vh;overflow:auto}}"+
".cxk{font-size:12px;opacity:.7;margin-bottom:4px}.cxnav{display:flex;gap:8px;margin-top:12px}.cxnav .btn{flex:1}"+
".cxmod{border-bottom:1px solid var(--l)}.cxmod:last-child{border-bottom:0}.cxmod summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:8px;padding:12px 4px;font-weight:600}.cxmod summary::-webkit-details-marker{display:none}.cxmod summary small{opacity:.65;font-weight:400}"+
".cxli{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:12px;cursor:pointer;font-size:14px}.cxli:hover{background:rgba(255,255,255,.04)}.cxli.on{background:rgba(var(--mbr),.16)}"+
".cxn{flex:none;width:26px;height:26px;border-radius:50%;border:1px solid var(--l);display:flex;align-items:center;justify-content:center;font-size:12px}.cxli.ok .cxn{background:#10b981;border-color:#10b981;color:#fff}"+
".cxst{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--l)}.cxst:last-child{border-bottom:0}.cxst .cxn{width:30px;height:30px}.cxst.ok .cxn{background:#10b981;border-color:#10b981;color:#fff}"+
".cxrow{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--l);font-size:14px}.cxrow:last-child{border-bottom:0}"+
".wz .wzs{display:flex;gap:6px;margin:4px 0 14px}.wz .wzs i{flex:1;height:5px;border-radius:5px;background:rgba(255,255,255,.12)}.wz .wzs i.on{background:var(--g)}.wz .l{margin-top:10px}.wz .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}"+
".ov{z-index:80}.wzimg{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:16px;border:1px solid var(--l);margin:8px 0}.wzl{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--l);font-size:14px}.wzl>span{flex:1;min-width:0}.wzl>span.cxn{flex:none;width:26px}";
document.head.appendChild(st)})();
var cxCur="",cxTab="clases";
function cxOk(s,c){return s.st==="pagado"||(s.st==="senia"&&!!(c&&c.accs))}
function cxLeft(s){return s.exp?Math.ceil((s.exp-Date.now())/DAY):9999}
function cxLs(c){return D.lessons.filter(function(l){return l.cid===c.id})}
function cxDone(s,l){return!!D.done[s.email+l.id]}
function cxNext(s,ls){return ls.filter(function(l){return!cxDone(s,l)})[0]||ls[ls.length-1]}
function player(l){if(!l)return"";var pre='<div class="cxk">'+esc(l.mod||"")+'</div><h3 style="margin:0 0 10px">'+esc(l.t)+'</h3>';
 if(l.type==="yt")return pre+'<div class="vid" id="lv" data-v="'+esc(l.v)+'"><img src="https://i.ytimg.com/vi/'+esc(l.v)+'/hqdefault.jpg" alt=""><div class="pp">▶</div></div>'+(l.d?'<p class="m" style="margin:12px 0 0;font-size:14px;line-height:1.55">'+esc(l.d)+'</p>':"");
 if(l.type==="pdf"){var u=/^https?:\/\//.test(l.v)?l.v:"";return pre+'<div class="c" style="padding:22px;border:1px dashed var(--l);border-radius:16px;text-align:center"><b>Material de la clase</b><p class="m" style="font-size:13px">'+esc(l.d||"Descargalo y guardalo para repasar cuando quieras.")+'</p>'+(u?'<a class="btn g" target="_blank" rel="noopener" href="'+esc(u)+'">Abrir material</a>':'<span class="m">Pronto disponible</span>')+'</div>'}
 return pre+'<img src="'+esc(im(l.v))+'" alt="" style="width:100%;border-radius:14px">'+(l.d?'<p class="m" style="margin:12px 0 0;font-size:14px">'+esc(l.d)+'</p>':"")}
function cxCard(s){var c=course(s.cid);if(!c)return"";
 if(!cxOk(s,c))return'<div>'+statusHtml(s,c)+'</div>';
 if(c.tipo!=="online")return'<div class="card"><span class="tag ok">✓ '+(c.tipo==="mentoria"?"Mentoría confirmada":"Lugar confirmado")+'</span><h3>'+esc(c.t)+'</h3>'+lines(c.dates).map(function(x){return'<div class="m" style="font-size:13px">• '+esc(x)+'</div>'}).join("")+'</div>';
 if(s.paused)return'<div class="card"><span class="tag w">Acceso en pausa</span><h3>'+esc(c.t)+'</h3><p class="m">Tu cuota está vencida. Pagala y se reactiva al instante.</p><button class="btn s g" onclick="nav(\'#/saldo/'+s.id+'\')">Pagar cuota</button></div>';
 if(cxLeft(s)<=0)return'<div class="card"><span class="tag w">Acceso vencido</span><h3>'+esc(c.t)+'</h3><p class="m">Tu acceso venció el '+fdate(s.exp)+'.</p><button class="btn s g" onclick="nav(\'#/pago/'+c.id+'\')">Renovar acceso</button></div>';
 var ls=cxLs(c),dn=ls.filter(function(l){return cxDone(s,l)}).length,pc=ls.length?Math.round(dn*100/ls.length):0,nx=ls.length?cxNext(s,ls):null;
 return'<div class="cxc"><img src="'+esc(im(c.img))+'" alt=""><div class="in"><h3>'+esc(c.t)+'</h3><div class="cxp"><i style="width:'+pc+'%"></i></div><div class="cxm">'+dn+' de '+ls.length+' clases · '+pc+'%</div>'+
  (nx&&dn>0&&dn<ls.length?'<div class="cxm">Seguís en: <b>'+esc(nx.t)+'</b></div>':"")+
  '<button class="btn w g" style="margin-top:auto" data-cx="'+s.id+'">'+(!ls.length?"Ver curso":dn===0?"Empezar el curso":dn===ls.length?"Repasar el curso":"Seguir donde dejé")+'</button></div></div>'}
function cxCourse(s){var c=course(s.cid),ls=cxLs(c),dn=ls.filter(function(l){return cxDone(s,l)}).length,pc=ls.length?Math.round(dn*100/ls.length):0,left=cxLeft(s),cu=s.cuotas>1&&s.paidN<s.cuotas,owe=Math.max((s.total||0)-(s.paid||0),0);
 var hasEx=exHas(c),passed=exPass(s,c),sel=ls.filter(function(l){return l.id===D.sel})[0]||(ls.length?cxNext(s,ls):null),ix=sel?ls.indexOf(sel):-1;
 var h='<button class="cxbk" id="cxback">← Mis cursos</button><div class="cxhero"><div class="kick">Curso</div><h2>'+esc(c.t)+'</h2><div class="cxp"><i style="width:'+pc+'%"></i></div><div class="cxm" style="margin-top:6px">'+dn+' de '+ls.length+' clases completas · '+pc+'%'+(s.exp&&left<9999?' · Acceso hasta el '+fdate(s.exp):"")+'</div>'+
  (cxComu(c)?'<a class="btn w ok" style="margin-top:12px" target="_blank" rel="noopener" href="'+esc(cxComu(c))+'">'+cxComuLbl(cxComu(c))+'</a>':"")+
  (s.st==="senia"?'<div class="ban" style="margin-top:10px">Tenés el saldo pendiente: '+money(owe)+' · <a href="#/saldo/'+s.id+'" style="text-decoration:underline">Pagar saldo</a></div>':cu?'<div class="ban" style="margin-top:10px">Cuota '+(s.paidN+1)+' de '+s.cuotas+' vence el '+fdate(s.due)+' · <a href="#/saldo/'+s.id+'" style="text-decoration:underline">Pagar cuota</a></div>':"")+'</div>';
 var T=[["clases","Clases"],["materiales","Materiales"],["certificado","Certificado"],["pagos","Pagos"]];if(!P("examen")&&!ls.length)T.splice(2,1);
 h+='<div class="cxt">'+T.map(function(t){return'<button data-tab="'+t[0]+'" class="'+(cxTab===t[0]?"on":"")+'">'+t[1]+'</button>'}).join("")+'</div>';
 if(cxTab==="clases"){if(!ls.length)return h+'<div class="card m">Todavía no hay clases cargadas. Te avisamos cuando estén.</div>';
  var mods=modsOf(c.id);
  h+='<div class="cxl"><div class="card"><div class="cxk">Clase '+(ix+1)+' de '+ls.length+'</div>'+player(sel)+'<div class="cxnav">'+(ix>0?'<button class="btn o" id="cxprev">← Anterior</button>':"")+
   (cxDone(s,sel)?(ix<ls.length-1?'<button class="btn g" id="cxgo">Siguiente clase →</button>':'<button class="btn o" data-dn="'+esc(s.email+sel.id)+'">✓ Vista · desmarcar</button>'):'<button class="btn g" id="cxok">'+(ix<ls.length-1?"Vista, siguiente →":"Marcar como vista")+'</button>')+'</div>'+
   (pc===100?'<div class="ban" style="margin-top:12px">¡Terminaste todas las clases! '+(hasEx&&!passed?'Ya podés rendir el examen final en la pestaña Certificado.':'Descargá tu certificado en la pestaña Certificado.')+'</div>':"")+'</div>'+
   '<div class="card cxside"><b style="display:block;margin-bottom:4px">Contenido del curso</b>'+mods.map(function(m,mi){var ml=ls.filter(function(l){return l.mod===m}),md=ml.filter(function(l){return cxDone(s,l)}).length;
    return'<details class="cxmod"'+((sel&&sel.mod===m)||mods.length<3?" open":"")+'><summary><span>'+esc(m||"Clases")+'</span><small>'+md+'/'+ml.length+'</small></summary>'+ml.map(function(l){var n=ls.indexOf(l)+1;return'<div class="cxli'+(sel&&sel.id===l.id?" on":"")+(cxDone(s,l)?" ok":"")+'" data-l="'+l.id+'"><span class="cxn">'+(cxDone(s,l)?"✓":n)+'</span><span style="flex:1">'+esc(l.t)+'</span><small class="cxm">'+((l.type==="yt"||l.type==="ext")?"Video":l.type==="pdf"?"Material":"Imagen")+'</small></div>'}).join("")+'</details>'}).join("")+'</div></div>'}
 if(cxTab==="materiales"){var mt=ls.filter(function(l){return l.type!=="yt"&&l.type!=="ext"});
  h+='<div class="card">'+(mt.length?mt.map(function(l){var u=l.type==="pdf"&&/^https?:\/\//.test(l.v)?l.v:"";return'<div class="cxrow"><span><b>'+esc(l.t)+'</b><br><small class="cxm">'+esc(l.mod||"")+'</small></span>'+(u?'<a class="btn s g" target="_blank" rel="noopener" href="'+esc(u)+'">Abrir</a>':'<button class="btn s o" data-l="'+l.id+'" data-go="1">Ver</button>')+'</div>'}).join(""):'<p class="m" style="margin:0">Este curso no tiene materiales para descargar. Todo está en las clases.</p>')+'</div>'}
 if(cxTab==="certificado"){var st1=pc===100,st2=!hasEx||passed,auto=!!c.certAuto,ok=certOk(s,c,pc,passed),n=1;
  var row=function(on,t,sub,extra){var k=n++;return'<div class="cxst'+(on?" ok":"")+'"><span class="cxn">'+(on?"✓":k)+'</span><div style="flex:1"><b>'+t+'</b><div class="cxm">'+sub+'</div>'+(extra||"")+'</div></div>'};
  h+='<div class="card">'+row(st1,"Completá todas las clases",dn+" de "+ls.length+" vistas")+
   (hasEx?row(passed,exTitle(c),exSub(s,c),st1&&!passed?exBtn(s,c):""):"")+
   (auto?"":row(!!s.certOk,"La academia aprueba tu certificado",s.certOk?"Aprobado el "+fdate(s.certAt||Date.now()):st1&&st2?"Ya terminaste. "+esc(MATS.name)+" lo revisa y te avisa.":"Cuando termines, lo revisa "+esc(MATS.name)+"."))+
   row(ok,"Descargá tu certificado","En PDF, con tu nombre y un código para verificarlo.",ok?'<button class="btn g" style="margin-top:10px" data-certpdf="'+s.id+'">Descargar certificado (PDF)</button>':"")+'</div>'}
 if(cxTab==="pagos"){var R=function(k,v){return'<div class="cxrow"><span class="cxm">'+k+'</span><b>'+v+'</b></div>'};
  h+='<div class="card">'+R("Pedido",esc(s.ord||"-"))+R("Total del curso",money(s.total||0))+R("Pagado",money(Math.min(s.paid||0,s.total||0)))+(s.cuotas>1?R("Cuotas",(s.paidN||0)+" de "+s.cuotas+" pagas"):"")+(owe>0?R(s.st==="senia"?"Saldo pendiente":"Te falta pagar",money(owe)):"")+(s.exp&&left<9999?R("Acceso hasta",fdate(s.exp)):"")+
   (owe>0?'<button class="btn w g" style="margin-top:12px" onclick="nav(\'#/saldo/'+s.id+'\')">'+(s.st==="senia"?"Pagar saldo":"Pagar cuota")+'</button>':'<p class="m" style="font-size:13px;margin:12px 0 0">Estás al día. Los comprobantes te llegan por mail con cada pago.</p>')+'</div>'}
 return h}
function campus(){var me=D.me?find(D.me):[];
 if(!me.length){D.me="";loginView();return}
 if(me.some(function(s){return s.must})){forcePass();return}
 var first=me.filter(function(s){return s.pass})[0]||me[0],rc=D.codes.filter(function(x){return x.ref===D.me})[0],uses=D.refUses.filter(function(u){return rc&&u.code===rc.code}).length;
 var cur=me.filter(function(s){var c=course(s.cid);return s.id===cxCur&&c&&c.tipo==="online"&&cxOk(s,c)&&!s.paused&&cxLeft(s)>0})[0];
 var h=head()+'<div class="w cx" style="padding-top:22px"><div class="cxh"><div><div class="kick">Campus · '+esc(MATS.name)+'</div><h2>Hola, '+esc(me[0].name.split(" ")[0])+'</h2></div><div class="cxb"><button class="btn s g" id="mcs">📚 Mis cursos</button><button class="btn s o" id="ins"'+(acaInstalled()?' style="display:none"':'')+'>Instalar app</button><button class="btn s o" id="ac">Mi cuenta</button><button class="btn s o" id="so">Salir</button></div></div>';
 if(cur)h+=cxCourse(cur);
 else{h+='<div class="cxs">Mis cursos</div><div class="cxg">'+me.map(cxCard).join("")+'</div>';
  var ext=liveHtml(me);if(me.some(function(s){return cxOk(s,course(s.cid))})){
   if(P("resenas"))ext+=revCard();
   if(P("comu")&&D.site.comu)ext+='<div class="card row"><div><b>Comunidad de estudiantes</b><div class="m" style="font-size:13px">Compartí tus trabajos y resolvé dudas</div></div><a class="btn s g" target="_blank" rel="noopener" href="'+esc(D.site.comu)+'">Unirme</a></div>';
   if(P("ref")&&rc)ext+='<div class="card"><h3>Recomendá la academia</h3><p class="m" style="font-size:13px">Con tu código tienen '+rc.val+'% off y vos sumás beneficios.</p>'+cpy(["Tu código",rc.code])+'<div class="row" style="margin:6px 0 0"><span class="m" style="font-size:12px">Lo usaron: <b>'+uses+'</b></span><a class="btn s ok" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent("Mirá la academia de "+MATS.name+"! Con mi código "+rc.code+" tenés "+rc.val+"% de descuento "+location.origin+location.pathname)+'">Compartir por WhatsApp</a></div></div>'}
  if(ext)h+='<div class="cxs">Más para vos</div>'+ext}
 app.innerHTML=h+'</div>';wire();A("[data-cp]",cpf);
 $("#so").textContent="Cerrar sesión";$("#so").onclick=function(){cxCur="";logoutAll();toast("Sesión cerrada");nav("#/ingresar")};$("#ac").onclick=function(){account(first)};$("#ins").onclick=installApp;$("#mcs").onclick=function(){myCourses(me)};
 A("[data-cx]",function(b){b.onclick=function(){cxCur=b.getAttribute("data-cx");cxTab="clases";D.sel=null;campus();window.scrollTo(0,0)}});
 var bk=$("#cxback");if(bk)bk.onclick=function(){cxCur="";campus();window.scrollTo(0,0)};
 A("[data-tab]",function(b){b.onclick=function(){cxTab=b.getAttribute("data-tab");campus()}});
 A("[data-l]",function(x){x.onclick=function(){D.sel=x.getAttribute("data-l");cxTab="clases";save();campus();var p=document.querySelector(".cxl");if(p&&window.innerWidth<900)p.scrollIntoView({behavior:"smooth"})}});
 if(cur){var c=course(cur.cid),ls=cxLs(c),sel=ls.filter(function(l){return l.id===D.sel})[0]||(ls.length?cxNext(cur,ls):null),ix=sel?ls.indexOf(sel):-1;
  var go=function(k){if(ls[k]){D.sel=ls[k].id;save();campus();window.scrollTo(0,0)}};
  var ok=$("#cxok");if(ok)ok.onclick=function(){D.done[cur.email+sel.id]=true;save();if(ix<ls.length-1)go(ix+1);else campus()};
  var nx=$("#cxgo");if(nx)nx.onclick=function(){go(ix+1)};var pv=$("#cxprev");if(pv)pv.onclick=function(){go(ix-1)}}
 A("[data-dn]",function(b){b.onclick=function(){var i=b.getAttribute("data-dn");D.done[i]=!D.done[i];save();campus()}});
 A("[data-cert]",function(b){b.onclick=function(){cert(D.students.filter(function(x){return x.id===b.getAttribute("data-cert")})[0])}});
 A("[data-ex]",function(b){b.onclick=function(){var s=D.students.filter(function(x){return x.id===b.getAttribute("data-ex")})[0];examModal(s,course(s.cid))}});
 A("[data-rl]",function(b){b.onclick=function(){var l=D.lives.filter(function(x){return x.id===b.getAttribute("data-rl")})[0];l.res.push(D.me);save();toast("Lugar reservado ✓");campus()}});
 var lv=$("#lv");if(lv)lv.onclick=function(){lv.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+esc(lv.getAttribute("data-v"))+'?autoplay=1&rel=0&modestbranding=1" allow="autoplay;encrypted-media;fullscreen" allowfullscreen></iframe>'}}
/* ===== Asistente paso a paso para crear un curso (panel del dueño) ===== */
function wizCourse(){if(!matsCanAdd())return;
 var W={n:1,c:{id:"c"+Date.now(),tipo:"online",act:false,img:"k:aca",t:"",sub:"",price:0,oldp:0,vid:"",sample:"",desc:"",learn:"",mods:"",who:"",dates:"",cupos:0,faqs:"",cuotas:1,sen:"",accs:false},ls:[],mod:"Módulo 1"};
 var o=modal('<div class="wz" id="wz"></div>');o.onclick=null;var B=$("#wz",o);
 var V=function(id){var e=$("#"+id,o);return e?e.value.trim():""};
 var keep=function(){var c=W.c;if(W.n===1){c.t=V("w_t");c.sub=V("w_s");c.desc=V("w_d");c.tipo=V("w_y")||"online";c.price=Number(V("w_p").replace(/\D/g,""))||0;c.oldp=Number(V("w_o").replace(/\D/g,""))||0;
   var cq=$("#w_c",o);if(cq)c.cuotas=Number(cq.value)||1;c.sen=V("w_e").replace(/\D/g,"");var a=$("#w_a",o);c.accs=!!(a&&a.checked);c.dates=V("w_f");var cm=$("#w_cm",o);if(cm)W.cm=cm.value.trim()}
   if(W.n===3){var du=$("#w_du",o);if(du){var dd={m:6,d:30,y:1,c:8}[du.value]||1;c.dur=du.value?{u:du.value,n:c.dur&&c.dur.u===du.value?Math.max(1,Number(V("w_dn"))||dd):dd}:null;if(!c.dur)delete c.dur}var em=$("#w_em",o);if(em)c.exMode=em.value;var sn=$("#w_sn",o);if(sn)c.showN=sn.checked}};
 var steps=["Datos y precio","Foto","Duración y examen","Publicar"];
 /* Usabilidad 9: vista previa en vivo de la tarjeta del curso */
 function pvCard(c){var on=c.tipo==="online";return'<div class="cxc"><img src="'+esc(im(c.img))+'" alt=""><div class="in"><h3>'+esc(c.t||"Nombre del curso")+'</h3><div class="cxm">'+esc(c.sub||"")+'</div><div><b>'+(c.price?money(c.price):"$ —")+'</b>'+(c.oldp&&c.oldp>c.price?' <s class="cxm">'+money(c.oldp)+'</s>':"")+'</div><div class="cxm">'+(on?"Online · "+durTxt(c):"Presencial")+(Number(c.cuotas)>1?" · "+c.cuotas+" cuotas":"")+(on&&c.accs?" · Entra con la seña":"")+'</div></div></div>'}
 function draw(){var c=W.c,on=c.tipo==="online";var h='<div class="row"><h2 style="margin:0">Nuevo curso</h2><button class="btn s o" id="w_x">Cerrar</button></div><div class="cxm" style="margin-top:4px">Paso '+W.n+' de 4 · '+steps[W.n-1]+'</div><div class="wzs">'+steps.map(function(s,i){return'<i class="'+(i<W.n?"on":"")+'"></i>'}).join("")+'</div>';
  if(W.n<4)h+='<div class="mmpv" style="margin:2px 0 10px;text-align:center"><div class="cxm" style="font-size:10.5px;letter-spacing:.1em;margin:0 0 6px">👀 ASÍ SE VA A VER EN TU WEB</div><div id="w_pv" style="zoom:.58;width:420px;max-width:100%;margin:0 auto;text-align:left">'+pvCard(c)+'</div></div>';
  if(W.n===1)h+='<label class="l">Nombre del curso * <small class="mmlim">máx. 70</small></label><input id="w_t" maxlength="70" value="'+esc(c.t)+'" placeholder="Ej: Curso de lifting de pestañas">'+
   '<label class="l">Frase corta (opcional) <small class="mmlim">máx. 90</small></label><input id="w_s" maxlength="90" value="'+esc(c.sub)+'" placeholder="Ej: De cero a profesional en 4 semanas">'+
   '<label class="l">¿Qué va a aprender? * <small class="mmlim">máx. 600</small></label><textarea id="w_d" rows="4" maxlength="600" placeholder="Contalo en 3 o 4 líneas, simple y claro">'+esc(c.desc)+'</textarea>'+
   '<label class="l">Modalidad</label><select id="w_y"><option value="online"'+(on?" selected":"")+'>Online, con campus y clases grabadas</option><option value="presencial"'+(!on?" selected":"")+'>Presencial</option></select>'+
   (!on?'<label class="l">Fechas, horario y lugar</label><textarea id="w_f" rows="2" placeholder="Una línea por dato">'+esc(c.dates)+'</textarea>':"")+
   '<div class="row2"><div><label class="l">Precio *</label><input id="w_p" inputmode="numeric" value="'+(c.price||"")+'" placeholder="45000"></div><div><label class="l">Precio antes (opcional)</label><input id="w_o" inputmode="numeric" value="'+(c.oldp||"")+'" placeholder="60000"></div></div>'+
   '<div class="row2">'+(P("cuotas")?'<div><label class="l">Cuotas</label><select id="w_c">'+[1,2,3,4,6].map(function(n){return'<option value="'+n+'"'+(Number(c.cuotas)===n?" selected":"")+'>'+(n===1?"Sin cuotas":n+" cuotas")+'</option>'}).join("")+'</select></div>':"")+'<div><label class="l">Seña (%)</label><input id="w_e" inputmode="numeric" value="'+esc(c.sen)+'" placeholder="'+(D.pay.senia||30)+'"></div></div>'+
   (on&&P("comu")?'<label class="l">Link de la comunidad (opcional)</label><input id="w_cm" value="'+esc(W.cm||"")+'" placeholder="Grupo de WhatsApp, Telegram o el que uses">':"")+
   (on?'<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="w_a" style="width:auto;margin-top:3px"'+(c.accs?" checked":"")+'><span>Con la seña ya puede entrar al campus<br><small class="cxm">Si lo dejás apagado, entra cuando termina de pagar.</small></span></label>':"");
  if(W.n===2)h+='<p class="m" style="font-size:14px;margin:0">Elegí la foto de portada. Se ve en la academia y en el campus.</p><img class="wzimg" src="'+esc(im(c.img))+'" alt=""><label class="btn w o" style="text-align:center;cursor:pointer">Subir foto<input type="file" accept="image/*" id="w_f2" style="display:none"></label><p class="cxm" style="font-size:12px;margin:8px 0 0">Ideal: cuadrada, 1080 × 1080, con buena luz. Podés cambiarla después.</p>';
  if(W.n===3)h+=(on?durHtml(c,"w_"):'<p class="m" style="font-size:14px">Los cursos presenciales no llevan vencimiento de acceso al campus.</p>')+
   (P("examen")?'<label class="l">Examen para el certificado</label><select id="w_em">'+[["","Sin examen"],["online","Examen online con preguntas"],["clase","Evaluación individual (clase 1 a 1)"]].map(function(x){return'<option value="'+x[0]+'"'+((c.exMode||"")===x[0]?" selected":"")+'>'+x[1]+'</option>'}).join("")+'</select><small class="cxm">Las preguntas o la forma de evaluar las cargás después en Cursos → 📝 Exámenes.</small>':"")+
   (on?'<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="w_sn" style="width:auto;margin-top:3px"'+(c.showN!==false?" checked":"")+'><span>Mostrar en la web cuántas clases tiene<br><small class="cxm">📍 Se ve en la página del curso (web de la academia) apenas cargás las clases. Si lo apagás, solo lo ven los estudiantes dentro del campus.</small></span></label>':"");
  if(W.n===4)h+='<div style="margin-bottom:12px">'+pvCard(c)+'</div>'+
   '<div class="mmw">📍 Si lo publicás, aparece en la <b>web de la academia</b> (Cursos disponibles) y en tu <b>tienda</b>, sección Formación. «Guardar sin publicar» lo deja solo en tu panel.</div>'+
   (on?'<div class="hint9" style="margin-top:10px"><b>Después: cargá las clases</b><span>Entrá a Cursos → 🎬 Clases, elegí este curso y sumá cada clase (YouTube no listado, Vimeo, Bunny, Drive o Loom). Podés publicar ahora y cargarlas cuando quieras.</span></div>':"");
  h+='<div class="cxnav" style="margin-top:16px">'+(W.n>1?'<button class="btn o" id="w_b">← Atrás</button>':"")+(W.n<4?'<button class="btn g" id="w_n">Siguiente →</button>':'<button class="btn o" id="w_save">Guardar sin publicar</button><button class="btn g" id="w_pub">Publicar curso</button>')+'</div>';
  B.innerHTML=h;
  if(W.n===1)A("#w_t,#w_s,#w_p,#w_o,#w_c,#w_d",function(x){x.oninput=x.onchange=function(){keep();var pv=$("#w_pv",o);if(pv)pv.innerHTML=pvCard(W.c)}});
  $("#w_x",o).onclick=function(){if(W.c.t&&!confirm("¿Cerrar sin guardar el curso?"))return;o.remove()};
  var y=$("#w_y",o);if(y)y.onchange=function(){keep();draw()};var du=$("#w_du",o);if(du)du.onchange=function(){keep();draw()};var dn=$("#w_dn",o);if(dn)dn.oninput=function(){var w=$("#w_dw",o);if(w)w.innerHTML=durWarn({u:$("#w_du",o).value,n:dn.value})};
  var b=$("#w_b",o);if(b)b.onclick=function(){keep();W.n--;draw()};
  var n=$("#w_n",o);if(n)n.onclick=function(){keep();if(W.n===1){if(!c.t){toast("Poné el nombre del curso");return}if(!c.desc){toast("Contá qué va a aprender");return}if(!c.price){toast("Poné el precio");return}}W.n++;draw()};
  var f=$("#w_f2",o);if(f)f.onchange=function(){if(!f.files[0])return;toast("Subiendo foto…");shrink(f.files[0],function(d){W.c.img=d;draw()})};
  var la=$("#w_la",o);if(la)la.onclick=function(){var m=V("w_m")||"Módulo 1",t=V("w_lt"),ty=V("w_ly"),v=V("w_lv");if(!t){toast("Poné el título de la clase");return}
   if(ty==="yt"){var id=ytId(v);if(!/^[A-Za-z0-9_-]{11}$/.test(id||"")){toast("Pegá el link del video de YouTube");return}v=id}else if(!/^https?:\/\//.test(v)){toast("Pegá el link del material");return}
   W.mod=m;W.ls.push({id:"l"+Date.now(),cid:W.c.id,mod:m,t:t,d:"",type:ty,v:v});draw()};
  A("[data-wr]",function(x){x.onclick=function(){W.ls.splice(Number(x.getAttribute("data-wr")),1);draw()}});
  var fin=function(pub){W.c.act=pub;if(W.cm&&/^https?:\/\//.test(W.cm)){D.comu=D.comu||{};D.comu[W.c.id]=W.cm}if(Number(W.c.cuotas)<=1)W.c.cuotas=1;D.courses.push(W.c);W.ls.forEach(function(l){D.lessons.push(l)});save();o.remove();toast(pub?"Curso publicado ✓ Ahora cargá las clases":"Curso guardado ✓");editId=null;panel()};
  var sv=$("#w_save",o);if(sv)sv.onclick=function(){fin(false)};var pb=$("#w_pub",o);if(pb)pb.onclick=function(){fin(true)}}
 draw()}
function pCursos(){if(editId){var c=course(editId);var h=repAll(pCursos_o(),c||{});
  if(c&&c.src)return'<div class="ban" style="margin-bottom:10px">Este curso se edita desde el panel de la tienda.</div><div style="pointer-events:none;opacity:.55">'+h+'</div>';
  var cob='<div class="card"><h3>Cobro y acceso</h3>'+(P("cuotas")?'<label class="l">Cuotas</label><select data-c="cuotas">'+[1,2,3,4,6].map(function(n){return'<option value="'+n+'"'+(Number(c.cuotas||1)===n?" selected":"")+'>'+(n===1?"Sin cuotas":n+" cuotas")+'</option>'}).join("")+'</select>':"")+
   '<label class="l">Seña (%) · vacío = la general ('+(D.pay.senia||30)+'%)</label><input data-c="sen" inputmode="numeric" value="'+esc(c.sen||"")+'">'+
   (c.tipo==="online"&&MATS.allow.comu!==false?'<label class="l">Link de la comunidad del curso</label><input id="cmu" value="'+esc((D.comu||{})[c.id]||"")+'" placeholder="Grupo de WhatsApp, Telegram o el que uses"><small class="cxm">Solo lo ven los estudiantes con acceso, dentro del campus.</small>':"")+
   (c.tipo==="online"?'<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-c="accs" style="width:auto;margin-top:3px"'+(c.accs?" checked":"")+'><span>Con la seña ya puede entrar al campus<br><small class="cxm">Apagado: entra cuando termina de pagar.</small></span></label>':"")+'</div>';
  return h.replace('<div style="display:flex;gap:8px;margin-top:14px">',cob.replace(/^<div class="card">/,'<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--l)">')+'<div style="display:flex;gap:8px;margin-top:14px">')}
 return'<button class="btn w g" id="wzn" style="margin-bottom:12px">+ Crear curso nuevo (paso a paso)</button>'+D.courses.map(function(c){var n=D.lessons.filter(function(l){return l.cid===c.id}).length;
  return'<div class="pr7"><img src="'+esc(im(c.img))+'" alt=""><div style="min-width:0;flex:1"><b>'+esc(c.t)+'</b><div class="m">'+tipoTag(c)+' · '+money(c.price)+' · '+(c.act?"Publicado":"Sin publicar")+(c.tipo==="online"?" · "+n+" clases":"")+'</div></div><div style="display:flex;flex-direction:column;gap:6px;flex:none"><button class="btn s o" data-e="'+c.id+'">Editar</button>'+(c.tipo==="online"?'<button class="btn s o" data-tc="1">Clases</button>':"")+'</div></div>'}).join("")}
document.addEventListener("click",function(e){var t=e.target;if(t&&t.id==="wzn"){wizCourse()}if(t&&t.getAttribute&&t.getAttribute("data-tc")){tab="clases";editId=null;panel();window.scrollTo(0,0)}});
/* ===== Alumnos: alta manual sin pago, nueva clave real, expulsar y volver a habilitar ===== */
var ACA_DOM="@alumnos.multimats.app";
function acaLogin(v){v=String(v||"").trim().toLowerCase();return v&&v.indexOf("@")<0?v.replace(/[^a-z0-9._-]/g,"")+ACA_DOM:v}
function acaShow(e){e=String(e||"");return e.slice(-ACA_DOM.length)===ACA_DOM?e.slice(0,-ACA_DOM.length):e}
(function(){try{if(CL&&CL.sb){var a=CL.sb.auth,si=a.signInWithPassword.bind(a);a.signInWithPassword=function(o){if(o&&o.email)o.email=acaLogin(o.email);return si(o)}}}catch(e){}})();
function acaWa(v){var d=String(v||"").replace(/\D/g,"");if(d.length===10)d="549"+d;else if(d.length===11&&d.charAt(0)==="0")d="549"+d.slice(1);else if(d.length===12&&d.indexOf("54")===0&&d.charAt(2)!=="9")d="549"+d.slice(2);return d}
function pAlumnos(){var out=pAlumnos_o().replace(/>Quitar<\/button>/g,">Expulsar</button>").replace(/<button class="ch" data-nk="([^"]+)"/g,'<button class="ch" data-vx="$1">📅 Vencimiento</button>$&'),ex=D.students.filter(function(s){return s.st==="rechazado"&&s.motivo==="Acceso retirado por la academia"}),act=D.students.filter(function(s){return s.st==="pagado"});
 out=noExpTxt(out);
 return'<div class="card" style="margin-bottom:12px"><div class="row" style="margin:0"><div><b>Dar acceso sin pago</b><div class="m" style="font-size:13px">Creás el usuario y la clave y se lo mandás por WhatsApp.</div></div><button class="btn s g" id="aln">+ Nuevo estudiante</button></div></div>'+
  '<details class="card mmdd" open><summary>🟢 Activos <span class="al9n" style="background:#10b981">'+act.length+'</span></summary>'+out+'</details>'+
  '<details class="card mmdd"><summary>⛔ Expulsados <span class="al9n" style="background:#6b7280">'+ex.length+'</span></summary>'+(ex.length?ex.map(function(s){var c=course(s.cid);return'<div class="row" style="margin:0;padding:10px 0;border-top:1px solid var(--l)"><div><b>'+esc(s.name)+'</b><div class="m" style="font-size:12px">'+esc(c?c.t:"")+'</div></div><div style="display:flex;gap:6px"><button class="btn s o" data-ra="'+s.id+'">Volver a habilitar</button><button class="mmx s" data-dx="'+s.id+'" data-dm="ex" title="Borrar del todo">✕</button></div></div>'}).join(""):'<p class="m" style="margin:8px 0 0">No hay estudiantes expulsados.</p>')+'</details>'}
function addStudent(){var cs=D.courses.filter(function(c){return!c.src&&c.tipo!=="pack"});if(!cs.length){toast("Primero creá un curso");return}
 var o=modal('<div class="row"><h2 style="margin:0">Nuevo estudiante</h2><button class="btn s o" id="x">Cerrar</button></div><p class="m" style="font-size:13px;margin:6px 0 0">Entra al campus sin pagar. Ideal para becas, regalos o para resolver un problema rápido.</p>'+
  '<label class="l">Nombre y apellido *</label><input id="a_n" placeholder="Ej: Sofía Pérez">'+
  '<label class="l">WhatsApp *</label><input id="a_w" inputmode="tel" placeholder="Ej: 11 2345 6789">'+
  '<label class="l">Curso</label><select id="a_c">'+cs.map(function(c){return'<option value="'+c.id+'">'+esc(c.t)+'</option>'}).join("")+'</select>'+
  '<label class="l">Usuario o email *</label><input id="a_u" autocapitalize="off" placeholder="Ej: sofiaperez o sofia@gmail.com"><small class="cxm">Con email le llega también el acceso por mail.</small>'+
  '<label class="l">Clave (vacío = la generamos)</label><input id="a_p" autocapitalize="off" placeholder="Mínimo 6 caracteres">'+
  '<label class="l">Acceso por</label><select id="a_m">'+[1,3,6,12,24].map(function(m){return'<option value="'+m+'"'+(m===(D.pay.meses||12)?" selected":"")+'>'+m+(m===1?" mes":" meses")+'</option>'}).join("")+'</select>'+
  '<button class="btn w ok" style="margin-top:14px" id="a_go">Crear acceso y enviar por WhatsApp</button>');
 o.onclick=null;$("#x",o).onclick=function(){o.remove()};
 $("#a_go",o).onclick=async function(){var b=this,n=$("#a_n",o).value.trim(),w=acaWa($("#a_w",o).value),cid=$("#a_c",o).value,u=$("#a_u",o).value.trim(),p=$("#a_p",o).value.trim(),m=Number($("#a_m",o).value)||12,lg=acaLogin(u);
  if(n.length<2){toast("Poné el nombre");return}if(w.length<10){toast("Poné el WhatsApp con código de área");return}
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lg)||acaShow(lg).length<3){toast("Poné un usuario (mínimo 3 letras) o un email");return}
  if(p&&p.length<6){toast("La clave necesita al menos 6 caracteres");return}
  if(D.students.some(function(x){return x.email===lg&&x.cid===cid&&x.st==="pagado"})){toast("Ya tiene acceso a ese curso");return}
  if(!(CL&&CL.sb)){toast("Sin conexión");return}
  b.disabled=true;b.textContent="Creando acceso…";
  var s={id:"s"+Date.now(),name:n,email:lg,user:acaShow(lg),wa:w,cid:cid,pay:"Alta manual",st:"pagado",ord:"AM-"+String(Date.now()).slice(-5),comp:"",pass:"",must:true,exp:Date.now()+m*30*DAY,at:Date.now(),total:0,paid:0,mode:"total",fase:"inicial",amt:0,free:true,extras:[]};
  try{var ins=await CL.sb.from("academia_students").insert({business_id:BIZ,name:n,email:lg,wa:w,course_id:cid,status:"pagado",data:{s:sOut(s),login:s.user}}).select("id").single();
   if(ins.error||!ins.data)throw ins.error||new Error("alta");s.rid=ins.data.id;D.students.push(s);CL.sh[s.id]=JSON.stringify(sOut(s));saveLocal();
   var r=await CL.sb.rpc("academia_set_pass",{p_student:s.rid,p_pass:p||null});var d=r.data||{};
   if(r.error||!d.ok){toast(d.error||"No se pudo crear la clave");b.disabled=false;b.textContent="Crear acceso y enviar por WhatsApp";return}
   o.remove();if(d.password)s.pass=d.password;altaModal(s,!d.password)}
  catch(e){cloudErr(e);toast("No se pudo crear el estudiante");b.disabled=false;b.textContent="Crear acceso y enviar por WhatsApp"}}}
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-rv],[data-nk],[data-ra],#aln"):null;if(!t)return;
 var byId=function(a){return D.students.filter(function(x){return x.id===t.getAttribute(a)})[0]};
 if(t.id==="aln"){e.preventDefault();addStudent();return}
 e.stopPropagation();e.preventDefault();
 if(t.hasAttribute("data-rv")){var s=byId("data-rv");if(!s||!confirm("¿Expulsar a "+s.name+"? Pierde el acceso al campus en el momento. Podés volver a habilitarlo cuando quieras."))return;s.st="rechazado";s.motivo="Acceso retirado por la academia";save();toast(mailOk(s)?"Estudiante expulsado. Le avisamos por mail.":"Estudiante expulsado. No tiene email: avisale por WhatsApp.");panel();return}
 if(t.hasAttribute("data-ra")){var r=byId("data-ra");if(!r)return;r.st="pagado";r.motivo="";if(!r.exp||r.exp<Date.now())r.exp=acaExpNew(r);save();toast(mailOk(r)?"Acceso habilitado de nuevo. Le avisamos por mail.":"Acceso habilitado de nuevo. No tiene email: avisale por WhatsApp.");panel();return}
 if(t.hasAttribute("data-nk")){var k=byId("data-nk");if(!k||!k.rid){toast("Esperá unos segundos y probá de nuevo");return}if(!confirm("¿Crear una clave nueva para "+k.name+"? La anterior deja de funcionar."))return;
  CL.sb.rpc("academia_set_pass",{p_student:k.rid,p_pass:null}).then(function(r){var d=r.data||{};if(r.error||!d.ok){toast(d.error||"No se pudo cambiar la clave");return}
   if(!d.password){toast("Esa cuenta también se usa en otro lado: que entre con «Olvidé mi contraseña»");return}k.pass=d.password;k.must=true;credModal(k,d.password)})}},true);

NEWMSG.alta="Hola {nombre}! Te damos la bienvenida a la academia de "+MATS.name+".\n\nYa tenés acceso al curso «{curso}».\n\nTus datos para ingresar:\nUsuario: {usuario}\nClave: {clave}\n\nEntrá desde acá: {link}\nLa primera vez te vamos a pedir que elijas tu propia clave.\n\nCualquier duda, respondé este mensaje.";
NEWMSG.altaYa="Hola {nombre}! Ya tenés acceso al curso «{curso}» en la academia de "+MATS.name+".\n\nEntrá con tu usuario {usuario} y tu clave de siempre desde acá: {link}\n\nSi no la recordás, tocá «Olvidé mi contraseña».";
function altaModal(s,ya){var c=course(s.cid),url=msgFor(s,ya?"altaYa":"alta",{clave:s.pass});
 var o=modal('<div class="row"><h2 style="margin:0">Acceso creado</h2><button class="btn s o" id="x">Cerrar</button></div><p class="m" style="overflow-wrap:anywhere">'+esc(s.name)+' · '+esc(c?c.t:"")+'</p>'+
  '<div class="card" style="margin:10px 0"><div class="cxrow"><span class="cxm">Usuario</span><b>'+esc(s.user||s.email)+'</b></div><div class="cxrow"><span class="cxm">Clave</span><b>'+(ya?"La que ya usa":esc(s.pass))+'</b></div><div class="cxrow"><span class="cxm">WhatsApp</span><b>+'+esc(s.wa)+'</b></div></div>'+
  '<a class="btn w ok" target="_blank" rel="noopener" href="'+url+'">Enviar el acceso por WhatsApp</a><p class="cxm" style="font-size:12px;margin:8px 0 0">El mensaje ya va escrito con el usuario, la clave y el link para entrar.</p>');
 $("#x",o).onclick=function(){o.remove();panel()};try{window.open(url,"_blank")}catch(e){}}
/* ===== Seguridad: el contenido de las clases solo lo recibe quien tiene acceso (lo decide la base) ===== */
function lessonPub(l){return{id:l.id,cid:l.cid,mod:l.mod,t:l.t,type:l.type}}
function pubState(){var o=pubState_o();o.lessons=(o.lessons||[]).map(lessonPub);delete o.comu;return o}
async function matsLessons(){if(!(CL&&CL.sb&&CL.ses))return;try{var r=await CL.sb.rpc("aca_lessons",{p_business:BIZ}),d=r.data||{};if(!r.error&&Array.isArray(d.lessons)){D.comu=d.comu||{};if(!(CL.owner&&!d.lessons.length&&(D.lessons||[]).some(function(l){return l.v})))D.lessons=d.lessons;CL.lh=JSON.stringify([D.lessons,D.comu]);saveLocal()}}catch(e){cloudErr(e)}}
async function cloudSession(){await cloudSession_o();await matsLessons()}
async function cloudPush(){await cloudPush_o();if(!(CL&&CL.sb&&CL.owner&&CL.ready))return;var h=JSON.stringify([D.lessons||[],D.comu||{}]);if(h===CL.lh)return;
 try{var r=await CL.sb.from("academia_lessons").upsert({business_id:BIZ,val:D.lessons||[],comu:D.comu||{},updated_at:new Date().toISOString()});if(!r.error)CL.lh=h;else cloudErr(r.error)}catch(e){cloudErr(e)}}
function logoutAll(){logoutAll_o();D.lessons=(D.lessons||[]).map(lessonPub);D.comu={};cxCur="";saveLocal()}

/* comunidad por curso: el link lo pone el dueño y solo lo reciben los estudiantes con acceso */
function cxComu(c){if(MATS.allow.comu===false||!c)return"";var u=(D.comu||{})[c.id]||"";return/^https?:\/\//.test(u)?u:""}
function cxComuLbl(u){return/wa\.me|whatsapp/i.test(u)?"Sumarme al grupo de WhatsApp":/t\.me|telegram/i.test(u)?"Sumarme al grupo de Telegram":/discord/i.test(u)?"Sumarme al Discord":"Sumarme a la comunidad"}
document.addEventListener("change",function(e){if(e.target&&e.target.id==="cmu"&&editId){var v=e.target.value.trim();if(v&&!/^https?:\/\//.test(v)){toast("Pegá el link completo (empieza con https://)");return}D.comu=D.comu||{};if(v){D.comu[editId]=v;D.perm=D.perm||{};D.perm.comu=true}else delete D.comu[editId];save();toast("Guardado")}});
/* ===== Recuperar clave: mail propio con link a /restablecer + código de 6 dígitos (como Luciana) ===== */
function forgotModal(pre){var o=modal('<div id="fg1"><h2>Recuperar tu clave</h2><p class="m">Escribí el correo con el que te inscribiste. Te mandamos un mail con un botón para crear tu clave nueva.</p><label class="l">Correo</label><input id="re" type="email" autocomplete="email" value="'+esc(pre&&pre.indexOf("@alumnos.")<0?pre:"")+'"><button class="btn w sb" style="margin-top:12px" id="rs">Enviarme el mail</button></div><div id="fg2" style="display:none"><h2>Revisá tu correo</h2><p class="m">Te mandamos un mail a <b id="fgm"></b>. Tocá «Crear mi clave nueva» y seguí los pasos. Si no lo ves en unos minutos, mirá en spam o promociones.</p><details style="margin-top:10px;background:none;border:0"><summary style="font-size:13px;font-weight:600;padding:6px 0;color:var(--g)">Prefiero escribir el código del mail</summary><label class="l">Código de 6 dígitos</label><input id="rc" inputmode="numeric" autocomplete="one-time-code" maxlength="8"><label class="l">Clave nueva (mínimo 8)</label><input id="rp" type="password" autocomplete="new-password"><button class="btn w sb" style="margin-top:12px" id="rv">Guardar clave nueva</button></details></div><button class="btn w o" style="margin-top:8px" id="rx">Cerrar</button>');
 $("#rx",o).onclick=function(){o.remove()};var em="";
 $("#rs",o).onclick=async function(){em=$("#re",o).value.trim().toLowerCase();if(!em||em.indexOf("@")<0){toast("Escribí tu correo");return}
  if(/@(estudiantes\.multimats\.app|campus\.mats\.invalid)$/.test(em)){toast("Ese usuario lo creó la academia. Pedile una clave nueva por WhatsApp.");if(MATS.wa)window.open("https://wa.me/"+MATS.wa+"?text="+encodeURIComponent("Hola! No recuerdo mi clave del campus. Mi usuario es "+em.split("@")[0]),"_blank");return}
  var b=$("#rs",o);b.disabled=true;b.textContent="Enviando…";
  try{var r=await fetch(MATS.sb.url+"/functions/v1/mats-recuperar",{method:"POST",headers:{"content-type":"application/json",apikey:MATS.sb.key},body:JSON.stringify({email:em,slug:MATS.slug})});if(!r.ok&&r.status!==200){var j=await r.json().catch(function(){return{}});if(j.error==="email"){b.disabled=false;b.textContent="Enviarme el mail";toast("Revisá el correo");return}}}catch(x){b.disabled=false;b.textContent="Enviarme el mail";toast("No pudimos enviar el mail. Probá en unos minutos.");return}
  $("#fgm",o).textContent=em;$("#fg1",o).style.display="none";$("#fg2",o).style.display="block";toast("Mail enviado")};
 $("#rv",o).onclick=async function(){var c=$("#rc",o).value.replace(/\s/g,""),p=$("#rp",o).value;if(c.length<6){toast("Escribí el código del mail");return}if(p.length<8){toast("La clave debe tener 8 caracteres o más");return}
  var v=await CL.sb.auth.verifyOtp({email:em,token:c,type:"recovery"});if(v.error){toast("El código no es válido o venció");return}
  var u=await CL.sb.auth.updateUser({password:p,data:{must_change:false}});await CL.sb.auth.signOut();CL.ses=null;if(u.error){toast("No se pudo cambiar: "+u.error.message);return}o.remove();toast("Clave actualizada. Ya podés ingresar.");ingresar();var iu=$("#iu");if(iu)iu.value=em}}
/* ===== Certificado profesional: lo aprueba la academia (o automático por curso), PDF en un clic, diseño propio opcional ===== */
var CW=1754,CH=1240;
function certOk(s,c,pc,passed){if(!s||!c)return false;var hasEx=exHas(c);if(c.certAuto)return pc===100&&(!hasEx||passed);return!!s.certOk}
function acaIni(){return String(MATS.name||"AC").split(/\s+/).filter(Boolean).slice(0,3).map(function(w){return w.charAt(0)}).join("").toUpperCase().replace(/[^A-Z0-9]/g,"")||"AC"}
function certCode(s){return s.certCode||(s.exam&&s.exam.code)||(acaIni()+"-CERT-"+String(s.ord||s.id||"").replace(/\D/g,"").slice(-5))}
function certImgLoad(src,cb){if(!src){cb(null);return}var i=new Image();i.crossOrigin="anonymous";i.onload=function(){cb(i)};i.onerror=function(){cb(null)};i.src=src}
function certFit(x,t,max,size,font){var fs=size;x.font=font.replace("$",fs);while(x.measureText(t).width>max&&fs>18){fs-=2;x.font=font.replace("$",fs)}return fs}
function certDraw(s,cb,sample){var c=course(s.cid)||{t:"Nombre del curso"},ls=c.id?cxLs(c)||[]:[],mods=modsOf(c.id||"").length,tpl=D.site&&D.site.certImg;
 var cv=document.createElement("canvas");cv.width=CW;cv.height=CH;var x=cv.getContext("2d"),gold=MATS.c||"#b8913f",ink="#1d1a15",mid=CW/2;
 var det=[ls.length?ls.length+" clases":"",mods>1?mods+" módulos":"","Modalidad "+(c.tipo==="presencial"?"presencial":"online"),s.exam&&s.exam.score?"Calificación final: "+s.exam.score+"%":""].filter(Boolean).join("   ·   ");
 var date=new Date(s.certAt||Date.now()).toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric"}),code=certCode(s),site=location.host+"/"+MATS.slug+"/academia";
 function body(y0,compact){x.textAlign="center";
  x.fillStyle="#6b6457";x.font="italic 34px Georgia,serif";x.fillText("Se certifica que",mid,y0);
  x.fillStyle=ink;certFit(x,s.name,1300,compact?78:88,"700 $px Georgia,serif");x.fillText(s.name,mid,y0+105);
  x.strokeStyle=gold;x.lineWidth=2;x.beginPath();x.moveTo(mid-460,y0+135);x.lineTo(mid+460,y0+135);x.stroke();
  x.fillStyle="#4a443a";x.font="400 30px Poppins,sans-serif";x.fillText("completó y aprobó el curso",mid,y0+200);
  x.fillStyle=ink;certFit(x,c.t,1380,50,"700 $px Poppins,sans-serif");x.fillText(c.t,mid,y0+272);
  x.fillStyle="#6b6457";x.font="400 25px Poppins,sans-serif";x.fillText(det,mid,y0+330)}
 function foot(){x.textAlign="center";x.fillStyle="#8a8273";x.font="400 20px Poppins,sans-serif";x.fillText("Código de verificación: "+code+"   ·   Verificalo en "+site,mid,CH-78)}
 certImgLoad(tpl?im(tpl):"",function(T){
  if(T){x.drawImage(T,0,0,CW,CH);body(520,true);
   x.textAlign="center";x.fillStyle="#4a443a";x.font="400 24px Poppins,sans-serif";x.fillText("Emitido el "+date,mid,915);foot();done();return}
  x.fillStyle="#fbf8f1";x.fillRect(0,0,CW,CH);
  x.strokeStyle=gold;x.lineWidth=14;x.strokeRect(40,40,CW-80,CH-80);x.lineWidth=2;x.strokeRect(68,68,CW-136,CH-136);
  [[68,68],[CW-68,68],[68,CH-68],[CW-68,CH-68]].forEach(function(p){x.fillStyle=gold;x.beginPath();x.arc(p[0],p[1],9,0,7);x.fill()});
  x.fillStyle="#14110d";x.fillRect(68,68,CW-136,190);
  certImgLoad(LOGO,function(L){
   if(L){var h=130,w=Math.min(L.width*h/L.height,560);h=w*L.height/L.width;x.drawImage(L,mid-w/2,163-h/2,w,h)}else{x.fillStyle="#fff";x.textAlign="center";x.font="700 48px Georgia,serif";x.fillText(MATS.name,mid,180)}
   x.textAlign="center";x.fillStyle=ink;x.font="700 96px Georgia,serif";try{x.letterSpacing="14px"}catch(e){}x.fillText("CERTIFICADO",mid,390);
   x.fillStyle=gold;x.font="700 26px Poppins,sans-serif";try{x.letterSpacing="10px"}catch(e){}x.fillText("DE FINALIZACIÓN",mid,440);try{x.letterSpacing="0px"}catch(e){}
   body(530,false);
   var by=1035;x.strokeStyle="#cfc4ae";x.lineWidth=2;
   x.beginPath();x.moveTo(190,by);x.lineTo(610,by);x.moveTo(CW-610,by);x.lineTo(CW-190,by);x.stroke();
   x.fillStyle=ink;x.font="400 28px Poppins,sans-serif";x.fillText(date,400,by-18);
   certFit(x,MATS.name,400,40,"italic $px Georgia,serif");x.fillText(MATS.name,CW-400,by-18);
   x.fillStyle="#8a8273";x.font="400 21px Poppins,sans-serif";x.fillText("Fecha de emisión",400,by+36);x.fillText("Academia "+MATS.name,CW-400,by+36);
   x.fillStyle=gold;x.beginPath();x.arc(mid,by-10,92,0,7);x.fill();x.strokeStyle="#fbf8f1";x.lineWidth=3;x.beginPath();x.arc(mid,by-10,78,0,7);x.stroke();
   x.fillStyle="#fff";certFit(x,acaIni(),120,54,"700 $px Georgia,serif");x.fillText(acaIni(),mid,by+2);x.font="700 13px Poppins,sans-serif";try{x.letterSpacing="3px"}catch(e){}x.fillText("CERTIFICADO",mid,by+30);try{x.letterSpacing="0px"}catch(e){}
   foot();done()})});
 function done(){var u="";try{u=cv.toDataURL("image/jpeg",.93)}catch(e){u=""}cb(u,cv)}}
/* PDF A4 horizontal con la imagen del certificado (sin librerías) */
function pdfFromJpeg(du){var b64=du.split(",")[1],bin=atob(b64),img=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)img[i]=bin.charCodeAt(i);
 var enc=function(t){var a=new Uint8Array(t.length);for(var i=0;i<t.length;i++)a[i]=t.charCodeAt(i)&255;return a};
 var parts=[],off=[],len=0,add=function(u){parts.push(u);len+=u.length};
 add(enc("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"));
 var cont="q 842 0 0 595.3 0 0 cm /Im0 Do Q";
 var objs=["<</Type/Catalog/Pages 2 0 R>>","<</Type/Pages/Kids[3 0 R]/Count 1>>","<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595.3]/Resources<</XObject<</Im0 4 0 R>>>>/Contents 5 0 R>>",null,"<</Length "+cont.length+">>\nstream\n"+cont+"\nendstream"];
 for(var k=0;k<objs.length;k++){off.push(len);if(objs[k]===null){add(enc("4 0 obj\n<</Type/XObject/Subtype/Image/Width "+CW+"/Height "+CH+"/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length "+img.length+">>\nstream\n"));add(img);add(enc("\nendstream\nendobj\n"))}else add(enc((k+1)+" 0 obj\n"+objs[k]+"\nendobj\n"))}
 var xr=len,t="xref\n0 6\n0000000000 65535 f \n"+off.map(function(o){return("0000000000"+o).slice(-10)+" 00000 n \n"}).join("")+"trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n"+xr+"\n%%EOF";add(enc(t));
 return new Blob(parts,{type:"application/pdf"})}
function certDownload(s){toast("Preparando tu certificado…");certDraw(s,function(u){if(!u){toast("No se pudo generar. Probá de nuevo.");return}
 var a=document.createElement("a");a.href=URL.createObjectURL(pdfFromJpeg(u));a.download="Certificado - "+String(s.name).replace(/[\\/:*?"<>|]/g,"")+".pdf";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000)})}
function cert(s){certDownload(s)}
function certPreview(s){certDraw(s,function(u){var o=modal('<div class="row"><h2 style="margin:0">Así se ve el certificado</h2><button class="btn s o" id="x">Cerrar</button></div>'+(u?'<img class="cmp" style="margin-top:10px;background:#fff" src="'+u+'" alt="">':'<p class="m">No se pudo mostrar la vista previa.</p>')+'<p class="m" style="font-size:12px;margin:8px 0 0">Ejemplo con datos de muestra. Cada estudiante lo descarga en PDF con su nombre, el curso y su código.</p>');$("#x",o).onclick=function(){o.remove()}})}
function certSample(){var c=D.courses.filter(function(c){return c.tipo!=="pack"})[0]||{id:"",t:"Nombre de tu curso"};return{id:"demo",name:"Nombre y Apellido",cid:c.id,ord:"AC-00123",certAt:Date.now(),exam:{score:95}}}
/* guía de medidas para quien sube su propio diseño */
function certGuide(){var cv=document.createElement("canvas");cv.width=CW;cv.height=CH;var x=cv.getContext("2d");x.fillStyle="#f6f1e6";x.fillRect(0,0,CW,CH);
 x.strokeStyle="#b8913f";x.setLineDash([18,12]);x.lineWidth=4;x.strokeRect(60,60,CW-120,CH-120);x.fillStyle="rgba(16,185,129,.12)";x.fillRect(150,440,CW-300,520);x.strokeStyle="#10b981";x.strokeRect(150,440,CW-300,520);x.setLineDash([]);
 x.textAlign="center";x.fillStyle="#1d1a15";x.font="700 44px Poppins,sans-serif";x.fillText("Tu logo, título y adornos (zona superior: 0 a 430 px)",CW/2,250);
 x.fillStyle="#047857";x.font="700 40px Poppins,sans-serif";x.fillText("ZONA LIBRE: acá el sistema escribe el nombre,",CW/2,640);x.fillText("el curso, los detalles y la fecha",CW/2,700);x.font="400 28px Poppins,sans-serif";x.fillText("Fondo claro y liso, sin textos (440 a 960 px de alto)",CW/2,770);
 x.fillStyle="#1d1a15";x.font="700 34px Poppins,sans-serif";x.fillText("Firma y sello (zona inferior, sin tapar el código de abajo)",CW/2,1040);
 x.fillStyle="#6b6457";x.font="400 26px Poppins,sans-serif";x.fillText("Medida: 1754 × 1240 px (A4 horizontal) · JPG o PNG · margen de 60 px",CW/2,1150);
 var a=document.createElement("a");a.href=cv.toDataURL("image/png");a.download="guia-certificado-1754x1240.png";document.body.appendChild(a);a.click();a.remove()}
function certUpload(f){if(!f)return;if(!/^image\//.test(f.type)){toast("Subí una imagen JPG o PNG");return}var r=new FileReader();r.onload=function(){var i=new Image();i.onload=function(){
  if(i.width<i.height){toast("El diseño tiene que ser horizontal (1754 × 1240 px)");return}
  var cv=document.createElement("canvas");cv.width=CW;cv.height=CH;var x=cv.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,CW,CH);var sc=Math.max(CW/i.width,CH/i.height),w=i.width*sc,h=i.height*sc;x.drawImage(i,(CW-w)/2,(CH-h)/2,w,h);
  cv.toBlob(function(bl){if(!(CL&&CL.sb&&CL.owner)){toast("Entrá como dueño para subirlo");return}var path=BIZ+"/academia/certificado-"+Date.now()+".jpg";toast("Subiendo diseño…");
   CL.sb.storage.from("media").upload(path,bl,{contentType:"image/jpeg",cacheControl:"31536000"}).then(function(up){if(up.error){toast("No se pudo subir");return}D.site.certImg=CL.sb.storage.from("media").getPublicUrl(path).data.publicUrl;save();toast("Listo: tu diseño ya se usa en los certificados");panel()})},"image/jpeg",.92)};i.src=r.result};r.readAsDataURL(f)}
function certCard(){var own=!!(D.site&&D.site.certImg);
 return'<div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:4px">Certificado de tu academia</h3><p class="m" style="font-size:13px;margin:0 0 10px">'+(own?"Estás usando <b>tu propio diseño</b>. El sistema le escribe a cada estudiante su nombre, el curso, los detalles, la fecha y el código.":"Usás el certificado profesional del sistema, con tu logo y el nombre de tu academia. Cada estudiante lo descarga en PDF con un clic, cuando vos lo aprobás.")+'</p>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn s g" id="crtv">Ver cómo queda</button>'+(own?'<button class="btn s o" id="crtx">Volver al del sistema</button>':'<label class="btn s o" style="cursor:pointer">Subir mi propio diseño<input type="file" id="crtu" accept="image/png,image/jpeg" style="display:none"></label>')+'</div>'+
  '<details style="margin-top:10px;background:none;border:0"><summary style="font-size:13px;font-weight:600;padding:6px 0;color:var(--g)">Cómo tiene que ser tu diseño</summary><ul class="m" style="font-size:13px;margin:8px 0 0;padding-left:18px;line-height:1.6"><li>Imagen horizontal de <b>1754 × 1240 px</b> (A4 apaisado), en JPG o PNG.</li><li>Arriba (hasta 430 px): tu logo, el título «Certificado» y los adornos que quieras.</li><li>Centro (de 440 a 960 px): <b>fondo claro y liso, sin textos</b>. Ahí el sistema escribe nombre y apellido, curso, detalles y fecha en letra oscura.</li><li>Abajo: firma y sello, dejando libres los últimos 120 px para el código de verificación.</li><li>Margen de 60 px en todo el borde para que nada se corte al imprimir.</li></ul><button class="btn s o" style="margin-top:8px" id="crtg">Descargar guía de medidas</button></details></div>'}
var _pCursosCert=pCursos;
pCursos=function(){var h=_pCursosCert();if(editId){var c=course(editId);if(c&&!c.src)h=h.replace('<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-c="accs"','<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-c="certAuto" style="width:auto;margin-top:3px"'+(c.certAuto?" checked":"")+'><span>Entregar el certificado solo al terminar<br><small class="cxm">Apagado: lo aprobás vos desde Estudiantes.</small></span></label><label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-c="accs"');return h}return certCard()+h};
function certList(){var L=D.students.filter(function(s){var c=course(s.cid);return s.st==="pagado"&&c&&c.tipo!=="pack"&&!c.certAuto});if(!L.length)return"";
 return'<details class="card" style="margin-bottom:12px"'+(L.some(function(s){return!s.certOk})?" open":"")+'><summary style="font-weight:700;cursor:pointer">Certificados para aprobar ('+L.filter(function(s){return!s.certOk}).length+')</summary><p class="m" style="font-size:12.5px;margin:6px 0 8px">Al aprobarlo, el estudiante lo descarga en PDF desde su campus.</p>'+
  L.map(function(s){var c=course(s.cid);return'<div class="cxrow"><span style="min-width:0"><b>'+esc(s.name)+'</b><br><small class="cxm">'+esc(c.t)+(s.exam&&s.exam.score?" · Examen "+s.exam.score+"%":"")+'</small></span>'+(s.certOk?'<span style="display:flex;gap:6px;flex:none"><button class="btn s o" data-crtp="'+s.id+'">Ver</button><button class="btn s o" data-crtn="'+s.id+'">Quitar</button></span>':'<button class="btn s ok" style="flex:none" data-crty="'+s.id+'">Aprobar</button>')+'</div>'}).join("")+'</details>'}
var _pAlumnosCert=pAlumnos;pAlumnos=function(){return certList()+_pAlumnosCert()};
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-certpdf],[data-crty],[data-crtn],[data-crtp],#crtv,#crtx,#crtg"):null;if(!t)return;
 var by=function(a){var id=t.getAttribute(a);return D.students.filter(function(x){return x.id===id})[0]};
 if(t.hasAttribute("data-certpdf")){var s=by("data-certpdf"),c=s&&course(s.cid),ls=c?cxLs(c):[],dn=ls.filter(function(l){return cxDone(s,l)}).length,pc=ls.length?Math.round(dn*100/ls.length):0;if(!certOk(s,c,pc,s&&s.exam&&s.exam.score>=D.pay.passPct)){toast("Tu certificado todavía no está aprobado");return}certDownload(s);return}
 if(t.id==="crtv"){certPreview(certSample());return}if(t.id==="crtg"){certGuide();return}
 if(t.id==="crtx"){if(!confirm("¿Volver al certificado del sistema?"))return;delete D.site.certImg;save();panel();return}
 if(t.hasAttribute("data-crtp")){certPreview(by("data-crtp"));return}
 if(t.hasAttribute("data-crty")){var s1=by("data-crty");if(!s1)return;s1.certOk=true;s1.certAt=Date.now();s1.certCode=certCode(s1);D.certs=(D.certs||[]).filter(function(x){return x.code!==s1.certCode});D.certs.push({code:s1.certCode,name:s1.name,cid:s1.cid,at:s1.certAt,score:(s1.exam&&s1.exam.score)||100});save();toast("Certificado aprobado");panel();return}
 if(t.hasAttribute("data-crtn")){var s2=by("data-crtn");if(!s2||!confirm("¿Quitar el certificado de "+s2.name+"?"))return;s2.certOk=false;D.certs=(D.certs||[]).filter(function(x){return x.code!==s2.certCode});save();toast("Certificado quitado");panel()}},true);
document.addEventListener("change",function(e){if(e.target&&e.target.id==="crtu")certUpload(e.target.files[0])});

/* Computadora y iPad horizontal (solo pantallas de 900 px o más: el celular no cambia). */
(function(){var st=document.createElement("style");st.textContent=
"@media(min-width:900px){.ban9{min-height:360px}.ban9 .in{width:100%;max-width:1050px;margin:0 auto;padding:32px 18px}.ban9 h1{font-size:44px}}";
document.head.appendChild(st)})();

/* Pie de la academia: igual al de las tiendas, con el logo oficial de Mats y su lema (sin «Multi Mats» ni teléfono). */
(function(){var st=document.createElement("style");st.textContent="footer{padding:14px 0 10px!important}body:has(footer .mm-by){padding-bottom:0!important}.mm-by{display:block;width:118px;margin:8px auto 0;opacity:.92}.mm-by img{display:block;width:100%;height:auto}.mm-byt{display:block;margin:4px auto 0;max-width:270px;font-size:11px;line-height:1.45;color:var(--m)}.mm-byt b{color:var(--g);font-weight:600}";document.head.appendChild(st);
function add(){document.querySelectorAll("footer .w").forEach(function(w){if(w.querySelector(".mm-by"))return;var a=document.createElement("a");a.className="mm-by";a.href="/";a.setAttribute("aria-label","Multi Mats: creá tu tienda gratis");a.innerHTML='<img src="/brand/mats-logo-foot.webp" alt="Mats · Estrategia. Creación. Evolución." width="600" height="217">';w.appendChild(a);var t=document.createElement("a");t.className="mm-byt";t.href="/";t.innerHTML='Tocá el logo y conocé Multi Mats: <b>creá tu tienda o tu academia gratis</b>.';w.appendChild(t)})}
add();new MutationObserver(add).observe(document.body,{childList:true,subtree:true})})();

/* ---------- Inicio del panel de la academia: primero lo que hay que aprobar, claro y en orden ---------- */
function rsHead(t,sub,n,hot){return'<div style="display:flex;align-items:center;gap:10px;margin:18px 0 8px"><h3 style="margin:0;font-size:18px">'+t+'</h3>'+(n?'<span class="al9n"'+(hot?'':' style="background:rgba(255,255,255,.12);color:inherit"')+'>'+n+'</span>':'')+'</div>'+(sub?'<p class="m" style="font-size:13px;margin:-2px 0 10px">'+sub+'</p>':'')}
function pResumen(){var S=D.students||[],now=Date.now(),
 ap=S.filter(function(s){return s.st==="pendiente"||s.pst==="pendiente"}).sort(function(a,b){return(b.at||0)-(a.at||0)}),
 mp=S.filter(function(s){return s.mp&&(s.st==="pagado"||s.st==="senia")&&now-(s.at||0)<7*DAY}).sort(function(a,b){return(b.at||0)-(a.at||0)}),
 sn=S.filter(function(s){return s.st==="senia"}),rs=S.filter(function(s){return s.st==="reservado"}),
 ld=alertsNew().filter(function(a){return a.tab==="leads"});
 var kp=function(n,t,hot){return'<div class="card" style="margin:0;padding:14px;'+(hot&&n?'border-color:var(--g);background:rgba(201,162,75,.1)':'')+'"><b style="display:block;font-size:26px;line-height:1.1'+(hot&&n?';color:var(--g)':'')+'">'+n+'</b><span style="font-size:12.5px;color:var(--m)">'+t+'</span></div>'};
 var h='<div style="display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">'+kp(ap.length,"Para aprobar",1)+kp(mp.length,"Pagaron por Mercado Pago (7 días)")+kp(sn.length,"Con seña, falta saldo")+kp(rs.length,"Inscriptos sin pagar")+'</div>';
 h+=rsHead("Para aprobar ahora",ap.length?"1. Tocá «Comprobante» y fijate que el monto coincida. 2. Tocá «Aceptar»: el estudiante recibe su usuario, su clave y el comprobante por mail al instante.":"",ap.length,1);
 h+=ap.length?ap.map(function(s){return'<div style="border:1px solid var(--g);border-left:5px solid var(--g);border-radius:14px;padding:4px 6px;margin:8px 0;background:rgba(201,162,75,.06)"><div style="display:flex;justify-content:space-between;padding:6px 8px 0"><span class="al9g">'+(s.pst==="pendiente"?"Cuota para aprobar":s.mode==="senia"?"Seña para aprobar":"Pago para aprobar")+'</span><span class="m" style="font-size:12px">'+ago(s.at||now)+'</span></div>'+pagoCard(s,"ver")+'</div>'}).join(""):'<div class="card" style="margin:0;display:flex;gap:10px;align-items:center"><span style="font-size:22px">✓</span><span>No hay estudiantes para aprobar. Está todo al día.</span></div>';
 if(mp.length){h+=rsHead("Pagaron por Mercado Pago","No tenés que hacer nada: el acceso y el comprobante ya les llegaron por mail.",mp.length);
  h+='<div class="card" style="margin:0;padding:6px 14px">'+mp.slice(0,8).map(function(s){var c=course(s.cid);return'<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--l)"><span style="min-width:0"><b>'+esc(s.name)+'</b><br><small class="m">'+esc(c?c.t:"")+' · '+(s.st==="senia"?"Seña":s.mode==="cuotas"?"Cuota "+(s.paidN||1)+" de "+(s.cuotas||1):"Pago total")+'</small></span><span style="text-align:right;flex:none"><b>'+money(s.paid||0)+'</b><br><small class="m">'+ago(s.at||now)+'</small></span></div>'}).join("")+'</div>'}
 var cl=certList();if(cl)h+=rsHead("Certificados","Aprobalos cuando el estudiante termine el curso.",0)+cl;
 if(ld.length)h+=rsHead("Interesados",'Pidieron información: escribiles por WhatsApp.',ld.length)+ld.map(function(a){return alCard(a)}).join("");
 if(sn.length)h+='<details class="card" style="margin-top:14px"><summary style="font-weight:700;cursor:pointer">Con seña, falta el saldo ('+sn.length+')</summary>'+sn.map(function(s){return pagoCard(s,"senia")}).join("")+'</details>';
 if(rs.length)h+='<details class="card" style="margin-top:10px"><summary style="font-weight:700;cursor:pointer">Inscriptos que todavía no pagaron ('+rs.length+')</summary>'+rs.map(function(s){return pagoCard(s,"res")}).join("")+'</details>';
 h+='<div style="margin:16px 0 4px;text-align:right"><button class="btn s o" id="alh">Ver avisos anteriores</button></div>';
 return h+pResumen4()}
/* Dueño: pasar en un toque entre el panel de la tienda y el de la academia, y abrir la tienda o la web académica. */
function mmOwnerNav(){var c=document.querySelector(".hero9 .chs");if(!c||c.getAttribute("data-mm"))return;c.setAttribute("data-mm","1");
 var sw=c.querySelector("#sw7");if(sw)sw.remove();c.querySelectorAll("span.ch").forEach(function(x){if(/Propietari/.test(x.textContent))x.remove()});c.style.borderTop="1px solid rgba(255,255,255,.08)";c.style.paddingTop="10px";
 var a=function(h,t,on){return'<a class="mmn'+(on?' on':'')+'" href="'+h+'">'+t+'</a>'};
 var h='<div class="mmnav">'+(MATS.shop!==false?a(MATS.admin,"Panel de la tienda"):"")+a("#/panel","Panel de la academia",1)+(MATS.shop!==false?a(MATS.home,"Ir a la tienda"):"")+a("#/academia","Ir a la web académica")+'</div>';
 c.insertAdjacentHTML("beforebegin",h);mmPlanCard()}
/* Aviso del plan en el panel de la academia, igual que en el panel de la tienda: estado, precio con descuento y botones Mercado Pago / WhatsApp. */
function mmPlanCard(){var p=MATS.plan,hero=document.querySelector(".hero9");if(!p||!hero||document.getElementById("mmplan"))return;
 var n=function(x){return x+" "+(x===1?"día":"días")},t,dot="var(--g)",tone="rgba(var(--rgb,212,170,85),.45)";
 if(!p.live){dot="#f87171";tone="rgba(248,113,113,.45)";t="Tu academia está en pausa · no se borró nada"}
 else if(p.left<=0){dot="#fcd34d";tone="rgba(252,211,77,.45)";t=(p.trial?"Terminó tu prueba":"Venció tu plan")+" · abierta "+n(Math.max(1,p.grace+p.left))+" más"}
 else if(p.trial)t='Prueba gratis: te quedan <span style="color:var(--g)">'+n(p.left)+'</span>';
 else t="Tu plan vence en "+n(p.left);
 var save=p.list>p.month?p.list-p.month:0,pct=save?Math.round(save/p.list*100):0;
 var price=p.month?'<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px;margin-top:10px"><span><small style="display:block;font-size:11px;opacity:.6">Plan '+esc(p.label)+'</small><b style="font-size:26px;line-height:1;color:var(--g)">'+money(p.month)+'</b><small style="opacity:.6"> /mes</small>'+(save?'<s style="display:block;font-size:12px;opacity:.55">'+money(p.list)+'</s>':"")+'</span>'+(pct?'<span style="flex-shrink:0;text-align:center;line-height:1.15;border-radius:12px;padding:6px 10px;background:linear-gradient(135deg,var(--g),rgba(var(--rgb,212,170,85),.7));color:#111"><b style="display:block;font-size:20px">−'+pct+'%</b><small style="font-size:10.5px;font-weight:700">'+(p.founder?"Precio fundador":"Pagando ahora")+'</small></span>':"")+'</div>'+(save?'<p style="text-align:center;font-size:12px;opacity:.8;margin:8px 0 0">Ahorrás <b style="color:var(--g)">'+money(save)+' por mes</b>'+(p.founder?", para siempre.":".")+'</p>':""):"";
 var bs="display:flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;min-height:44px;font-size:14px;white-space:nowrap;padding:0 8px;width:100%";
 var b1=p.mp&&p.month?'<button class="btn g" id="mmpmp" style="'+bs+'"><img src="/pay/mp-manos.webp" width="26" height="20" alt="">Mercado Pago</button>':'<a class="btn g" style="'+bs+'" href="'+esc(p.go)+'">Activar plan</a>';
 var b2=p.wa?'<a class="btn o" style="'+bs+'" target="_blank" rel="noopener" href="'+esc(p.wa)+'"><img src="/soc/wa.webp" width="22" height="22" alt="">WhatsApp</a>':'<a class="btn o" style="'+bs+'" href="'+esc(p.go)+'">Transferencia</a>';
 hero.insertAdjacentHTML("afterend",'<div id="mmplan" class="card" style="padding:12px;margin-top:12px;border-color:'+tone+'"><div style="display:flex;align-items:center;gap:10px"><i style="width:8px;height:8px;border-radius:50%;flex-shrink:0;background:'+dot+'"></i><b style="flex:1;min-width:0;font-size:13.5px;line-height:1.25">'+t+'</b><a href="'+esc(p.go)+'" style="flex-shrink:0;font-size:12px;font-weight:700;color:var(--g);text-decoration:none">Ver planes</a></div>'+price+'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">'+b1+b2+'</div></div>');
 var mb=document.getElementById("mmpmp");if(mb)mb.onclick=async function(){mb.disabled=true;mb.textContent="Abriendo…";try{var r=await fetch(MATS.sb.url+"/functions/v1/mats-mp",{method:"POST",headers:{"content-type":"application/json",apikey:MATS.sb.key,authorization:"Bearer "+MATS.sb.key},body:JSON.stringify({action:"abono",slug:MATS.slug,period:"month",back:location.href.split("#")[0]})}),j=await r.json();if(j.url){location.href=j.url;return}toast("No se pudo abrir Mercado Pago. Escribinos por WhatsApp.")}catch(e){toast("No se pudo conectar. Probá de nuevo.")}mb.disabled=false;mb.textContent="Mercado Pago"}}
(function(){var st=document.createElement("style");st.textContent=".mmnav{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px auto 10px;max-width:460px}.mmn{display:flex;align-items:center;justify-content:center;text-align:center;min-height:42px;padding:6px 10px;border-radius:999px;border:1px solid rgba(var(--rgb,212,170,85),.45);color:inherit;text-decoration:none;font-size:13px;font-weight:600;line-height:1.15}.wmv{display:none!important}.mmn.on{background:linear-gradient(135deg,#f3dc9a,var(--g,#d4aa55) 55%,#a37a2c);color:#1a140a;border-color:transparent}";document.head.appendChild(st);
 try{new MutationObserver(function(){if(document.querySelector(".hero9 .chs:not([data-mm])"))mmOwnerNav();mmTidy()}).observe(document.body,{childList:true,subtree:true})}catch(e){}})();
/* Sin repetidos: un menú de secciones con una sola opción no se muestra, y el Inicio no lleva el cartel «Para qué sirve». */
function mmTidy(){document.querySelectorAll(".sbox:not([data-mt])").forEach(function(b){b.setAttribute("data-mt","1");var c=b.querySelector(".chs");if(c&&c.children.length<2)b.style.display="none"});
 if(typeof tab!=="undefined"&&tab==="resumen")document.querySelectorAll(".hint9:not([data-mt])").forEach(function(h){h.setAttribute("data-mt","1");h.style.display="none"})}
/* ===== Banner propio de cada academia (lo elige el dueño en Panel → Sitio) ===== */
function acaBan(){return D.site&&D.site.ban?im(D.site.ban):""}
var _academiaBan=academia;
/* Banner propio (1920 × 720): se ve ENTERO. En el celular va como imagen arriba y el título y botones debajo (antes se recortaba
   porque el bloque queda alto y angosto); en computadora el bloque toma la misma proporción del banner. */
academia=function(){var r=_academiaBan.apply(this,arguments);try{var u=acaBan(),b=document.querySelector(".ban9");if(b&&MATS.beta){var lg=b.querySelector(".in > img");if(lg)lg.remove()}if(u&&b&&!MATS.beta)b.style.backgroundImage="linear-gradient(90deg,rgba(10,10,10,.92) 35%,rgba(10,10,10,.35)),url('"+u.replace(/'/g,"%27")+"')";if(u&&b&&MATS.beta){var q=u.replace(/'/g,"%27");b.classList.add("own");b.style.backgroundImage="linear-gradient(180deg,#0a0a0a 0,rgba(10,10,10,0) 16%,rgba(10,10,10,0) 78%,#0a0a0a 100%),linear-gradient(90deg,#0a0a0a 0,rgba(10,10,10,.88) 28%,rgba(10,10,10,.15) 68%,rgba(10,10,10,.55) 92%,#0a0a0a 100%),url('"+q+"')";
 if(!b.querySelector(".banimg")){var im0=document.createElement("img");im0.className="banimg";im0.alt="";im0.src=u;b.insertBefore(im0,b.firstChild)}}}catch(e){}return r};
(function(){var st=document.createElement("style");st.textContent=".ban9.own .banimg{display:none}@media(max-width:899px){.ban9.own{background-image:none!important;display:block;min-height:0}.ban9.own .banimg{display:block;width:100%;aspect-ratio:2/1;object-fit:cover;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 14%,#000 74%,transparent 100%),linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(180deg,transparent 0,#000 14%,#000 74%,transparent 100%),linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%);mask-composite:intersect}.ban9.own .in{margin-top:-18px;position:relative}.ban9.own .in{padding:0 18px 20px}}@media(min-width:900px){.ban9.own{aspect-ratio:1920/720;min-height:440px;max-height:680px;background-size:cover;background-position:center;align-items:center}}";document.head.appendChild(st)})();
function banCard(){var u=acaBan();
 return'<div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:4px">Banner principal de tu academia</h3><p class="m" style="font-size:13px;margin:0 0 10px">Es la imagen grande de arriba de tu web académica, detrás del título. '+(u?"Estás usando <b>tu propio banner</b>.":"Ahora se usa una foto de tus trabajos. Subí la tuya para darle tu sello.")+'</p>'+
  (u?'<div style="border-radius:14px;overflow:hidden;border:1px solid var(--l);margin-bottom:10px;aspect-ratio:16/6;background:#000 url(\''+esc(u)+'\') center/cover"></div>':"")+
  '<div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn s g" style="cursor:pointer">'+(u?"Cambiar banner":"Subir mi banner")+'<input type="file" id="banu" accept="image/png,image/jpeg,image/webp" style="display:none"></label>'+(u?'<button class="btn s o" id="banx">Quitar</button>':"")+(u?'<button class="btn s o" id="banv">Ver mi web</button>':"")+'</div>'+
  '<p class="m" style="font-size:12.5px;margin:10px 0 0;line-height:1.5"><b>Medida recomendada:</b> 1920 × 720 px horizontal (JPG o PNG). Dejá lo importante en el centro y a la derecha: a la izquierda va el título encima, sobre un velo oscuro. Sin textos chiquitos en la imagen.</p></div>'}
function banUpload(f){if(!f)return;if(!/^image\//.test(f.type)){toast("Subí una imagen JPG o PNG");return}if(!(CL&&CL.sb&&CL.owner)){toast("Entrá como dueño para subirlo");return}
 var r=new FileReader();r.onload=function(){var i=new Image();i.onload=function(){if(i.width<i.height){toast("El banner tiene que ser horizontal (1920 × 720 px)");return}
  var W=1920,H=720,cv=document.createElement("canvas");cv.width=W;cv.height=H;var x=cv.getContext("2d"),sc=Math.max(W/i.width,H/i.height),w=i.width*sc,h=i.height*sc;x.drawImage(i,(W-w)/2,(H-h)/2,w,h);
  cv.toBlob(function(bl){var path=BIZ+"/academia/banner-"+Date.now()+".jpg";toast("Subiendo banner…");
   CL.sb.storage.from("media").upload(path,bl,{contentType:"image/jpeg",cacheControl:"31536000"}).then(function(up){if(up.error){toast("No se pudo subir");return}D.site.ban=CL.sb.storage.from("media").getPublicUrl(path).data.publicUrl;save();toast("Listo: tu banner ya se ve en tu academia");panel()})},"image/jpeg",.86)};i.src=r.result};r.readAsDataURL(f)}
var _pSiteBan=pSite;pSite=function(){return designCard()+banCard()+_pSiteBan()};
/* ===== Paleta igual que en Marca de la tienda: mismas opciones, misma tarjeta desplegable ===== */
var PALS=[["Original Multi Mats (oro)","#d4aa55"],["Champagne","#e2c89a"],["Rose gold","#dca08c"],["Nude","#cfa98f"],["Perla","#d8d2c8"],["Plata","#b9bec6"],["Esmeralda","#5fb79a"],["Zafiro","#6d97e0"],["Lavanda","#b39ae0"],["Bordó","#c0566c"],["Coral","#e48d70"]];
var palOpen="";
function palRow(k,ic,t,cur,hint){var lc=String(cur||"").toLowerCase(),f=PALS.filter(function(p){return p[1]===lc})[0],lab=f?f[0]:"Color propio · "+lc,op=palOpen===k;
 return'<div class="mm-pal" style="border:1px solid var(--l);border-radius:16px;overflow:hidden;margin-bottom:10px">'+
  '<button type="button" data-palk="'+k+'" style="display:flex;width:100%;align-items:center;gap:12px;padding:12px;text-align:left;background:none;border:0;color:inherit;cursor:pointer">'+
  '<span style="width:48px;height:48px;flex-shrink:0;border-radius:50%;border:2px solid rgba(255,255,255,.18);background:'+esc(lc)+'"></span>'+
  '<span style="min-width:0;flex:1"><b style="display:block;font-size:15px">'+ic+" "+esc(t)+'</b><span class="m" style="display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Elegido: <b style="color:var(--w,#fff)">'+esc(lab)+'</b> · tocá para ver las '+PALS.length+' opciones</span>'+
  '<span style="display:flex;gap:4px;margin-top:6px">'+PALS.map(function(p){return'<i style="width:16px;height:16px;border-radius:50%;border:1px solid rgba(0,0,0,.4);background:'+p[1]+'"></i>'}).join("")+'</span>'+
  '<span class="m" style="display:block;font-size:12px;margin-top:4px">📍 '+esc(hint)+'</span></span><span class="m">'+(op?"▴":"▾")+'</span></button>'+
  (op?'<ul style="list-style:none;margin:0;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;border-top:1px solid var(--l)">'+PALS.map(function(p){return'<li><button type="button" data-palset="'+k+'" data-c="'+p[1]+'" style="display:flex;width:100%;align-items:center;gap:8px;padding:8px;border-radius:12px;border:1px solid '+(p[1]===lc?"var(--g)":"var(--l)")+';background:none;color:inherit;font-size:12.5px;text-align:left;cursor:pointer"><i style="width:24px;height:24px;flex-shrink:0;border-radius:50%;background:'+p[1]+'"></i>'+esc(p[0])+'</button></li>'}).join("")+
  '<li style="grid-column:span 2"><label style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:12px;border:1px dashed var(--g);font-size:12.5px;cursor:pointer"><input type="color" id="'+(k==="ac1"?"dsc1":"dsc2")+'" value="'+esc(/^#[0-9a-f]{6}$/i.test(lc)?lc:"#d4aa55")+'" style="width:36px;height:28px;border:0;background:none;padding:0;cursor:pointer">🎨 Elegir cualquier otro color'+(f?"":" · "+esc(lc))+'</label></li></ul>':"")+'</div>'}
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-palk],[data-palset]"):null;if(!t)return;e.preventDefault();
 var y=window.scrollY;if(t.dataset.palk){palOpen=palOpen===t.dataset.palk?"":t.dataset.palk;panel();window.scrollTo(0,y);return}
 D.site=D.site||{};D.site[t.dataset.palset]=t.dataset.c;palOpen="";save();theme();toast("Color guardado");panel();window.scrollTo(0,y)});
/* ===== Diseño propio de la academia: colores y logo (sin tocar la tienda ni otras academias) ===== */
function designCard(){var S=D.site||{},c=hexRgb(S.ac1)?S.ac1:MATS.c,c2=hexRgb(S.ac2)?S.ac2:MATS.c2,own=!!(S.ac1||S.ac2||S.alogo),lg=S.alogo||MATS.logo;
 return'<div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:4px">Diseño de tu academia</h3><p class="m" style="font-size:13px;margin:0 0 10px">Elegí los colores y el logo de tu web académica y del campus. '+(own?"Estás usando un diseño propio.":"Ahora usa los de tu tienda.")+' Solo cambia tu academia.</p>'+
  palRow("ac1","🎓","Color principal",c,"Botones, precios y detalles fuertes.")+palRow("ac2","✨","Color de detalles",c2,"Títulos, líneas y adornos.")+
  '<div style="display:flex;gap:12px;align-items:center;margin-top:12px"><img src="'+esc(lg)+'" alt="" style="height:54px;max-width:140px;object-fit:contain;background:#000;border-radius:10px;padding:6px;border:1px solid var(--l)"><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn s g" style="cursor:pointer">Cambiar logo<input type="file" id="dslg" accept="image/png,image/jpeg,image/webp" style="display:none"></label>'+(own?'<button class="btn s o" id="dsrs">Volver al diseño de mi tienda</button>':"")+'</div></div>'+
  '<p class="m" style="font-size:12.5px;margin:10px 0 0;line-height:1.5"><b>Logo:</b> PNG con fondo transparente, 1000 × 1000 px. <b>Colores:</b> elegí uno principal (botones) y uno de detalles (títulos y líneas) que se lean bien sobre negro.</p></div>'}
document.addEventListener("change",function(e){var t=e.target;if(!t)return;
 if(t.id==="dsc1"||t.id==="dsc2"){D.site[t.id==="dsc1"?"ac1":"ac2"]=t.value;save();theme();toast("Color guardado");return}
 if(t.id==="dslg"&&t.files&&t.files[0]){var f=t.files[0];if(!/^image\//.test(f.type)){toast("Subí una imagen PNG o JPG");return}if(!(CL&&CL.sb&&CL.owner)){toast("Entrá como dueño para subirlo");return}
  var rd=new FileReader();rd.onload=function(){var i=new Image();i.onload=function(){var M=1000,sc=Math.min(1,M/Math.max(i.width,i.height)),cv=document.createElement("canvas");cv.width=Math.round(i.width*sc);cv.height=Math.round(i.height*sc);cv.getContext("2d").drawImage(i,0,0,cv.width,cv.height);
   cv.toBlob(function(bl){var path=BIZ+"/academia/logo-"+Date.now()+".webp";toast("Subiendo logo…");CL.sb.storage.from("media").upload(path,bl,{contentType:"image/webp",cacheControl:"31536000"}).then(function(up){if(up.error){toast("No se pudo subir");return}D.site.alogo=CL.sb.storage.from("media").getPublicUrl(path).data.publicUrl;save();theme();toast("Logo guardado");panel()})},"image/webp",.9)};i.src=rd.result};rd.readAsDataURL(f)}});
document.addEventListener("click",function(e){if(e.target&&e.target.id==="dsrs"){delete D.site.ac1;delete D.site.ac2;delete D.site.alogo;save();theme();toast("Listo: usa el diseño de tu tienda");panel()}});
document.addEventListener("change",function(e){if(e.target&&e.target.id==="banu")banUpload(e.target.files[0])});
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("#banx,#banv"):null;if(!t)return;if(t.id==="banx"){if(!confirm("¿Quitar tu banner?"))return;delete D.site.ban;save();panel();return}window.open(location.pathname+"#/academia","_blank")},true);
/* ===== Accesos separados por academia: el mismo email tiene usuario, clave y sesión propios en cada academia ===== */
(function(){try{if(!(CL&&CL.sb)||MATS.staff)return;var a=CL.sb.auth,si=a.signInWithPassword.bind(a),vo=a.verifyOtp.bind(a);
 var deny=function(){return{data:{user:null,session:null},error:{message:"Invalid login credentials",status:400}}};
 var own=async function(e){try{var r=await CL.sb.rpc("aca_login",{p_business:BIZ,p_login:e});return r.data||""}catch(x){return""}};
 a.signInWithPassword=async function(o){var e=acaLogin(o&&o.email);if(!e)return si(o);var syn=await own(e);
  if(syn)return si({email:syn,password:o.password});
  /* ¿Es el dueño? Entra con la cuenta de su panel y abre el panel de la academia. */
  try{var P=window.supabase.panel(MATS.sb.url,MATS.sb.key),r=await P.auth.signInWithPassword({email:e,password:o.password});
   if(!r.error){var ow=await P.rpc("is_owner",{p_business:BIZ});if(ow.data){location.hash="#/panel";location.reload();return new Promise(function(){})}await P.auth.signOut({scope:"local"})}}catch(x){}
  return deny()};
 a.verifyOtp=async function(o){if(o&&o.email&&o.type==="recovery"){var syn=await own(String(o.email).trim().toLowerCase());if(syn)o=Object.assign({},o,{email:syn})}return vo(o)};
}catch(e){}})();
var matsSelf_p=matsSelf;
matsSelf=async function(e){if(MATS.staff)return matsSelf_p(e);var r=await CL.sb.rpc("aca_set_email",{p_business:BIZ,p_email:e});var d=r.data||{};return d.ok?{data:{ok:true},error:null}:{data:{ok:false,error:d.error||"No se pudo guardar el correo"},error:null}};

/* ===== Clases con otros reproductores por link (sin subir videos a Multi Mats): Vimeo, Bunny Stream, Google Drive, Loom, Cloudflare Stream, Wistia ===== */
function extVid(v){v=String(v||"").trim();var m;
 if((m=v.match(/vimeo\.com\/(?:video\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?/)))return"https://player.vimeo.com/video/"+m[1]+(m[2]?"?h="+m[2]:"");
 if((m=v.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/)))return"https://drive.google.com/file/d/"+m[1]+"/preview";
 if((m=v.match(/loom\.com\/(?:share|embed)\/([0-9a-f]{20,40})/)))return"https://www.loom.com/embed/"+m[1];
 if((m=v.match(/^https:\/\/(?:iframe|player)\.mediadelivery\.net\/(?:embed|play)\/(\d+)\/([0-9a-f-]{36})/)))return"https://iframe.mediadelivery.net/embed/"+m[1]+"/"+m[2];
 if(/^https:\/\/(?:customer-[a-z0-9]+\.cloudflarestream\.com|iframe\.videodelivery\.net)\/[^\s"'<>]+$/.test(v))return v;
 if((m=v.match(/wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/([a-z0-9]{6,20})/)))return"https://fast.wistia.net/embed/iframe/"+m[1];
 return""}
var player_m=player;player=function(l){if(l&&l.type==="ext"){var u=extVid(l.v);var pre='<div class="cxk">'+esc(l.mod||"")+'</div><h3 style="margin:0 0 10px">'+esc(l.t)+'</h3>';
 return pre+(u?'<div class="vid" id="lx" style="cursor:auto"><iframe src="'+esc(u)+'" allow="autoplay;encrypted-media;fullscreen;picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="width:100%;height:100%;border:0"></iframe></div>':'<div class="ban">Este video no se puede mostrar. Avisale a la academia.</div>')+(l.d?'<p class="m" style="margin:12px 0 0;font-size:14px;line-height:1.55">'+esc(l.d)+'</p>':"")}
 return player_m(l)};
var EXT_OPT='<option value="ext">Video de otro reproductor (Vimeo, Bunny, Drive, Loom)</option>';
var EXT_HELP='<details class="q" style="margin-top:10px"><summary>¿Dónde subo mis videos?</summary><div class="m" style="font-size:13px;line-height:1.55;padding:6px 0">'+
 '<b>Gratis:</b> YouTube en modo «No listado» (no aparece en búsquedas; solo lo ven tus estudiantes dentro del campus).<br>'+
 '<b>Más privado:</b> Vimeo (plan pago, permite que el video solo se vea en tu academia), Bunny Stream (pagás por uso, muy barato para pocas horas), Google Drive (compartido «cualquier persona con el link») o Loom.<br>'+
 'Pegá el link del video y listo: Multi Mats no guarda tus videos, así no hay límites ni costos extra.</div></details>';
var pClases_m=pClases;pClases=function(){return pClases_m().replace('<option value="img">Imagen</option></select><input id="nlv" placeholder="Link o ID del video (no listado)"></div>',EXT_OPT+'<option value="img">Imagen</option></select><input id="nlv" placeholder="Link del video"></div>'+EXT_HELP)};
document.addEventListener("click",function(e){if(!e.target||e.target.id!=="nla")return;var y=$("#nly"),v=$("#nlv");if(y&&y.value==="ext"&&!extVid(v&&v.value)){e.stopImmediatePropagation();toast("Pegá el link completo del video (Vimeo, Bunny, Drive o Loom)")}},true);
document.addEventListener("click",function(e){if(!e.target||e.target.id!=="w_la")return;var y=$("#w_ly"),v=$("#w_lv");if(y&&y.value==="ext"&&!extVid(v&&v.value)){e.stopImmediatePropagation();toast("Pegá el link completo del video (Vimeo, Bunny, Drive o Loom)")}},true);

/* ===== 3 cursos de muestra (3 módulos × 3 clases) para que cada academia arranque completa; se editan, apagan o borran ===== */
function acaDemo(){var C=[
 ["c1","Curso inicial (de ejemplo)","Desde cero, paso a paso y con certificado",45000,["Fundamentos","Técnica paso a paso","Práctica y primeros clientes"]],
 ["c2","Curso de perfeccionamiento (de ejemplo)","Para quienes ya trabajan y quieren subir de nivel",85000,["Diagnóstico y planificación","Técnicas avanzadas","Resultados profesionales"]],
 ["c3","Masterclass intensiva (de ejemplo)","Un tema puntual, en pocas horas",25000,["Lo esencial","Caso práctico","Cierre y próximos pasos"]]],courses=[],lessons=[];
 C.forEach(function(c,ci){courses.push({id:c[0],tipo:"online",act:true,img:"k:aca",t:c[1],sub:c[2],price:c[3],oldp:0,vid:"",sample:"",
  desc:"Curso de muestra para que veas cómo queda tu academia. Desde el panel cambiás el título, la foto, el precio, el temario y cargás tus clases (YouTube no listado, Vimeo, Bunny, Drive o Loom). También podés apagarlo o borrarlo.",
  learn:"Fundamentos claros\nPráctica guiada\nCómo trabajar con clientes\nCertificado al finalizar",mods:c[4].map(function(m,i){return"Módulo "+(i+1)+"|"+m}).join("\n"),
  who:"Personas que empiezan de cero\nProfesionales que quieren sumar un servicio",dates:"Acceso inmediato · Clases grabadas",cupos:0,cuotas:ci===2?1:3,faqs:"",exam:""});
  c[4].forEach(function(m,mi){for(var k=1;k<=3;k++)lessons.push({id:"l"+(ci+1)+(mi+1)+k,cid:c[0],mod:"Módulo "+(mi+1)+": "+m,t:"Clase "+(mi*3+k)+(k===1?": introducción":k===2?": práctica guiada":": repaso y ejercicios"),d:"Clase de muestra. Reemplazala por tu video o material.",type:"img",v:"k:aca"})})});
 return{courses:courses,lessons:lessons}}

/* =====================================================================
   Ronda 15 (Maty): portada completa, cursos con duración, reseñas, calendario en vivo,
   «Mis cursos», instalar app, trabajos, dónde se ve cada cosa, exámenes, limpieza y mails.
   Todo queda dentro de la academia de ESTA tienda (D es el estado propio de cada academia).
   ===================================================================== */
var NOEXP=4102444800000;
(function(){var st=document.createElement("style");st.textContent=
".mmw{font-size:12.5px;line-height:1.45;padding:9px 12px;border-radius:12px;border:1px dashed rgba(var(--mgr),.55);background:rgba(var(--mgr),.07);margin:0 0 12px;color:var(--t,#eee)}"+
".mmlim{font-weight:400;opacity:.6;font-size:11px;margin-left:4px}.mmcc{display:block;text-align:right;font-size:11px;opacity:.55;margin-top:3px}.mmcc.full{color:#f59e0b;opacity:1}"+
".mmx{border:1px solid var(--l);background:rgba(255,255,255,.04);color:inherit;border-radius:50%;width:30px;height:30px;flex:none;cursor:pointer;font-size:13px;line-height:1}.mmx:hover{border-color:#ef4444;color:#ef4444}.sc9 .mmx{position:absolute;top:8px;right:8px}"+
".mmdd>summary{cursor:pointer;font-weight:700;display:flex;align-items:center;gap:8px}.mmdd{margin-bottom:12px}"+
".mmcr{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:1px solid var(--l);background:rgba(255,255,255,.03);color:inherit;border-radius:14px;padding:10px;margin:8px 0;font:inherit;cursor:pointer}.mmcr img{width:54px;height:54px;border-radius:10px;object-fit:cover;flex:none}.mmcr span{flex:1;min-width:0}.mmcr small{display:block;opacity:.7;font-size:12px;margin-top:2px}.mmcr em{font-style:normal;opacity:.6}.mmcr[disabled]{opacity:.55;cursor:default}"+
".rvg{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}.rvc{border:1px solid var(--l);border-radius:16px;padding:14px;background:rgba(255,255,255,.03)}.rvc img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;margin-top:10px}.rvs{color:#fcd34d;letter-spacing:1px;font-size:13px}"+
".rvst{display:flex;gap:6px;margin:6px 0}.rvst button{font-size:26px;background:none;border:0;cursor:pointer;color:#5b5444;padding:0}.rvst button.on{color:#fcd34d}"+
".lvm{font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--g);font-weight:600;margin:14px 0 6px}.lvr{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--l)}.lvd{flex:none;width:52px;text-align:center;border:1px solid var(--l);border-radius:12px;padding:6px 0;line-height:1.1}.lvd b{display:block;font-size:20px}.lvd small{font-size:11px;opacity:.7;text-transform:uppercase}.lvr .in{flex:1;min-width:0}.lvr .bt{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}"+
".exm{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:6px}.exm button{border:1px solid var(--l);background:none;color:inherit;border-radius:12px;padding:10px;font:inherit;font-size:13px;cursor:pointer;text-align:left}.exm button b{display:block;font-size:14px}.exm button.on{border-color:var(--g);background:rgba(var(--mgr),.12)}"+
".exq{border:1px solid var(--l);border-radius:12px;padding:10px 12px;margin:8px 0}.exq ol{margin:6px 0 0;padding-left:20px;font-size:13px}.exq li.ok{color:#10b981;font-weight:600}"+
"html.mm-inst #ins{display:none!important}";
document.head.appendChild(st)})();
function mmW(t){return'<div class="mmw">📍 '+t+'</div>'}
function mailOk(s){var e=String(s&&s.email||"").toLowerCase();return e.indexOf("@")>0&&e.slice(-ACA_DOM.length)!==ACA_DOM}

/* ---------- Contadores de caracteres en todos los campos con límite ---------- */
var MMLIM={t:70,sub:90,desc:600,learn:600,who:400,mods:900,faqs:1500,dates:300,kick:40,t1:30,acc:40,q:120,about:600,trust:90,tiles:400,nums:200,areas:500,steps:500,tv:160,cap:60,h1a:30,h1b:30,h2a:30,h2b:30,h3a:30,h3b:30,wsub:90,cta:40,hvidT:30,wbtn:30,exTxt:300};
function mmCounters(){document.querySelectorAll("input:not([data-cc]):not([type=checkbox]):not([type=file]):not([type=color]):not([type=number]):not([type=date]):not([type=time]):not([type=datetime-local]),textarea:not([data-cc])").forEach(function(e){
  e.setAttribute("data-cc","1");var k=e.getAttribute("data-f")||e.getAttribute("data-c")||(e.hasAttribute("data-wc")?"cap":"");if(!e.hasAttribute("maxlength")&&k&&MMLIM[k])e.setAttribute("maxlength",MMLIM[k]);
  var mx=Number(e.getAttribute("maxlength"));if(!mx||mx>5000)return;var n=document.createElement("small");n.className="mmcc";e.insertAdjacentElement("afterend",n);mmCount(e);
  var lb=e.previousElementSibling;if(lb&&lb.tagName==="LABEL"&&!lb.querySelector(".mmlim"))lb.insertAdjacentHTML("beforeend",' <small class="mmlim">máx. '+mx+'</small>')})}
function mmCount(e){var n=e.nextElementSibling;if(!n||!n.classList.contains("mmcc"))return;var mx=Number(e.getAttribute("maxlength")),l=String(e.value||"").length;n.textContent=l+" / "+mx;n.classList.toggle("full",l>=mx)}
document.addEventListener("input",function(e){if(e.target&&e.target.hasAttribute&&e.target.hasAttribute("maxlength"))mmCount(e.target)});
try{new MutationObserver(function(){mmCounters();mmInstTidy()}).observe(document.body,{childList:true,subtree:true})}catch(e){}

/* ---------- Duración del acceso por curso ---------- */
var fdate_m=fdate;fdate=function(t){return Number(t)>=NOEXP-400*DAY?"sin vencimiento":fdate_m(t)};
function noExpTxt(h){return String(h).replace(/Acceso hasta el sin vencimiento/g,"Acceso sin vencimiento").replace(/Vence el sin vencimiento \(\d+ días\)/g,"Sin vencimiento").replace(/ · \d{4,} días/g," · sin vencimiento")}
function durMs(d){if(!d||!d.u)return(D.pay.meses||12)*30*DAY;if(d.u==="none"||d.u==="c")return null;var n=Math.max(1,Number(d.n)||1);return d.u==="d"?n*DAY:d.u==="y"?n*365*DAY:n*30*DAY}
function acaExpNew(s){var c=course(s.cid),ms=durMs(c&&c.dur);return ms===null?NOEXP:Date.now()+ms}
function durTxt(c){var d=c&&c.dur;if(!d||!d.u)return"Acceso por "+(D.pay.meses||12)+" meses";var n=Math.max(1,Number(d.n)||1);if(d.u==="none")return"Acceso sin vencimiento";if(d.u==="c")return n+(n===1?" clase":" clases");return"Acceso por "+n+" "+({d:n===1?"día":"días",m:n===1?"mes":"meses",y:n===1?"año":"años"})[d.u]}
function durWarn(d){if(d&&d.u==="none")return'<span style="color:#f59e0b">⚠️ Sin vencimiento no es lo aconsejable: el acceso para siempre baja el compromiso y te quita renovaciones.</span>';var ms=d&&d.u&&d.u!=="c"?durMs(d):0;return ms>365*DAY?'<span style="color:#f59e0b">⚠️ Más de 1 año no es aconsejable. Recomendamos 12 meses como máximo.</span>':""}
function durHtml(c,pre){var d=c.dur||{},u=d.u||"",def=u==="m"?6:u==="d"?30:u==="y"?1:8;
 return'<label class="l">Duración del acceso al campus</label><div class="row2" style="display:grid;grid-template-columns:'+(u&&u!=="none"?"1fr 110px":"1fr")+';gap:8px"><select id="'+pre+'du">'+[["","Regla general ("+(D.pay.meses||12)+" meses)"],["d","Días"],["m","Meses"],["y","Años"],["c","Cantidad de clases"],["none","Sin vencimiento"]].map(function(x){return'<option value="'+x[0]+'"'+(u===x[0]?" selected":"")+'>'+x[1]+'</option>'}).join("")+'</select>'+
  (u&&u!=="none"?'<input id="'+pre+'dn" type="number" min="1" max="999" inputmode="numeric" value="'+(Number(d.n)||def)+'">':"")+'</div>'+
  '<div class="hint9" style="margin-top:8px"><b>Sugerencia</b><span>Masterclass o curso corto: 3 meses. Curso completo: 6 meses. Formación larga: 12 meses. No aconsejamos más de 1 año. '+(u==="c"?"Con «cantidad de clases» la web muestra cuántas clases dura el curso y el acceso no vence por fecha.":"Al vencer, el campus se bloquea solo para ese estudiante y puede renovar.")+'</span></div><div id="'+pre+'dw" style="font-size:13px;margin-top:6px">'+durWarn(d)+'</div>'}
var pCursos_r15=pCursos;
pCursos=function(){var h=pCursos_r15();if(!editId)return h;var c=course(editId);if(!c||c.src)return h;
 var on=c.tipo==="online",n=D.students.filter(function(s){return s.cid===c.id&&s.st==="pagado"}).length;
 return'<div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:4px">Duración y vencimiento</h3>'+mmW("Se ve en la página del curso (web de la academia) y bloquea el campus al vencer.")+(on?durHtml(c,"e_")+
  (n?'<button class="btn s o" style="margin-top:10px" id="e_dap">Aplicar a los '+n+' estudiantes actuales</button><small class="cxm" style="display:block;margin-top:4px">Si no lo tocás, la duración nueva rige para las inscripciones que vienen. A cada estudiante también le podés cambiar el vencimiento desde Estudiantes → 📅 Vencimiento.</small>':"")+
  '<label class="l" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="e_sn" style="width:auto;margin-top:3px"'+(c.showN!==false?" checked":"")+'><span>Mostrar en la web cuántas clases tiene ('+cxLs(c).length+' cargadas)<br><small class="cxm">Si lo apagás, la cantidad solo la ven los estudiantes dentro del campus.</small></span></label>':'<p class="m" style="font-size:13px;margin:0">Los cursos presenciales no tienen vencimiento de campus.</p>')+'</div>'+h};
document.addEventListener("change",function(e){var t=e.target;if(!t||!editId)return;var c=course(editId);if(!c)return;
 if(t.id==="e_du"){if(t.value)c.dur={u:t.value,n:(c.dur&&c.dur.n)||(t.value==="m"?6:t.value==="d"?30:t.value==="y"?1:8)};else delete c.dur;save();toast("Duración guardada");panel();return}
 if(t.id==="e_dn"){c.dur=c.dur||{u:"m"};c.dur.n=Math.max(1,Math.min(999,Number(t.value)||1));save();toast("Duración guardada");var w=$("#e_dw");if(w)w.innerHTML=durWarn(c.dur);return}
 if(t.id==="e_sn"){c.showN=t.checked;save();toast("Guardado")}});
document.addEventListener("click",function(e){var t=e.target;if(!t||t.id!=="e_dap"||!editId)return;var c=course(editId);if(!c)return;
 var L=D.students.filter(function(s){return s.cid===c.id&&s.st==="pagado"});if(!confirm("¿Recalcular el vencimiento de "+L.length+" estudiantes con la duración nueva («"+durTxt(c)+"»), contando desde que se inscribió cada uno?"))return;
 var ms=durMs(c.dur);L.forEach(function(s){s.exp=ms===null?NOEXP:(s.at||Date.now())+ms});save();toast("Vencimientos actualizados");panel()});
/* vencimiento de un estudiante: cambiar la fecha o quitar el límite */
document.addEventListener("click",function(e){var b=e.target&&e.target.closest?e.target.closest("[data-vx]"):null;if(!b)return;e.preventDefault();e.stopPropagation();
 var s=D.students.filter(function(x){return x.id===b.getAttribute("data-vx")})[0];if(!s)return;var c=course(s.cid),no=Number(s.exp)>=NOEXP-400*DAY,d=new Date(no||!s.exp?Date.now()+180*DAY:s.exp);
 var o=modal('<div class="row"><h2 style="margin:0">Vencimiento</h2><button class="btn s o" id="x">Cerrar</button></div><p class="m" style="font-size:13px">'+esc(s.name)+' · '+esc(c?c.t:"")+'</p>'+mmW("Al llegar la fecha, el campus se bloquea solo para este estudiante.")+
  '<label class="l">Acceso hasta</label><input type="date" id="vxd" value="'+d.toISOString().slice(0,10)+'"><button class="btn w g" style="margin-top:12px" id="vxs">Guardar fecha</button><button class="btn w o" style="margin-top:8px" id="vxn">Quitar el límite (sin vencimiento)</button>'+(no?'<p class="cxm" style="font-size:12px;margin:8px 0 0">Hoy no tiene vencimiento.</p>':""));
 $("#x",o).onclick=function(){o.remove()};
 $("#vxs",o).onclick=function(){var v=$("#vxd",o).value;if(!v){toast("Elegí una fecha");return}s.exp=new Date(v+"T23:59:00").getTime();save();o.remove();toast("Vencimiento guardado");panel()};
 $("#vxn",o).onclick=function(){s.exp=NOEXP;save();o.remove();toast("Listo: acceso sin vencimiento");panel()}},true);
/* página del curso: cantidad de clases y duración (si el dueño lo deja visible) */
var pre_r15=pre;pre=function(id){var r=pre_r15.apply(this,arguments);try{var c=course(id);if(c&&c.act&&c.tipo==="online"){var ls=cxLs(c),mo=modsOf(c.id).length,bits=[];
  if(c.showN!==false&&ls.length)bits.push("🎬 "+ls.length+(ls.length===1?" clase":" clases")+(mo>1?" en "+mo+" módulos":""));if(c.dur&&c.dur.u)bits.push("⏳ "+durTxt(c));
  var hh=app.querySelector("h1")||app.querySelector("h2");if(bits.length&&hh&&!app.querySelector(".mmcinfo"))hh.insertAdjacentHTML("afterend",'<div class="mmcinfo m" style="font-size:13px;margin:6px 0 10px">'+bits.join(" · ")+'</div>')}}catch(e){}return r};

/* ---------- Exámenes: examen online o evaluación 1 a 1, por curso ---------- */
function exHas(c){if(!c||!P("examen"))return false;if(c.exMode==="clase")return true;if(c.exMode==="none")return false;return lines(c.exam).length>0}
function exPct(c){return Number(c&&c.pass)||Number(D.pay.passPct)||70}
function exPass(s,c){return!!(s&&s.exam&&Number(s.exam.score)>=exPct(c))}
function exTitle(c){return c.exMode==="clase"?"Aprobá tu evaluación 1 a 1":"Aprobá el examen final"}
function exSub(s,c){if(c.exMode==="clase")return esc(c.exTxt||"Coordinamos una clase individual para evaluarte.")+(s.exam?" · Resultado: "+(exPass(s,c)?"aprobado":"a recuperar"):"");return"Nota mínima: "+exPct(c)+"%"+(s.exam?" · Tu nota: "+s.exam.score+"%":"")}
function exBtn(s,c){if(c.exMode==="clase"){var m="Hola! Soy "+s.name+". Terminé el curso «"+c.t+"» y quiero coordinar mi evaluación 1 a 1.";return MATS.wa?'<a class="btn s g" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/'+esc(MATS.wa)+'?text='+encodeURIComponent(m)+'">Coordinar mi evaluación</a>':""}return'<button class="btn s g" style="margin-top:8px" data-ex="'+s.id+'">Rendir examen</button>'}
function exQs(c){return lines(c.exam).map(function(l){var p=l.split("|"),a=Number(p.pop());return{q:p.shift(),o:p.filter(function(x){return String(x).trim()}),a:a}}).filter(function(q){return q.q&&q.o.length>1})}
examModal=function(s,c){var qs=exQs(c),pct=exPct(c);if(!qs.length){toast("Este curso todavía no tiene preguntas");return}
 var o=modal('<div class="row"><h2 style="margin:0">📝 Examen final</h2><button class="btn s o" id="x">Cerrar</button></div><p class="m" style="font-size:13px">'+esc(c.t)+' · Necesitás al menos '+pct+'% para obtener tu certificado.</p>'+qs.map(function(q,i){return'<div class="card"><b>'+(i+1)+'. '+esc(q.q)+'</b>'+q.o.map(function(t,j){return'<label class="pay" style="margin:6px 0"><input type="radio" name="q'+i+'" value="'+(j+1)+'" style="width:auto"> <span>'+esc(t)+'</span></label>'}).join("")+'</div>'}).join("")+'<button class="btn w g" id="ex">Enviar examen</button>');
 $("#x",o).onclick=function(){o.remove()};
 $("#ex",o).onclick=function(){var ok=0;for(var i=0;i<qs.length;i++){var r=$('input[name="q'+i+'"]:checked',o);if(!r){toast("Respondé todas las preguntas");return}if(Number(r.value)===qs[i].a)ok++}
  var sc=Math.round(ok*100/qs.length);if(sc>=pct){var code=certCode(s);s.exam={score:sc,at:Date.now(),code:code};D.certs=D.certs||[];D.certs.push({code:code,name:s.name,cid:c.id,at:Date.now(),score:sc});save();o.remove();toast("¡Aprobaste con "+sc+"%!");campus()}
  else{$(".md",o).innerHTML='<h2>Casi…</h2><p class="m">Sacaste '+sc+'%. Necesitás '+pct+'%. Repasá las clases y volvé a intentarlo.</p><button class="btn w g" id="x2">Entendido</button>';$("#x2",o).onclick=function(){o.remove()}}}};
var exSel="";
function pExamenes(){var cs=D.courses.filter(function(c){return!c.src&&c.tipo!=="pack"});
 var top="";
 if(!P("examen"))return top+'<div class="card">El examen y el certificado están apagados. Prendelos en Config → 🔘 Permisos («Examen y certificado»).</div>';
 if(!cs.length)return top+'<div class="card">Primero creá un curso en Cursos → 📚 Cursos.</div>';
 var c=course(exSel);if(!c||c.src)c=cs[0];exSel=c.id;var md=c.exMode||(lines(c.exam).length?"online":"none"),qs=exQs(c),L=D.students.filter(function(s){return s.cid===c.id&&s.st==="pagado"});
 var h=top+'<div class="card"><label class="l" style="margin-top:0">Curso</label><select id="exc">'+cs.map(function(x){return'<option value="'+x.id+'"'+(x.id===c.id?" selected":"")+'>'+esc(x.t)+'</option>'}).join("")+'</select>'+
  '<label class="l">¿Cómo se evalúa?</label><div class="exm">'+[["none","Sin examen","El certificado sale al terminar las clases."],["online","Examen online","Preguntas con opciones. Se corrige solo."],["clase","Evaluación 1 a 1","Una clase individual en vivo. Vos marcás si aprobó."]].map(function(x){return'<button data-exm="'+x[0]+'" class="'+(md===x[0]?"on":"")+'"><b>'+x[1]+'</b>'+x[2]+'</button>'}).join("")+'</div>'+
  (md!=="none"?'<label class="l">Nota mínima para aprobar (%)</label><input id="expct" type="number" min="10" max="100" value="'+exPct(c)+'">':"")+'</div>';
 if(md==="online"){h+='<div class="card"><h3 style="margin-bottom:6px">Preguntas ('+qs.length+')</h3>'+(qs.length?qs.map(function(q,i){return'<div class="exq"><div class="row" style="margin:0;align-items:flex-start"><b style="flex:1">'+(i+1)+'. '+esc(q.q)+'</b><div style="display:flex;gap:6px">'+(i?'<button class="mmx" data-exu="'+i+'" title="Subir">↑</button>':"")+'<button class="mmx" data-exd="'+i+'" title="Quitar">✕</button></div></div><ol>'+q.o.map(function(t,j){return'<li class="'+(j+1===q.a?"ok":"")+'">'+esc(t)+(j+1===q.a?" ✓":"")+'</li>'}).join("")+'</ol></div>'}).join(""):'<p class="m" style="font-size:13px">Todavía no hay preguntas. Sumá entre 5 y 10: cortas y claras.</p>')+'</div>'+
  '<div class="card"><h3 style="margin-bottom:6px">Nueva pregunta</h3><label class="l">Pregunta</label><input id="exqt" maxlength="200" placeholder="Ej: ¿Cuál es el primer paso antes de empezar?">'+[1,2,3,4].map(function(n){return'<label class="l">Opción '+n+(n>2?" (opcional)":"")+'</label><input id="exo'+n+'" maxlength="120">'}).join("")+
  '<label class="l">¿Cuál es la correcta?</label><select id="exa">'+[1,2,3,4].map(function(n){return'<option value="'+n+'">Opción '+n+'</option>'}).join("")+'</select><button class="btn w g" style="margin-top:12px" id="exadd">+ Agregar pregunta</button></div>'}
 if(md==="clase"){h+='<div class="card"><label class="l" style="margin-top:0">Cómo es la evaluación (lo lee el estudiante)</label><textarea id="ext" maxlength="300" rows="3" placeholder="Ej: Videollamada de 30 minutos donde mostrás la técnica paso a paso.">'+esc(c.exTxt||"")+'</textarea><small class="cxm">El estudiante la coordina con vos por WhatsApp desde su campus.</small></div>'}
 if(md!=="none"){var dn=L.filter(function(s){return s.exam}).length;h+='<details class="card mmdd"'+(md==="clase"?" open":"")+'><summary>Resultados <span class="al9n">'+dn+' / '+L.length+'</span></summary>'+(L.length?L.map(function(s){var r=s.exam,ok=exPass(s,c);return'<div class="row" style="margin:0;padding:9px 0;border-top:1px solid var(--l)"><div><b>'+esc(s.name)+'</b><div class="m" style="font-size:12px">'+(r?(ok?"✅ Aprobó":"⏳ A recuperar")+(md==="online"?" · "+r.score+"%":"")+" · "+fdate(r.at):"Sin evaluar")+'</div></div>'+(md==="clase"?'<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button class="btn s ok" data-exok="'+s.id+'">Aprobó</button><button class="btn s o" data-exno="'+s.id+'">A recuperar</button>'+(s.wa?'<a class="btn s o" target="_blank" rel="noopener" href="https://wa.me/'+esc(s.wa)+'?text='+encodeURIComponent("Hola "+s.name.split(" ")[0]+"! Coordinemos tu evaluación de «"+c.t+"». ¿Qué día y horario te queda bien?")+'">WhatsApp</a>':"")+'</div>':(r?'<button class="mmx" data-exr="'+s.id+'" title="Borrar resultado (puede rendir de nuevo)">✕</button>':""))+'</div>'}).join(""):'<p class="m" style="margin:8px 0 0">Todavía no hay estudiantes en este curso.</p>')+'</details>'}
 return h}
document.addEventListener("change",function(e){var t=e.target;if(!t)return;var c=course(exSel);
 if(t.id==="exc"){exSel=t.value;panel();return}if(!c)return;
 if(t.id==="expct"){c.pass=Math.max(10,Math.min(100,Number(t.value)||70));save();toast("Nota mínima guardada");return}
 if(t.id==="ext"){c.exTxt=t.value.trim().slice(0,300);save();toast("Guardado")}});
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-exm],#exadd,[data-exd],[data-exu],[data-exok],[data-exno],[data-exr]"):null;if(!t)return;var c=course(exSel);if(!c)return;
 var by=function(a){return D.students.filter(function(x){return x.id===t.getAttribute(a)})[0]};
 if(t.hasAttribute("data-exm")){c.exMode=t.getAttribute("data-exm");save();panel();return}
 if(t.id==="exadd"){var q=$("#exqt").value.trim().replace(/\|/g,"/"),op=[1,2,3,4].map(function(n){return $("#exo"+n).value.trim().replace(/\|/g,"/")}),a=Number($("#exa").value);
  if(!q){toast("Escribí la pregunta");return}if(!op[0]||!op[1]){toast("Completá al menos 2 opciones");return}if(!op[a-1]){toast("La opción correcta está vacía");return}
  var keep=[],na=0;op.forEach(function(x,i){if(x){keep.push(x);if(i+1===a)na=keep.length}});c.exam=lines(c.exam).concat([[q].concat(keep).concat([na]).join("|")]).join("\n");c.exMode="online";save();toast("Pregunta agregada");panel();return}
 if(t.hasAttribute("data-exd")){if(!confirm("¿Quitar esta pregunta?"))return;var L=lines(c.exam);L.splice(Number(t.getAttribute("data-exd")),1);c.exam=L.join("\n");save();panel();return}
 if(t.hasAttribute("data-exu")){var L2=lines(c.exam),i=Number(t.getAttribute("data-exu")),x=L2[i];L2[i]=L2[i-1];L2[i-1]=x;c.exam=L2.join("\n");save();panel();return}
 if(t.hasAttribute("data-exok")){var s=by("data-exok");if(!s)return;s.exam={score:100,at:Date.now(),code:certCode(s),mode:"clase"};save();toast("Marcado como aprobado");panel();return}
 if(t.hasAttribute("data-exno")){var s2=by("data-exno");if(!s2)return;s2.exam={score:0,at:Date.now(),mode:"clase"};save();toast("Marcado para recuperar");panel();return}
 if(t.hasAttribute("data-exr")){var s3=by("data-exr");if(!s3||!confirm("¿Borrar el resultado de "+s3.name+"? Va a poder rendir de nuevo."))return;delete s3.exam;save();panel()}});

/* ---------- Reseñas de estudiantes (con foto opcional, aprobadas por el dueño) ---------- */
var RV={list:null,at:0};
function revStars(n){n=Math.max(1,Math.min(5,Number(n)||5));return"★★★★★".slice(0,n)+'<span style="opacity:.25">'+"★★★★★".slice(n)+'</span>'}
function revCardHtml(r){return'<div class="rvc"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>'+esc(r.name)+'</b><span class="rvs">'+revStars(r.stars)+'</span></div><p class="m" style="margin:8px 0 0;font-size:14px;line-height:1.5">“'+esc(r.txt)+'”</p>'+(r.photo?'<img loading="lazy" src="'+esc(r.photo)+'" alt="">':"")+'</div>'}
async function revLoad(force){if(!P("resenas")||!(CL&&CL.sb))return[];if(RV.list&&!force&&Date.now()-RV.at<120000)return RV.list;
 try{var r=await CL.sb.from("academia_reviews").select("id,name,txt,stars,photo,created_at").eq("business_id",BIZ).eq("status","aprobada").order("created_at",{ascending:false}).limit(12);RV.list=r.error?[]:(r.data||[]);RV.at=Date.now()}catch(e){RV.list=[]}return RV.list}
function revHome(){if(!P("resenas"))return;revLoad().then(function(L){if(!L.length||document.getElementById("mmrv"))return;var cta=app.querySelector(".cta9");if(!cta)return;
 cta.insertAdjacentHTML("beforebegin",'<div id="mmrv" style="margin:18px 0"><h2 style="font-family:Poppins,sans-serif">Opiniones de <span class="acc">estudiantes</span></h2><div class="rvg">'+L.map(revCardHtml).join("")+'</div></div>')})}
function revCard(){return'<div class="card row"><div><b>⭐ Contanos tu experiencia</b><div class="m" style="font-size:13px">Tu opinión ayuda a otras personas a elegir. Podés sumar una foto.</div></div><button class="btn s g" id="rvnew">Dejar mi reseña</button></div>'}
function revModal(){var st=5,ph="";var o=modal('<div class="row"><h2 style="margin:0">Tu reseña</h2><button class="btn s o" id="x">Cerrar</button></div>'+mmW("Se publica en la web de la academia cuando "+esc(MATS.name)+" la aprueba. Aparece con tu nombre y la inicial del apellido.")+
  '<label class="l">¿Cuántas estrellas?</label><div class="rvst">'+[1,2,3,4,5].map(function(n){return'<button data-st="'+n+'" class="on">★</button>'}).join("")+'</div>'+
  '<label class="l">Tu opinión</label><textarea id="rvt" rows="4" maxlength="400" placeholder="¿Qué te gustó del curso? ¿Qué lograste?"></textarea>'+
  '<label class="l">Foto (opcional)</label><img id="rvi" alt="" style="display:none;width:100%;border-radius:12px;margin-bottom:8px"><label class="btn w o" style="text-align:center;cursor:pointer">📷 Sumar una foto<input type="file" accept="image/*" id="rvf" style="display:none"></label>'+
  '<button class="btn w g" style="margin-top:14px" id="rvs">Enviar reseña</button>');o.onclick=null;
 $("#x",o).onclick=function(){o.remove()};
 A("[data-st]",function(b){b.onclick=function(){st=Number(b.getAttribute("data-st"));A("[data-st]",function(x){x.classList.toggle("on",Number(x.getAttribute("data-st"))<=st)},o)}},o);
 $("#rvf",o).onchange=function(){var f=this.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){var i=new Image();i.onload=function(){var M=720,sc=Math.min(1,M/Math.max(i.width,i.height)),cv=document.createElement("canvas");cv.width=Math.round(i.width*sc);cv.height=Math.round(i.height*sc);cv.getContext("2d").drawImage(i,0,0,cv.width,cv.height);ph=cv.toDataURL("image/jpeg",.72);var im2=$("#rvi",o);im2.src=ph;im2.style.display="block"};i.src=rd.result};rd.readAsDataURL(f)};
 $("#rvs",o).onclick=async function(){var t=$("#rvt",o).value.trim(),b=this;if(t.length<10){toast("Escribí un poquito más");return}if(!(CL&&CL.sb&&CL.ses)){toast("Entrá al campus para dejar tu reseña");return}
  b.disabled=true;b.textContent="Enviando…";var me=D.me?find(D.me):[],cid=cxCur?((me.filter(function(s){return s.id===cxCur})[0]||{}).cid||null):null;
  var r=await CL.sb.rpc("aca_review_add",{p_business:BIZ,p_txt:t,p_stars:st,p_photo:ph||null,p_course:cid});var d=r.data||{};
  if(r.error||!d.ok){toast(d.error||"No se pudo enviar. Probá de nuevo.");b.disabled=false;b.textContent="Enviar reseña";return}
  $(".md",o).innerHTML='<h2>¡Gracias! 💛</h2><p class="m">Recibimos tu reseña. Aparece en la web de la academia cuando '+esc(MATS.name)+' la apruebe.</p><button class="btn w g" id="x3">Listo</button>';$("#x3",o).onclick=function(){o.remove()}}}
document.addEventListener("click",function(e){if(e.target&&e.target.id==="rvnew")revModal()});
var RVP={tab:"pendiente"};
function pResenas(){var on=P("resenas");setTimeout(revPanelLoad,0);
 return'<div class="card"><label class="swr"><div><b>Reseñas de estudiantes</b><small>'+(on?"Prendidas: tus estudiantes ven «Dejar mi reseña» en el campus.":"Apagadas: no se piden ni se muestran.")+'</small></div><span class="sw"><input type="checkbox" data-perm="resenas"'+(on?" checked":"")+'><i></i></span></label>'+
  '<p class="m" style="font-size:12.5px;margin:10px 0 0;line-height:1.5"><b>Cómo funciona:</b> 1. El estudiante escribe su opinión desde el campus (puede sumar una foto). 2. Te llega un aviso. 3. Vos la aprobás o la rechazás acá. 4. Las aprobadas aparecen solas en la web.</p></div>'+
  '<div class="cxt" style="margin-top:12px">'+[["pendiente","Para aprobar"],["aprobada","Publicadas"],["rechazada","Rechazadas"]].map(function(x){return'<button data-rvt="'+x[0]+'" class="'+(RVP.tab===x[0]?"on":"")+'">'+x[1]+'</button>'}).join("")+'</div><div id="rvp"><p class="m">Cargando…</p></div>'}
async function revPanelLoad(){var box=document.getElementById("rvp");if(!box||!(CL&&CL.sb))return;
 var r=await CL.sb.from("academia_reviews").select("id,name,txt,stars,photo,status,created_at,course_id").eq("business_id",BIZ).eq("status",RVP.tab).order("created_at",{ascending:false}).limit(60);
 box=document.getElementById("rvp");if(!box)return;var L=r.data||[];
 box.innerHTML=L.length?L.map(function(v){var c=course(v.course_id);return'<div class="card"><div class="row" style="margin:0;align-items:flex-start"><div style="min-width:0"><b>'+esc(v.name)+'</b> <span class="rvs">'+revStars(v.stars)+'</span><div class="m" style="font-size:12px">'+esc(c?c.t:"")+' · '+fdate(new Date(v.created_at).getTime())+'</div></div><button class="mmx" data-rvd="'+v.id+'" title="Borrar">✕</button></div><p class="m" style="margin:8px 0 0;font-size:14px">“'+esc(v.txt)+'”</p>'+(v.photo?'<img src="'+esc(v.photo)+'" alt="" style="width:100%;max-width:320px;border-radius:12px;margin-top:8px">':"")+
  '<div class="chs" style="margin-top:10px">'+(v.status!=="aprobada"?'<button class="ch ok" data-rva="'+v.id+'">✅ Aprobar y publicar</button>':'<button class="ch" data-rvr="'+v.id+'">Quitar de la web</button>')+(v.status==="pendiente"?'<button class="ch no" data-rvr="'+v.id+'">Rechazar</button>':"")+'</div></div>'}).join(""):'<div class="card m">'+(RVP.tab==="pendiente"?"No hay reseñas para aprobar.":RVP.tab==="aprobada"?"Todavía no publicaste reseñas.":"No hay reseñas rechazadas.")+'</div>'}
document.addEventListener("click",async function(e){var t=e.target&&e.target.closest?e.target.closest("[data-rvt],[data-rva],[data-rvr],[data-rvd]"):null;if(!t)return;
 if(t.hasAttribute("data-rvt")){RVP.tab=t.getAttribute("data-rvt");panel();return}
 var id=Number(t.getAttribute("data-rva")||t.getAttribute("data-rvr")||t.getAttribute("data-rvd"));if(!id||!(CL&&CL.sb))return;
 if(t.hasAttribute("data-rvd")){if(!confirm("¿Borrar esta reseña? No se puede deshacer."))return;var d=await CL.sb.from("academia_reviews").delete().eq("id",id);toast(d.error?"No se pudo borrar":"Reseña borrada")}
 else{var ap=t.hasAttribute("data-rva"),u=await CL.sb.from("academia_reviews").update({status:ap?"aprobada":"rechazada"}).eq("id",id);toast(u.error?"No se pudo guardar":ap?"Publicada en la web ✓":"Listo")}
 RV.list=null;revPanelLoad()});

/* ---------- Calendario de clases en vivo (descargable al celular en un toque, .ics) ---------- */
function icsEsc(t){return String(t||"").replace(/\\/g,"\\\\").replace(/;/g,"\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n")}
function icsDt(ms){return new Date(ms).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"")}
function icsFile(ls,me){var url=location.origin+location.pathname+"#/campus",L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Multi Mats//Academia//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:"+icsEsc("Clases en vivo · "+MATS.name)];
 ls.forEach(function(l){var c=course(l.cid),show=!me||(l.res||[]).indexOf(D.me)>-1;
  L.push("BEGIN:VEVENT","UID:"+l.id+"@"+MATS.slug+".multimats","DTSTAMP:"+icsDt(Date.now()),"DTSTART:"+icsDt(l.at),"DTEND:"+icsDt(l.at+(Number(l.dur)||60)*60000),"SUMMARY:"+icsEsc(l.t+" · "+MATS.name),
   "DESCRIPTION:"+icsEsc((c?"Curso: "+c.t+"\n":"")+(show&&l.link?"Entrar a la clase: "+l.link+"\n":"Reservá tu lugar desde el campus.\n")+"Campus: "+url),"LOCATION:"+icsEsc(show&&l.link?l.link:"Online"),
   "BEGIN:VALARM","TRIGGER:-PT30M","ACTION:DISPLAY","DESCRIPTION:"+icsEsc(l.t),"END:VALARM","END:VEVENT")});
 L.push("END:VCALENDAR");return L.join("\r\n")}
function icsDown(ls,me,name){if(!ls.length){toast("No hay clases próximas");return}var b=new Blob([icsFile(ls,me)],{type:"text/calendar;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=(name||"clases-en-vivo")+".ics";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},3000);toast("Abrí el archivo y tocá «Agregar» en tu calendario")}
function lvNext(cids){var now=Date.now();return(D.lives||[]).filter(function(l){return l.at>now-2*3600e3&&(!cids||cids.indexOf(l.cid)>-1)}).sort(function(a,b){return a.at-b.at})}
function lvRows(ls,me){var mo="",h="";ls.forEach(function(l){var d=new Date(l.at),m=d.toLocaleDateString("es-AR",{month:"long",year:"numeric"}),c=course(l.cid),res=l.res||[],r=res.indexOf(D.me)>-1,left=Math.max((Number(l.cupo)||0)-res.length,0),end=new Date(l.at+(Number(l.dur)||60)*60000);
  if(m!==mo){mo=m;h+='<div class="lvm">'+esc(m)+'</div>'}
  h+='<div class="lvr"><div class="lvd"><small>'+d.toLocaleDateString("es-AR",{weekday:"short"})+'</small><b>'+d.getDate()+'</b></div><div class="in"><b>'+esc(l.t)+'</b><div class="m" style="font-size:12.5px">'+d.toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false})+' a '+end.toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false})+' h'+(c?' · '+esc(c.t):"")+(me?(l.cupo?' · '+left+' lugares':""):' · '+res.length+(l.cupo?'/'+l.cupo:"")+' reservas')+'</div></div><div class="bt">'+
   (me?(r&&l.link?'<a class="btn s ok" target="_blank" rel="noopener" href="'+esc(l.link)+'">Entrar</a>':r?'<span class="tag ok">Reservado</span>':'<button class="btn s g" data-rl="'+l.id+'"'+(l.cupo&&!left?" disabled":"")+'>Reservar</button>'):'<button class="mmx" data-lvx="'+l.id+'" title="Quitar">✕</button>')+
   '<button class="mmx" data-lvi="'+l.id+'" title="Agregar a mi calendario">📅</button></div></div>'});return h}
pLive=function(){var top="";
 if(!P("live"))return top+'<div class="card">Las clases en vivo están apagadas. Prendelas en Config → 🔘 Permisos («Clases en vivo»).</div>';
 var ls=lvNext(),cs=D.courses.filter(function(c){return c.tipo==="online"&&!c.src});
 return top+'<div class="card"><div class="row" style="margin:0"><h3 style="margin:0">Calendario ('+ls.length+')</h3>'+(ls.length?'<button class="btn s g" id="lvall">📅 Pasar todo a mi celular</button>':"")+'</div>'+(ls.length?lvRows(ls,false):'<p class="m" style="margin:10px 0 0">No hay clases en vivo próximas. Cargá la primera abajo.</p>')+'</div>'+
  '<div class="card"><h3>Nueva clase en vivo</h3><label class="l">Título</label><input id="lvt" maxlength="80" placeholder="Ej: Práctica en vivo y preguntas"><label class="l">Curso</label><select id="lvc">'+cs.map(function(c){return'<option value="'+c.id+'">'+esc(c.t)+'</option>'}).join("")+'</select>'+
  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label class="l">Día</label><input id="lvd" type="date"></div><div><label class="l">Hora</label><input id="lvh" type="time" value="19:00"></div></div>'+
  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label class="l">Duración</label><select id="lvu">'+[30,45,60,90,120].map(function(n){return'<option value="'+n+'"'+(n===60?" selected":"")+'>'+(n<60?n+" min":n===60?"1 hora":n===90?"1 h 30 min":"2 horas")+'</option>'}).join("")+'</select></div><div><label class="l">Cupo</label><input id="lvq" type="number" min="0" value="15"></div></div>'+
  '<label class="l">Link de la clase (Zoom, Meet o Jitsi)</label><input id="lvl" placeholder="https://zoom.us/j/...">'+
  '<label class="l">Repetir</label><select id="lvr"><option value="1">Solo esa fecha</option>'+[2,3,4,6,8,12].map(function(n){return'<option value="'+n+'">Todas las semanas, '+n+' veces</option>'}).join("")+'</select>'+
  '<button class="btn w g" style="margin-top:12px" id="lvadd">Agregar al calendario</button></div>'};
liveHtml=function(me){if(!P("live"))return"";var now=Date.now(),cids=me.filter(function(s){return s.st==="pagado"&&!s.paused&&s.exp>now}).map(function(s){return s.cid}),ls=lvNext(cids);if(!ls.length)return"";
 return'<div class="card"><div class="row" style="margin:0"><h3 style="margin:0">🎥 Clases en vivo</h3><button class="btn s g" id="lvme">📅 Agregar a mi calendario</button></div>'+lvRows(ls,true)+'</div>'};
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("#lvadd,#lvall,#lvme,[data-lvi],[data-lvx]"):null;if(!t)return;
 if(t.id==="lvadd"){var ti=$("#lvt").value.trim(),c=$("#lvc").value,d=$("#lvd").value,h=$("#lvh").value,lk=$("#lvl").value.trim(),n=Number($("#lvr").value)||1;
  if(!ti){toast("Poné el título");return}if(!c){toast("Primero creá un curso online");return}if(!d||!h){toast("Elegí día y hora");return}if(lk&&!/^https?:\/\//.test(lk)){toast("Pegá el link completo (https://…)");return}
  var at=new Date(d+"T"+h).getTime();if(at<Date.now()-3600e3){toast("Esa fecha ya pasó");return}D.lives=D.lives||[];
  for(var k=0;k<n;k++)D.lives.push({id:"v"+Date.now()+k,t:ti,cid:c,at:at+k*7*DAY,dur:Number($("#lvu").value)||60,link:lk,cupo:Number($("#lvq").value)||0,res:[]});save();toast(n>1?n+" clases agregadas":"Clase agregada");panel();return}
 if(t.id==="lvall"){icsDown(lvNext(),false,"clases-en-vivo-"+MATS.slug);return}
 if(t.id==="lvme"){var me=D.me?find(D.me):[],now=Date.now();icsDown(lvNext(me.filter(function(s){return s.st==="pagado"&&!s.paused&&s.exp>now}).map(function(s){return s.cid})),true,"mis-clases-en-vivo");return}
 if(t.hasAttribute("data-lvi")){var l=(D.lives||[]).filter(function(x){return x.id===t.getAttribute("data-lvi")})[0];if(l)icsDown([l],!!(D.me&&!CL.owner),"clase-"+String(l.t).toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,30));return}
 if(t.hasAttribute("data-lvx")){if(!confirm("¿Quitar esta clase del calendario?"))return;D.lives=(D.lives||[]).filter(function(x){return x.id!==t.getAttribute("data-lvx")});save();panel()}});

/* ---------- «Mis cursos»: cada curso por su nombre ---------- */
function myCourses(me){var o=modal('<div class="row"><h2 style="margin:0">📚 Mis cursos</h2><button class="btn s o" id="x">Cerrar</button></div>'+me.map(function(s){var c=course(s.cid);if(!c)return"";var on=c.tipo==="online",ok=on&&cxOk(s,c)&&!s.paused&&cxLeft(s)>0,ls=cxLs(c),dn=ls.filter(function(l){return cxDone(s,l)}).length;
  return'<button class="mmcr" data-mc="'+s.id+'"'+(ok?"":" disabled")+'><img src="'+esc(im(c.img))+'" alt=""><span><b>'+esc(c.t)+'</b><small>'+(ok?dn+" de "+ls.length+" clases vistas":!on?"Presencial · lugar confirmado":s.paused?"Acceso en pausa":!cxOk(s,c)?"Esperando la confirmación del pago":"Acceso vencido")+'</small></span><em>›</em></button>'}).join(""));
 $("#x",o).onclick=function(){o.remove()};A("[data-mc]",function(b){b.onclick=function(){o.remove();cxCur=b.getAttribute("data-mc");cxTab="clases";D.sel=null;campus();window.scrollTo(0,0)}},o)}

/* ---------- Instalar app: se esconde si ya está instalada y vuelve si la desinstalan ---------- */
var INSK="mm-inst-aca-"+MATS.slug;
function acaInstalled(){try{return window.matchMedia("(display-mode: standalone)").matches||!!navigator.standalone||localStorage.getItem(INSK)==="1"}catch(e){return false}}
function mmInstTidy(){var on=acaInstalled();document.documentElement.classList.toggle("mm-inst",on);if(on)document.querySelectorAll(".mi").forEach(function(a){if(/Instalar app/.test(a.textContent))a.style.display="none"})}
window.addEventListener("beforeinstallprompt",function(){try{localStorage.removeItem(INSK)}catch(e){}mmInstTidy()});
window.addEventListener("appinstalled",function(){try{localStorage.setItem(INSK,"1")}catch(e){}mmInstTidy();var b=document.getElementById("ins");if(b)b.style.display="none"});
var installApp_m=installApp;installApp=function(){var p=window.__dip;if(p){p.prompt();window.__dip=null;try{p.userChoice.then(function(r){if(r&&r.outcome==="accepted"){try{localStorage.setItem(INSK,"1")}catch(e){}mmInstTidy()}})}catch(e){}return}return installApp_m()};
mmInstTidy();

/* ---------- Portada de la academia: todo editable, con límite y dónde se ve ---------- */
function fldM(k,l,max,ta,ph,hint){var v=String((D.site||{})[k]==null?"":D.site[k]);return'<label class="l">'+l+'</label>'+(ta?'<textarea data-o="site" data-f="'+k+'" maxlength="'+max+'" rows="'+(ta===1?3:ta)+'"'+(ph?' placeholder="'+esc(ph)+'"':"")+'>'+esc(v)+'</textarea>':'<input data-o="site" data-f="'+k+'" maxlength="'+max+'" value="'+esc(v)+'"'+(ph?' placeholder="'+esc(ph)+'"':"")+'>')+(hint?'<small class="cxm" style="display:block;margin-top:3px">'+hint+'</small>':"")}
function siteCard(t,where,body){return'<details class="card mmdd"><summary>'+t+'</summary>'+mmW(where)+body+'</details>'}
pSite=function(){var N=MATS.name;D.site=D.site||{};
 return designCard()+banCard()+
  '<div style="margin:0 0 8px"><button class="btn s o" id="banv">👀 Ver cómo queda mi academia</button></div>'+
  siteCard("1. Título principal","Arriba de todo, sobre el banner.",fldM("kick","Frase chica de arriba",40,0,"Ej: ACADEMIA "+N.toUpperCase())+fldM("t1","Título (parte blanca)",30,0,"Ej: Aprendé con")+fldM("acc","Título (parte de color)",40,0,"Ej: "+N)+
   fldM("hvid","Video de presentación (link de YouTube, opcional)",120,0,"https://youtu.be/…","Si lo cargás, aparece el botón para verlo.")+fldM("hvidT","Texto del botón del video",30,0,"Conocé a "+N))+
  siteCard("2. Números de confianza","Franja de números debajo del banner.",fldM("nums","Una línea por número: número|texto",200,4,"8000|Estudiantes\n12|Años de experiencia","Solo números (sin «+» ni puntos): se animan al cargar la página."))+
  siteCard("3. Tu método (fichas)","Bloque «Tu carrera, nuestro método».",'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div>'+fldM("h1a","Título",30,0,"Tu carrera,")+'</div><div>'+fldM("h1b","Parte de color",30,0,"nuestro método")+'</div></div>'+fldM("tiles","Fichas: ícono|título|texto (una por línea)",400,4,"🎬|Clases grabadas|Aprendé a tu ritmo"))+
  siteCard("4. Resultados reales","Bloque de trabajos. Las fotos se cargan en la pestaña 🖼 Trabajos.",'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div>'+fldM("h2a","Título",30,0,"Resultados")+'</div><div>'+fldM("h2b","Parte de color",30,0,"reales")+'</div></div>'+fldM("wsub","Bajada",90,0,"Trabajos de "+N+" y de sus estudiantes.")+fldM("trust","Frase de confianza (con ★)",90,0)+fldM("wbtn","Texto del botón",30,0,"Quiero este resultado →")+'<button class="btn s o" style="margin-top:10px" data-t="works">Cargar o cambiar las fotos →</button>')+
  siteCard("5. Cursos","Listado «Cursos disponibles». Los cursos se crean en Cursos → 📚 Cursos.",'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div>'+fldM("h3a","Título",30,0,"Cursos")+'</div><div>'+fldM("h3b","Parte de color",30,0,"disponibles")+'</div></div>')+
  siteCard("6. Preguntas frecuentes","Bloque «Preguntas frecuentes», al final.",fldM("faqs","Una por línea: pregunta|respuesta",1500,6))+
  siteCard("7. Cierre","Franja final con el botón «Ver cursos».",fldM("cta","Frase de cierre",40,0,"¿Empezamos hoy?"))+
  siteCard("8. Contacto y redes","Botones de WhatsApp, Instagram y dirección de la web de la academia.",'<p class="m" style="font-size:13px;margin:0 0 10px">Se toman de tu tienda para no cargarlos dos veces. Si los cambiás allá, cambian acá.</p><a class="btn s g" href="'+MATS.admin+'/marca">Cambiar en Mi tienda → Contacto</a>')+
  siteCard("9. Promoción","Cartel de promoción de la portada.",'<button class="btn s o" data-t="promo">Ir a 🎁 Promoción →</button>')};
document.addEventListener("change",function(e){var t=e.target;if(t&&t.getAttribute&&t.getAttribute("data-o")==="site"&&t.getAttribute("data-f")==="hvid"){var v=t.value.trim(),id=ytId(v);if(v&&!/^[A-Za-z0-9_-]{11}$/.test(id||"")){toast("Pegá el link completo del video de YouTube");return}D.site.hvid=id||"";save()}});
/* aplica los textos propios en la portada y completa lo que falta */
function acaHomeFix(){var S=D.site||{},h2=app.querySelectorAll("h2"),N=MATS.name;
 var set=function(el,a,b){if(el&&(a||b))el.innerHTML=esc(a||"")+' <span class="acc">'+esc(b||"")+'</span>'};
 h2.forEach(function(h){var t=h.textContent;if(/^Tu carrera/.test(t))set(h,S.h1a||"Tu carrera,",S.h1b||"nuestro método");else if(/^Resultados/.test(t)){set(h,S.h2a||"Resultados",S.h2b||"reales");var p=h.nextElementSibling;if(p&&S.wsub)p.textContent=S.wsub}else if(/^Cursos/.test(t))set(h,S.h3a||"Cursos",S.h3b||"disponibles")});
 var cta=app.querySelector(".cta9 span");if(cta&&S.cta)cta.textContent=S.cta;var hv=document.getElementById("hv");if(hv&&S.hvidT)hv.textContent=S.hvidT;
 var wb=app.querySelector('.trust9+button[data-go="cursos"]');if(wb&&S.wbtn)wb.textContent=S.wbtn;
 /* sin trabajos propios: se muestran los predeterminados (los de la tienda) */
 if(!(D.works||[]).some(function(x){return x.on})&&!document.getElementById("mmws")){var W=(MATS.works||[]).filter(function(w){return w&&w.url}).slice(0,12),tl=app.querySelector(".tiles");
  if(W.length&&tl&&tl.parentNode){tl.parentNode.insertAdjacentHTML("afterend",'<div class="w" id="mmws" style="padding-top:20px"><h2 style="font-family:Poppins,sans-serif;font-size:30px">'+esc(S.h2a||"Resultados")+' <span class="acc">'+esc(S.h2b||"reales")+'</span></h2><p class="m" style="margin:0 0 8px">'+esc(S.wsub||"Trabajos de "+N+".")+'</p>'+(S.trust?'<div class="trust9">★ '+esc(S.trust)+'</div>':"")+'<button class="btn s o" data-go2="cursos" style="margin:8px 0">'+esc(S.wbtn||"Quiero este resultado →")+'</button><div class="car">'+W.map(function(x){return'<figure><img loading="lazy" src="'+esc(x.url)+'" alt=""><figcaption>'+esc(x.caption||"")+'</figcaption></figure>'}).join("")+'</div></div>');
   var b=app.querySelector("[data-go2]");if(b)b.onclick=function(){go("cursos")}}}
 revHome()}
var academia_r15=academia;academia=function(){var r=academia_r15.apply(this,arguments);try{acaHomeFix()}catch(e){}return r};
/* Trabajos: cómo se manejan */
var pWorks_r15=pWorks;
pWorks=function(){var own=(D.works||[]).filter(function(x){return x.on}).length,def=(MATS.works||[]).length;
 return'<div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:6px">Cómo funciona</h3><p class="m" style="font-size:13px;margin:0;line-height:1.55">'+
  (own?"Estás mostrando <b>"+own+" trabajos propios</b> de la academia.":"Todavía no cargaste trabajos propios: la web muestra "+(def?"los <b>trabajos de tu tienda</b> ("+def+") como predeterminados":"el bloque oculto hasta que subas el primero")+".")+'<br>1. Tocá «Subir foto nueva» (se achica sola). 2. Escribí una frase corta (máx. 60). 3. Usá «Mostrar» para que aparezca o no. 4. «Quitar» la borra. Ideal: fotos cuadradas de 1080 × 1080, con buena luz.</p></div>'+pWorks_r15()};

/* ---------- Limpieza: borrar con ✕ y mover cada cosa a su sección ---------- */
var mmHome=false;
var pagoCard_r15=pagoCard;pagoCard=function(s,mode){var h=pagoCard_r15(s,mode);h=h.replace('<div class="sc9">','<div class="sc9" style="position:relative;padding-right:44px"><button class="mmx" data-dx="'+s.id+'" data-dm="'+mode+'" title="'+(mode==="h"&&s.st==="pagado"?"Quitar del historial":"Eliminar")+'">✕</button>');
 if(mmHome)h=h.replace(/<\/div><\/div>$/,'<button class="ch" data-mvh="'+s.id+'">↪ Mover a Pagos</button></div></div>');return h};
var pPagos_r15=pPagos;pPagos=function(){var all=D.students;D.students=all.filter(function(s){return!s.hid});try{return pPagos_r15()}finally{D.students=all}};
var pResumen_r15=pResumen;pResumen=function(){var all=D.students;D.students=all.filter(function(s){return!(s.ihome&&s.ihome===s.st)});mmHome=true;try{return pResumen_r15().replace(/(\d+) interesada\(s\)/g,"$1 interesado(s)").replace(/>Activas</g,">Activos<")}finally{mmHome=false;D.students=all}};
var alCard_r15=alCard;alCard=function(a,seen){var h=alCard_r15(a,seen).replace(">Marcar como vista<",">↪ Mover a "+esc(a.sec)+"<");if(a.k&&a.k.indexOf("l:")===0)h=h.replace('<div class="al9b">','<div class="al9b"><button class="mmx" data-ldx="'+esc(a.k.slice(2))+'" title="Borrar interesado">✕</button>');return h};
var pLeads_r15=pLeads;pLeads=function(){var h=pLeads_r15();
 (D.students||[]).filter(function(s){return s.st==="reservado"}).forEach(function(s){h=h.replace('<b>'+esc(s.name)+'</b><div class="m" style="font-size:13px">'+esc((course(s.cid)||{}).t||""),'<b>'+esc(s.name)+'</b><div class="m" style="font-size:13px">'+esc((course(s.cid)||{}).t||"")+' <button class="mmx" style="width:24px;height:24px;font-size:11px;margin-left:6px" data-dx="'+s.id+'" data-dm="res" title="Borrar">✕</button>')});
 (D.leads||[]).forEach(function(l){h=h.replace('<b>'+esc(l.name)+'</b><div class="m" style="font-size:13px">'+esc(l.src),'<b>'+esc(l.name)+'</b><div class="m" style="font-size:13px"><button class="mmx" style="width:24px;height:24px;font-size:11px;margin-right:6px" data-ldx="'+esc(l.id)+'" title="Borrar">✕</button>'+esc(l.src))});
 return h.replace(/Pidieron la clase de muestra/,"Pidieron información o la clase de muestra")};
async function mmDel(s,mode){if(!s)return;
 if(s.st==="pagado"&&mode==="h"){s.hid=true;save();toast("Quitado del historial. Sigue con su acceso.");panel();return}
 if(s.st==="pagado"){toast("Tiene acceso al campus: primero expulsalo desde Estudiantes");return}
 var c=course(s.cid)||{},msg=s.st==="senia"?"¿Borrar el registro de la seña de "+s.name+" («"+(c.t||"")+"»)? Se borra también del historial de pagos. No se puede deshacer.":"¿Borrar a "+s.name+" («"+(c.t||"")+"»)? No se puede deshacer.";
 if(!confirm(msg))return;
 if(s.rid&&CL&&CL.sb){var r=await CL.sb.from("academia_students").delete().eq("id",s.rid);if(r.error){toast("No se pudo borrar. Probá de nuevo.");return}}
 D.students=D.students.filter(function(x){return x!==s});try{delete CL.sh[s.id]}catch(e){}saveLocal();save();toast("Borrado");panel()}
document.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-dx],[data-ldx],[data-mvh]"):null;if(!t)return;e.preventDefault();e.stopPropagation();
 if(t.hasAttribute("data-dx")){mmDel(D.students.filter(function(x){return x.id===t.getAttribute("data-dx")})[0],t.getAttribute("data-dm"));return}
 if(t.hasAttribute("data-mvh")){var s=D.students.filter(function(x){return x.id===t.getAttribute("data-mvh")})[0];if(!s)return;s.ihome=s.st;save();toast("Movido a Pagos. Ya no aparece en el Inicio.");panel();return}
 if(t.hasAttribute("data-ldx")){var id=t.getAttribute("data-ldx"),l=(D.leads||[]).filter(function(x){return String(x.id)===id})[0];if(!l||!confirm("¿Borrar a "+l.name+" de interesados?"))return;D.leads=D.leads.filter(function(x){return x!==l});save();toast("Borrado");panel()}},true);

/* ---------- Dónde se ve cada cosa: una línea arriba de cada sección del panel ---------- */
/* Usabilidad 8: el panel en 4 grupos claros (más Inicio). Mismas pestañas de siempre, solo reordenadas. */
GR.length=0;[["inicio","🏠","Inicio",["resumen"]],["cur","📚","Cursos",["cursos","clases","examenes","live"]],["alum","🎓","Estudiantes",["alumnos","leads","resenas","msgs"]],["pagos","💳","Cobros",["pagos","ventas","promo","ajustes"]],["web","🌐","Mi web",["site","works","perm"]]].forEach(function(g){GR.push(g)});
TL.resenas="⭐ Reseñas";TL.examenes="📝 Exámenes";TL.alumnos="🎓 Estudiantes";TL.ajustes="🏦 Datos para cobrar";TL.perm="🔘 Qué se muestra";
var WH={resumen:"Solo en tu panel: lo que tenés que mirar hoy.",pagos:"Solo en tu panel. ✕ borra el registro, o lo saca del historial si ya tiene acceso.",leads:"Solo en tu panel. ✕ borra a quien ya no te interesa seguir.",alumnos:"Solo en tu panel. Cada estudiante ve su acceso en el campus y recibe un mail cuando lo expulsás o lo volvés a habilitar.",live:"Campus de estudiantes (Clases en vivo) y el calendario del celular de quien lo descargue. El link solo lo ven quienes reservaron.",
 cursos:"Web de la academia (Cursos disponibles) y tu tienda (sección Formación). Los cursos sin publicar solo los ves vos.",clases:"Solo dentro del campus, para estudiantes con acceso a ese curso. En la web se ve el temario y, si lo dejás prendido, la cantidad de clases.",
 ventas:"Checkout de la academia (cupones y ofertas al pagar).",perm:"Web de la academia y campus: lo que apagás desaparece de los dos.",msgs:"Mensajes de WhatsApp que mandás desde el panel (no se publican).",
 promo:"Portada de la web de la academia.",site:"Web de la academia (no cambia tu tienda). Tocá cada bloque para abrirlo: se guarda solo.",works:"Web de la academia, bloque «Resultados reales» (no cambia tu tienda).",ajustes:"Checkout de la academia y comprobantes. Los datos de cobro salen de tu tienda.",resenas:"Web de la academia, sección «Opiniones de estudiantes» (solo las aprobadas).",examenes:"Campus de estudiantes, pestaña Certificado. Solo lo ven quienes tienen el curso."};
HELP.resenas=["Tus estudiantes dejan su opinión desde el campus (con foto si quieren). Vos aprobás o rechazás cada una.","Sí, las aprobadas"];
HELP.examenes=["Elegís cómo se evalúa cada curso: sin examen, examen online con preguntas o evaluación individual 1 a 1.","No, solo en el campus"];
HELP.leads=HELP.leads||["Personas que pidieron información o reservaron sin pagar. Escribiles, movelas o borralas con ✕.","No, es solo para vos"];
hint=function(t){var h=HELP[t],w=WH[t];if(!h&&!w)return"";return'<div class="hint9"><b>Para qué sirve</b><span>'+(h?h[0]:"")+'</span><em>📍 Dónde se ve: '+(w||h[1])+'</em></div>'};
var panel_r15=panel;panel=function(){var r=panel_r15.apply(this,arguments);try{var pb=document.getElementById("pb9");if(pb&&!pb.querySelector(".mmw,.hint9")&&WH[tab])pb.insertAdjacentHTML("afterbegin",mmW(WH[tab]))}catch(e){}return r};
/* Números de confianza: «8.000» o «+1.200» se animan completos (antes el punto cortaba el número en 8). */
countUp=function(){A("[data-cu]",function(el){var m=/^(\D*)(\d[\d.]*)(\D*)$/.exec(el.getAttribute("data-cu"));if(!m)return;var to=parseInt(m[2].replace(/\./g,""),10),t0=Date.now();(function f(){var k=Math.min(1,(Date.now()-t0)/1200),v=Math.round(to*(1-Math.pow(1-k,3)));el.textContent=m[1]+v.toLocaleString("es-AR")+m[3];if(k<1)requestAnimationFrame(f)})()})};

/* ===== Menú ☰ unificado (igual al de las tiendas y al menú de Luciana Moyano Studio): logo y frase al pie ===== */
(function(){var st=document.createElement("style");st.textContent=".mnx-ov{--pk:var(--g,#d4aa55)} .mnx-g>summary::after,.mnx-g>summary::before{display:none!important;content:none!important} .mnx-g{border:0!important;background:none!important;padding:0!important;margin:0!important;box-shadow:none!important;border-radius:0!important} .mnx img{display:block} .mnx-ar svg{width:18px;height:18px;display:block} .mnx-qi svg{width:22px;height:22px;display:block} .mnx-qr svg{width:18px;height:18px;display:block} .mnx-ic svg{display:block} "+".mnx-ov { position: fixed; inset: 0; z-index: 80; display: flex; } .mnx-bg { position: absolute; inset: 0; background: rgba(0,0,0,.62); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); animation: mnxf .25s ease-out; } @keyframes mnxf { from { opacity: 0; } } @keyframes mnxin { from { transform: translateX(-100%); } } .mnx { position: relative; z-index: 1; display: flex; flex-direction: column; width: min(88vw, 370px); height: 100%; padding: 20px 18px 26px; overflow-y: auto; overflow-x: hidden; color: #fff; isolation: isolate;   border-right: 1px solid color-mix(in srgb, var(--pk) 35%, transparent); border-radius: 0 30px 30px 0; animation: mnxin .25s ease-out;   background: radial-gradient(90% 32% at 50% 0%, color-mix(in srgb, var(--pk) 30%, transparent), transparent 75%), radial-gradient(70% 30% at 100% 55%, color-mix(in srgb, var(--pk) 14%, transparent), transparent 75%), radial-gradient(80% 25% at 0% 100%, color-mix(in srgb, var(--pk) 18%, transparent), transparent 75%), linear-gradient(175deg, #15120d 0%, #0b0a08 55%, #070605 100%);   box-shadow: 0 0 50px color-mix(in srgb, var(--pk) 25%, transparent); font-family: var(--font-body, Inter), system-ui, sans-serif; } .mnx-x { position: absolute; top: 14px; right: 14px; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(255,255,255,.06); border: 1.5px solid rgba(255,255,255,.5); font-size: 15px; z-index: 2; cursor: pointer; } .mnx-h { display: flex; flex-direction: column; align-items: center; margin: 30px 0 8px; padding: 0 0 14px; position: relative; text-align: center; } .mnx-h img { mix-blend-mode: lighten; width: auto; max-width: min(70%, 220px); max-height: 92px; object-fit: contain; filter: drop-shadow(0 0 14px color-mix(in srgb, var(--pk) 55%, transparent)); } .mnx-h b { font-size: 24px; font-weight: 600; line-height: 1.1; } .mnx-h::after { content: \"\"; position: absolute; bottom: 0; left: 15%; right: 15%; height: 1px; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--pk) 80%, #fff), transparent); box-shadow: 0 0 8px var(--pk); } .mnx-tag { margin-top: 8px; font-size: 11.5px; font-weight: 500; letter-spacing: .18em; text-transform: uppercase; color: color-mix(in srgb, var(--pk) 45%, #fff); } .mnx-s { display: flex; align-items: center; gap: 10px; font-size: 11.5px; font-weight: 700; letter-spacing: .26em; text-transform: uppercase; color: color-mix(in srgb, var(--pk) 70%, #fff); margin: 16px 2px 8px; } .mnx-s::after { content: \"\"; flex: 1; height: 1px; background: linear-gradient(90deg, color-mix(in srgb, var(--pk) 55%, transparent), transparent); } .mnx-i, .mnx-g > summary { position: relative; display: flex; align-items: center; gap: 13px; width: 100%; margin: 0 0 7px; padding: 9px 12px 9px 9px; border-radius: 16px; border: 1px solid rgba(255,255,255,.08);   background: linear-gradient(135deg, rgba(255,255,255,.05), rgba(255,255,255,.015)); color: #fff !important; font-size: 15px; font-weight: 500; text-decoration: none; text-align: left; cursor: pointer; transition: transform .18s, border-color .2s, background .2s, box-shadow .2s; list-style: none; } .mnx-g > summary::-webkit-details-marker { display: none; } .mnx-i:hover, .mnx-i:active, .mnx-g > summary:hover, .mnx-g[open] > summary { border-color: color-mix(in srgb, var(--pk) 60%, transparent); background: linear-gradient(135deg, color-mix(in srgb, var(--pk) 22%, transparent), color-mix(in srgb, var(--pk) 8%, transparent)); box-shadow: 0 0 18px color-mix(in srgb, var(--pk) 25%, transparent); } .mnx-i:active { transform: scale(.98); } .mnx-ic { flex: none; width: 38px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: color-mix(in srgb, var(--pk) 55%, #fff); background: color-mix(in srgb, var(--pk) 14%, transparent); border: 1px solid color-mix(in srgb, var(--pk) 40%, transparent); box-shadow: inset 0 0 10px color-mix(in srgb, var(--pk) 18%, transparent); } .mnx-ic svg { width: 21px; height: 21px; } .mnx-l { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .mnx-ar { display: flex; opacity: .45; transition: transform .2s, opacity .2s; font-style: normal; } .mnx-i:hover .mnx-ar { opacity: 1; transform: translateX(3px); } .mnx-ch { font-style: normal; opacity: .7; transition: transform .25s; } .mnx-g[open] .mnx-ch { transform: rotate(180deg); } .mnx-gb { margin: -2px 0 10px 22px; padding: 4px 0 2px 14px; border-left: 1.5px solid color-mix(in srgb, var(--pk) 40%, transparent); } .mnx-gb .mnx-i { padding: 7px 10px 7px 7px; font-size: 14.5px; border-radius: 14px; } .mnx-gb .mnx-ic { width: 32px; height: 32px; border-radius: 10px; } .mnx-c { display: flex; align-items: center; gap: 11px; width: 100%; padding: 10px 8px; border-radius: 12px; color: #fff !important; font-size: 15px; font-weight: 500; text-decoration: none; transition: background .2s, padding-left .2s; } .mnx-c:hover, .mnx-c:active { background: color-mix(in srgb, var(--pk) 16%, transparent); padding-left: 14px; } .mnx-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--pk); box-shadow: 0 0 8px var(--pk); flex: none; } .mnx-ft { margin-top: auto; padding-top: 18px; } .mnx-q { display: flex; align-items: center; gap: 12px; padding: 14px 12px; border-radius: 18px; border: 1px solid color-mix(in srgb, var(--pk) 35%, transparent); background: linear-gradient(135deg, color-mix(in srgb, var(--pk) 14%, transparent), color-mix(in srgb, var(--pk) 6%, transparent)); box-shadow: inset 0 0 22px color-mix(in srgb, var(--pk) 7%, transparent); } .mnx-qi { flex: none; color: var(--pk); padding-right: 10px; border-right: 1px solid rgba(255,255,255,.18); display: flex; } .mnx-qb { flex: 1; min-width: 0; } .mnx-qb small { display: block; font-size: 10.5px; letter-spacing: .2em; font-weight: 600; color: color-mix(in srgb, var(--pk) 45%, #fff); } .mnx-qb p { margin: 4px 0 0; font-size: 14.5px; line-height: 1.3; font-style: italic; color: #fff; min-height: 2.6em; transition: opacity .38s ease, transform .38s ease; } .mnx-qb p.out { opacity: 0; transform: translateY(4px); } .mnx-qr { flex: none; width: 36px; height: 36px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.06); color: #fff; display: grid; place-items: center; cursor: pointer; transition: transform .4s, background .2s; } .mnx-qr:hover { background: color-mix(in srgb, var(--pk) 25%, transparent); transform: rotate(180deg); } .mnx-lg { display: flex; justify-content: center; margin: 18px 0 0; } .mnx-lg img { mix-blend-mode: lighten; width: auto; max-width: 140px; max-height: 70px; object-fit: contain; opacity: .55; } .mnx-lg b { font-size: 18px; opacity: .55; } @media (prefers-reduced-motion: reduce) { .mnx, .mnx-bg { animation: none; } }";document.head.appendChild(st)})();
var MMFR=["Darte un momento para vos también es cuidarte.", "Hoy es un buen día para empezar algo nuevo.", "Invertir en vos siempre vale la pena.", "Los pequeños cambios hacen grandes diferencias.", "Aprender algo nuevo te abre puertas que no imaginabas.", "Confiá en tu proceso: cada paso cuenta.", "La constancia le gana al talento cuando el talento no es constante.", "Lo que hacés por vos hoy, lo agradecés mañana.", "Animarte es el primer paso para lograrlo.", "Cada clase te acerca a la persona que querés ser."],MMFRD=["Un buen servicio crea clientes para toda la vida.", "Tu esfuerzo de hoy es el orgullo de mañana.", "Si lo podés soñar, podés empezar a construirlo.", "Cada estudiante feliz es tu mejor publicidad.", "Descansar también es parte de crecer.", "Paso a paso se construyen los grandes proyectos.", "Confiá en tu proceso: vas por buen camino.", "Enseñar es aprender dos veces."];
function mmSv(d){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'}
var MMI={home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/>',play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',award:'<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-2.5 5 2.5-1.5-7.5"/>',dl:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',wa:'<path d="M3.5 20.5l1.3-4.4A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a4.5 4.5 0 0 1-2.2-2.2l.8-1-1-2z"/>',ig:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',store:'<path d="M3 9l1.6-5h14.8L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',quote:'<path d="M10 7H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2.5c0 2-1 3-3 3.5M20 7h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2.5c0 2-1 3-3 3.5"/>',spin:'<path d="M20 11a8 8 0 0 0-14.5-4.2L3 9.5M3 4v5.5h5.5M4 13a8 8 0 0 0 14.5 4.2L21 14.5M21 20v-5.5h-5.5"/>'};
var _mmFt=null;
drawer=function(){var S=D.site||{},own=!!(MATS.staff||(CL&&CL.owner)),inPanel=/^#\/(panel|tienda-panel)/.test(location.hash||""),act=(D.courses||[]).filter(function(c){return c.act}),smp=act.filter(function(c){return c.sample})[0],ws=(D.works||[]).filter(function(x){return x.on});
 var A2=[],k=0,row=function(ic,l,fn){var i=k++;A2[i]=fn;return'<a class="mnx-i" data-k="'+i+'" href="javascript:void 0"><span class="mnx-ic">'+mmSv(MMI[ic]||ic)+'</span><span class="mnx-l">'+esc(l)+'</span><i class="mnx-ar">'+mmSv('<path d="M9 6l6 6-6 6"/>')+'</i></a>'},
 ext=function(ic,l,h){return'<a class="mnx-i" target="_blank" rel="noopener" href="'+esc(h)+'"><span class="mnx-ic">'+(MMSOC[ic]?SOCI(MMSOC[ic],22):mmSv(MMI[ic]))+'</span><span class="mnx-l">'+esc(l)+'</span><i class="mnx-ar">'+mmSv('<path d="M9 6l6 6-6 6"/>')+'</i></a>'},
 grp=function(t,ic,body,open){return body?'<details class="mnx-g"'+(open?' open':'')+'><summary><span class="mnx-ic">'+mmSv(MMI[ic])+'</span><span class="mnx-l">'+t+'</span><i class="mnx-ch">▾</i></summary><div class="mnx-gb">'+body+'</div></details>':''},
 sec=function(t){return'<div class="mnx-s">'+t+'</div>'},
 to=function(h,id){return function(){if((location.hash||"#/")!==h)nav(h);setTimeout(function(){id?go(id):window.scrollTo(0,0)},150)}};
 var h=sec("Navegación")+row("home","Inicio de la academia",to("#/academia"))+(act.length?row("grid","Todos los cursos",to("#/academia","cursos")):"")+(smp?row("play","Clase de muestra gratis",function(){nav("#/academia");setTimeout(function(){sampleModal(smp)},150)}):"")+row("user","Mi campus",to("#/ingresar"))+(P("examen")?row("award","Verificar un certificado",to("#/verificar")):"")+row("dl","Instalar la app",function(){installApp()});
 if(own)h+=sec("Tu negocio")+row("gear","Panel de la academia",to("#/panel"))+(MATS.shop!==false?row("store","Panel de la tienda",function(){location.href=MATS.admin})+row("store","Ir a la tienda",function(){location.href=MATS.home}):"");
 else if(MATS.shop!==false)h+=row("store","Ir a la tienda",function(){location.href=MATS.home});
 h+=sec("Más información")+grp("Secciones","grid",(ws.length?row("img","Trabajos",to("#/academia","trabajos")):"")+row("info","Cómo funciona",to("#/academia","como"))+row("quote","Preguntas frecuentes",to("#/academia","faq")),0)
  +grp("Contacto","phone",(S.wa?ext("wa","WhatsApp","https://wa.me/"+String(S.wa).replace(/\D/g,"")):"")+(S.igU?ext("ig","Instagram",S.igU):"")+(S.fbU?ext("fb","Facebook",S.fbU):"")+(S.ttU?ext("tk","TikTok",S.ttU):"")+(S.addr?ext("maps","Cómo llegar","https://www.google.com/maps/search/"+encodeURIComponent(S.addr)):""),0);
 var fr=inPanel&&own?MMFRD:MMFR,fi=Math.floor(Math.random()*fr.length),lg=LOGO||MATS.logo;
 var d=document.createElement("div");d.className="mnx-ov";d.setAttribute("role","dialog");d.setAttribute("aria-modal","true");
 d.innerHTML='<button class="mnx-bg" aria-label="Cerrar menú"></button><div class="mnx" role="navigation"><button class="mnx-x" aria-label="Cerrar menú">✕</button><div class="mnx-h">'+(lg?'<img src="'+esc(lg)+'" alt="'+esc(MATS.name)+'">':'<b>'+esc(MATS.name)+'</b>')+'<div class="mnx-tag">Academia '+esc(MATS.name)+'</div></div>'+h+'<div class="mnx-ft"><div class="mnx-q"><span class="mnx-qi">'+mmSv(MMI.quote)+'</span><div class="mnx-qb"><small>FRASE DEL DÍA</small><p class="mmfr">'+esc(fr[fi])+'</p></div><button class="mnx-qr" aria-label="Otra frase">'+mmSv(MMI.spin)+'</button></div><div class="mnx-lg">'+(lg?'<img src="'+esc(lg)+'" alt="" aria-hidden="true">':'<b>'+esc(MATS.name)+'</b>')+'</div></div></div>';
 document.body.appendChild(d);var ob=document.body.style.overflow;document.body.style.overflow="hidden";
 var cl=function(){clearInterval(_mmFt);document.body.style.overflow=ob;d.remove()};
 var nx=function(){var p=d.querySelector(".mmfr");p.classList.add("out");setTimeout(function(){fi=(fi+1+Math.floor(Math.random()*4))%fr.length;p.textContent=fr[fi];p.classList.remove("out")},380)};
 clearInterval(_mmFt);_mmFt=setInterval(nx,8000);
 d.querySelector(".mnx-bg").onclick=cl;d.querySelector(".mnx-x").onclick=cl;d.querySelector(".mnx-qr").onclick=nx;
 d.querySelectorAll("[data-k]").forEach(function(a){a.onclick=function(e){e.preventDefault();var f=A2[+a.getAttribute("data-k")];cl();f&&f()}});
 d.querySelectorAll("a[target]").forEach(function(a){a.addEventListener("click",cl)})};

/* Logos de redes: los mismos de Luciana (public/soc), en lugar de los dibujos viejos. */
var MMSOC={wa:"wa",ig:"ig",fb:"fb",tk:"tk",maps:"maps",yt:"yt",google:"google"};
function SOCI(k,s){return'<img src="/soc/'+k+'.webp" width="'+s+'" height="'+s+'" alt="" aria-hidden="true" decoding="async" style="display:inline-block;vertical-align:middle;object-fit:contain;flex:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))">'}
IGI=function(s){return SOCI("ig",s)};FBI=function(s){return SOCI("fb",s)};WAI=function(s){return SOCI("wa",s)};TKI=function(s){return SOCI("tk",s)};

/* Vista previa del campus para el dueño: ve exactamente lo que ve un estudiante con todos los cursos online.
   Es solo en memoria: no se guarda nada ni se crea ningún estudiante. «Volver al panel» recarga el panel. */
function mmPreview(){
 var cs=(D.courses||[]).filter(function(c){return c.act!==false&&c.tipo==="online"});
 if(!cs.length){toast("Primero creá un curso online");return}
 window.MM_PV=true;save=function(){};saveLocal=function(){};try{cloudPush=function(){}}catch(e){}
 logoutAll=function(){mmPreviewExit()};
 var me="vista-previa@campus";D.students=(D.students||[]).filter(function(s){return s.email!==me});
 cs.forEach(function(c){D.students.push({id:"pv_"+c.id,email:me,name:"Estudiante (vista previa)",cid:c.id,st:"pagado",pst:"",pass:"x",must:false,exp:Date.now()+365*DAY,total:c.price||0,paid:c.price||0,cuotas:1,paidN:1,at:Date.now()})});
 D.me=me;cxCur="";
 var bar=document.getElementById("mmpvbar");if(!bar){bar=document.createElement("div");bar.id="mmpvbar";bar.style.cssText="position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:999px;background:#14110d;border:1px solid var(--g);box-shadow:0 10px 30px rgba(0,0,0,.6);font-size:13px;color:#f3ead6;white-space:nowrap";bar.innerHTML='<span>👀 Vista de estudiante</span><button class="btn s g" style="margin:0" id="mmpvx">Volver al panel</button>';document.body.appendChild(bar);document.getElementById("mmpvx").onclick=mmPreviewExit}
 if(location.hash!=="#/campus")history.replaceState(null,"","#/campus");campus();window.scrollTo(0,0)}
function mmPreviewExit(){location.hash="#/panel";location.reload()}
var pResumen_pv=pResumen;pResumen=function(){return'<div class="card" style="margin:0 0 12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-color:var(--g)"><div style="flex:1;min-width:190px"><b style="display:block">Campus de estudiantes</b><span class="m" style="font-size:13px">Mirá tus cursos y el campus exactamente como los ven tus estudiantes. No se guarda nada.</span></div><button class="btn s g" style="margin:0" onclick="mmPreview()">👀 Entrar al campus de estudiantes</button></div>'+pResumen_pv()};

/* «Armá tu academia en minutos» arriba del panel del dueño (en prueba: solo tiendas BETA). */
if(typeof panel==="function"){var _mmPanel=panel;panel=function(){var r=_mmPanel.apply(this,arguments);try{if(MATS.beta&&CL&&CL.owner&&(typeof tab==="undefined"||tab==="resumen")&&!document.getElementById("mmQuick")){var w=document.querySelector(".tabs");if(w)w.insertAdjacentHTML("afterend",'<div id="mmQuick" class="card" style="margin:12px 0 14px;border-color:var(--g);display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:26px">⚡</div><div style="flex:1;min-width:200px"><b style="display:block;font-size:16px">Armá tu academia en minutos</b><span class="m" style="font-size:13px">Portada, reglas, banner y cursos desde su programa, con ayuda de la IA.</span></div><a class="btn g" href="/'+MATS.slug+'/admin/academia-rapida">Empezar</a></div>')}}catch(e){}return r}}

/* Academia sola (sin tienda de turnos): el encabezado no muestra el botón de ir a la tienda. Solo en tiendas de prueba por ahora. */
(function(){if(typeof head!=="function")return;var _h=head;head=function(){var h=_h.apply(this,arguments);if(MATS.beta)h=h.replace(/Volver al (<\/span><span class="cap9">)tienda/,"Volver a la $1tienda");return MATS.beta&&MATS.shop===false?h.replace(/<button class="btn s o" onclick="location\.href=(MATS\.home|\'\/\')">[\s\S]*?<\/button>/,""):h}})();

/* Web académica con movimiento (solo tiendas de prueba por ahora): el banner entra con un zoom suave, el título y los botones
   aparecen escalonados, y al bajar las tarjetas, títulos y números van apareciendo (scroll reveal). Sin movimiento si el
   celular tiene «reducir movimiento». Además: el filtro «Todas» solo se muestra si hay más de un tipo de curso para elegir. */
(function(){if(!window.MATS||!MATS.beta)return;
 if(typeof ICO==="object"){ICO["💬"]=ICO["💬"]||'<path d="M4 5h16v11H9l-5 4z"/>';ICO["🤝"]=ICO["🤝"]||'<path d="M3 12l4-4 5 3 5-3 4 4-6 6a2 2 0 0 1-3 0z"/>';ICO["📱"]=ICO["📱"]||'<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>';ICO["📄"]=ICO["📄"]||'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'}
 var st=document.createElement("style");st.textContent=
  "@keyframes mmUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes mmZoom{from{transform:scale(1.08)}to{transform:scale(1)}}"+
  ".mm-rv{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.7,.2,1)}.mm-rv.mm-in{opacity:1;transform:none}"+
  ".ban9 .in>*{animation:mmUp .8s cubic-bezier(.2,.7,.2,1) both}.ban9 .in>*:nth-child(2){animation-delay:.12s}.ban9 .in>*:nth-child(3){animation-delay:.24s}.ban9 .in>*:nth-child(4){animation-delay:.36s}"+
  ".ban9.own .banimg{animation:mmZoom 1.8s ease-out both}@media(min-width:900px){.ban9.own{animation:mmFade 1s ease both}}@keyframes mmFade{from{opacity:.2}to{opacity:1}}"+
  ".card,.cc,.tl{transition:transform .25s ease,box-shadow .25s ease}@media(hover:hover){.cc:hover,.tl:hover,section .card:hover{transform:translateY(-4px);box-shadow:0 14px 34px rgba(0,0,0,.45)}}"+
  "@media(prefers-reduced-motion:reduce){.mm-rv{opacity:1;transform:none;transition:none}.ban9 .in>*,.ban9.own .banimg,.ban9.own{animation:none}}";
 document.head.appendChild(st);
 var io="IntersectionObserver" in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("mm-in");io.unobserve(e.target)}})},{rootMargin:"0px 0px -8% 0px",threshold:.08}):null;
 var SEL=".w>h2,.w>.c>h2,.w>.c>.kick,.tiles>.tl,.promo9,.car,.car2,.trust9,.nums>div,.grid>.card,.grid>div,section h2,section .kick,section .card,.ac2>details,footer .w>*";
 function scan(){if(!io)return;var vh=window.innerHeight;document.querySelectorAll(SEL).forEach(function(el){if(el.dataset.mmrv||el.closest(".ban9,nav,.mnx,.drw,.modal,#panel"))return;el.dataset.mmrv="1";
   var r=el.getBoundingClientRect();if(r.top<vh*.92)return; /* lo que ya se ve al abrir no se esconde */
   var sib=el.parentElement?Array.prototype.indexOf.call(el.parentElement.children,el):0;el.style.transitionDelay=Math.min(sib%4,3)*90+"ms";el.classList.add("mm-rv");io.observe(el)});
  if(MATS.shop===false)document.querySelectorAll('[onclick*="MATS.home"]:not([data-mmh]),a[href="'+MATS.home+'"]:not([data-mmh])').forEach(function(x){if(x.closest("#panel,.mnx"))return;x.setAttribute("data-mmh","1");x.style.display="none"});
  if(!D.courses.some(function(c){return c.act}))document.querySelectorAll("#cursos .card.m:not([data-mme])").forEach(function(x){x.setAttribute("data-mme","1");x.textContent="Muy pronto vas a ver los cursos acá."});
  document.querySelectorAll(".pills9:not([data-mmp])").forEach(function(p){p.setAttribute("data-mmp","1");if(p.querySelectorAll("button").length<3)p.style.display="none"})}
 var t=0;try{new MutationObserver(function(){clearTimeout(t);t=setTimeout(scan,60)}).observe(document.body,{childList:true,subtree:true})}catch(e){}
 setTimeout(scan,300)})();
