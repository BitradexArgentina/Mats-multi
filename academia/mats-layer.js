/* ===== Capa Multi Mats: cada tienda con su academia propia ===== */
/* MATS lo arma el servidor con los datos de la tienda (src/lib/academia.ts). */
function theme(){var r=document.documentElement.style;r.setProperty("--b",MATS.c);r.setProperty("--g",MATS.c2);r.setProperty("--mb",MATS.c);r.setProperty("--mg",MATS.c2);r.setProperty("--mbr",MATS.rgb);r.setProperty("--mgr",MATS.rgb2)}
theme();document.title=MATS.title;
/* funciones que Mats habilita a cada tienda (panel maestro) */
function P(k){return MATS.allow[k]!==false&&(!D.perm||D.perm[k]!==false)}
function pPerm(){var L=[["cuotas","Pago en cuotas","Aparece la opción de 2 o 3 cuotas en el checkout. Apagado: solo seña o pago total."],["examen","Examen y certificado","Examen final con nota mínima y certificado verificable."],["live","Clases en vivo (Zoom)","Calendario de clases en vivo y reservas de lugar."],["comu","Comunidad de alumnas","Botón del grupo de WhatsApp en el campus."],["ref","Código para recomendar","Cada alumna recibe un código para compartir."],["kit","Kit de materiales","Kit en la academia y oferta después de comprar."],["mentoria","Mentoría individual","Muestra los cursos de tipo mentoría."]];
 var ok=L.filter(function(x){return MATS.allow[x[0]]!==false}),no=L.filter(function(x){return MATS.allow[x[0]]===false});
 return'<div class="card"><h3>Qué funciones usa la academia</h3><p class="m" style="font-size:13px">Un interruptor por función. Al apagarla desaparece del sitio y del campus. No se borra ningún dato.</p>'+ok.map(function(x){return'<div class="swr"><div><b>'+x[1]+'</b><small>'+x[2]+'</small></div><label class="sw"><input type="checkbox" data-perm="'+x[0]+'"'+(P(x[0])?" checked":"")+'><i></i></label></div>'}).join("")+
 (no.length?'<div class="ban" style="margin-top:12px">No incluidas en tu plan: <b>'+no.map(function(x){return x[1]}).join(", ")+'</b>. Para sumarlas, escribinos.</div>':"")+'</div>'}
/* contenido inicial genérico con la marca de la tienda */
function realSeed(){var b=seed(),N=MATS.name,S=b.site;
 S.kick="ACADEMIA "+N.toUpperCase();S.t1="Aprendé con";S.acc=N;S.q="Formación profesional online, a tu ritmo y con certificado";
 S.about="En "+N+" formamos profesionales con un método claro y paso a paso: clases grabadas, material descargable, acompañamiento y certificado al finalizar.";
 S.tiles=matsTiles();S.trust="Formación profesional con acompañamiento real";S.tv="FORMACIÓN ONLINE • CLASES GRABADAS • CERTIFICADO • "+N.toUpperCase();S.nums="100%|Online\n24 h|Acceso al campus\n1:1|Acompañamiento";S.hvid="";S.comu="";
 S.svcs=MATS.svcs||"";
 S.areas="🎬|Clases grabadas|Aprendé a tu ritmo, cuando quieras y desde el celular\n📚|Material descargable|Guías y recursos para practicar\n🏅|Certificado|Certificado digital verificable al finalizar\n💬|Acompañamiento|Consultas directas por WhatsApp";
 S.steps="Elegí tu curso|Mirá todo el detalle antes de inscribirte\nReservá y pagá|Mercado Pago o transferencia\nVerificamos tu pago|Te enviamos tu usuario y clave por WhatsApp\nEntrá al campus|Clases, material y certificado en tu celular";
 S.bens="Clases grabadas que ves cuando quieras\nMaterial para descargar\nAcompañamiento directo\nCertificado digital al finalizar\nAcceso desde celular, tablet o computadora";
 S.faqs="¿Necesito experiencia previa?|No, empezamos desde cero.\n¿Cómo pago?|Con Mercado Pago o transferencia bancaria. Después subís el comprobante.\n¿Cuándo entro al campus?|Apenas verificamos tu pago te enviamos tu usuario y una clave temporal.\n¿Puedo cambiar mi mail y contraseña?|Sí, desde Mi cuenta en el campus, cuando quieras.";
 b.courses=[{id:"c1",tipo:"online",act:true,img:"k:aca",t:"Curso online de ejemplo",sub:"Editá este curso desde tu panel: foto, precio, temario y clases",price:50000,oldp:0,vid:"",sample:"",
  desc:"Este es un curso de ejemplo. Desde el panel de la academia cambiás el título, la foto, el precio, el temario y cargás tus clases.",learn:"Fundamentos paso a paso\nPráctica guiada\nCómo trabajar con clientes\nCertificado al finalizar",
  mods:"Módulo 1|Introducción y materiales\nMódulo 2|Práctica guiada\nMódulo 3|Tu negocio",who:"Personas que empiezan de cero\nProfesionales que quieren sumar un servicio",dates:"Acceso inmediato · Clases grabadas",cupos:0,cuotas:3,faqs:"",exam:""}];
 b.lessons=[{id:"l1",cid:"c1",mod:"Módulo 1",t:"Clase 1: Bienvenida",d:"Cómo usar el campus y qué vas a aprender.",type:"img",v:"k:aca"},{id:"l2",cid:"c1",mod:"Módulo 2",t:"Clase 2: Práctica guiada",d:"",type:"img",v:"k:aca"},{id:"l3",cid:"c1",mod:"Módulo 3",t:"Clase 3: Tu negocio",d:"",type:"img",v:"k:aca"}];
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
function matsPayNote(){return'<div class="ban">Los datos de cobro (alias, CBU, titular y link de Mercado Pago) se toman de tu tienda, así no los cargás dos veces. <a href="'+MATS.admin+'/cobros" style="color:var(--g)"><b>Cambiarlos en Cobros</b></a></div>'}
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
/* alta de la alumna con la base de Mats (misma cuenta si ya tiene una) */
function matsGrant(rid){return CL.sb.rpc("academia_grant",{p_student:rid}).then(function(r){if(r.error)return{data:null,error:r.error};var d=r.data||{};if(d.ok&&d.existing)d.password="(la que ya usás)";return{data:d,error:null}})}
async function matsSelf(e){var u=CL.ses&&CL.ses.user;if(u&&String(u.email||"").toLowerCase()===e)return{data:{ok:true},error:null};var r=await CL.sb.auth.updateUser({email:e});return r.error?{data:{ok:false,error:"No se pudo guardar el correo"},error:null}:{data:{ok:true},error:null}}
/* fotos que sube el dueño: al almacenamiento de la tienda (livianas), no dentro del texto */
function shrink(f,cb){shrink_o(f,function(d){if(!(CL&&CL.sb&&CL.owner&&/^data:image/.test(d))){cb(d);return}
 fetch(d).then(function(r){return r.blob()}).then(function(bl){var path=BIZ+"/academia/"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+".jpg";
  return CL.sb.storage.from("media").upload(path,bl,{contentType:"image/jpeg",cacheControl:"31536000"}).then(function(up){cb(up.error?d:CL.sb.storage.from("media").getPublicUrl(path).data.publicUrl)})}).catch(function(){cb(d)})})}
