"""Porta la academia de Luciana (academia/luciana.html, sin fotos) a Mats multi → academia/app.html.

Uso:  python3 academia/port.py
Cada reemplazo se verifica: si Luciana cambia y algo no coincide, el script avisa.
La marca de cada tienda (nombre, logo, colores, cobro) se inyecta en el servidor (src/lib/academia.ts).
"""
import pathlib, re, sys

here = pathlib.Path(__file__).parent
s = (here / "luciana.html").read_text()


def rep(old, new, n=None):
    global s
    c = s.count(old)
    if c == 0 or (n is not None and c != n):
        sys.exit(f"No coincide ({c}x): {old[:90]!r}")
    s = s.replace(old, new)


# --- cliente Supabase propio (misma sesión que el panel de Mats) ---
rep('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>',
    '<script src="/academia/sb.js"></script>', 1)
rep('var SB_URL="https://ydwbqbrdejtghydpczas.supabase.co",SB_KEY="sb_publishable_vdfLyPVC6mMqrBBrN9Wh-g_JwIn7j6z";',
    'var SB_URL=MATS.sb.url,SB_KEY=MATS.sb.key,BIZ=MATS.id;', 1)
rep('CL.sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:"sb-ydwbqbrdejtghydpczas-auth-token"}})',
    'CL.sb=window.supabase.createClient(SB_URL,SB_KEY)', 1)

rep('<script src="/academia/sb.js"></script>', '<script>var MATS=__MATS__;</script><script>__SPLASH__</script><script src="/academia/sb.js"></script>', 1)
rep('https://estetica-academia-preview.onrender.com/img/og-studio.jpg', '__OGIMG__', 1)
rep('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">', '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="icon" href="__ICON__"><meta name="theme-color" content="#0a0a0a">', 1)

# --- fotos y logo de la tienda ---
s = re.sub(r'var IMGS=\{[^}]*\};var LOGO="[^"]*";', 'var IMGS=MATS.imgs;var LOGO=MATS.logo;', s, count=1)
rep('var KEY="lmacademy_v1"', 'var KEY="mats_aca_"+MATS.slug', 1)

# --- todo filtrado por tienda ---
rep('CL.sb.from("academia_cfg").upsert({key:"state",', 'CL.sb.from("academia_cfg").upsert({business_id:BIZ,key:"state",', 1)
rep('return{id:c.id,sort:i,', 'return{business_id:BIZ,id:c.id,sort:i,', 1)
rep('CL.sb.from("academia_students").update({name:s.name,email:s.email,wa:s.wa,course_id:s.cid,status:s.st,',
    'CL.sb.from("academia_students").update({name:s.name,email:s.email,wa:s.wa,course_id:s.cid,status:s.st,', 1)
rep('CL.sb.from("academia_students").insert({name:s.name,', 'CL.sb.from("academia_students").insert({business_id:BIZ,name:s.name,', 1)
rep('CL.sb.rpc("academia_reserve",{p_course:', 'CL.sb.rpc("academia_reserve",{p_business:BIZ,p_course:', 1)
rep('CL.sb.rpc("academia_sync",{p_id:', 'CL.sb.rpc("academia_sync",{p_business:BIZ,p_id:', 1)
rep('return{user_id:CL.ses.user.id,lesson_id:k,', 'return{business_id:BIZ,user_id:CL.ses.user.id,lesson_id:k,', 1)
rep('CL.sb.from("academia_certs").upsert({code:lastC.code,', 'CL.sb.from("academia_certs").upsert({business_id:BIZ,code:lastC.code,', 1)
rep('CL.sb.from("academia_cfg").select("key,val")', 'CL.sb.from("academia_cfg").select("key,val").eq("business_id",BIZ)', 1)
rep('CL.sb.rpc("is_owner")', 'CL.sb.rpc("is_owner",{p_business:BIZ})', 2)
rep('CL.sb.from("academia_students").select("*").eq("user_id",CL.ses.user.id)',
    'CL.sb.from("academia_students").select("*").eq("business_id",BIZ).eq("user_id",CL.ses.user.id)', 1)
rep('CL.sb.from("academia_progress").select("lesson_id,done").eq("user_id",CL.ses.user.id)',
    'CL.sb.from("academia_progress").select("lesson_id,done").eq("business_id",BIZ).eq("user_id",CL.ses.user.id)', 1)
rep('CL.sb.from("academia_students").select("*").order("created_at"',
    'CL.sb.from("academia_students").select("*").eq("business_id",BIZ).order("created_at"', 1)
# el estado de la inscripción lo decide la base, no el navegador
rep('function mapRow(r){var s=Object.assign({},(r.data&&r.data.s)||{});s.rid=r.id;',
    'function mapRow(r){var s=Object.assign({},(r.data&&r.data.s)||{});s.rid=r.id;if(r.status)s.st=r.status;', 1)
# alta de la alumna: función de la base (sin servidor aparte)
rep('CL.sb.functions.invoke("academia-grant",{body:{student_id:s.rid}})', 'matsGrant(s.rid)', 2)
rep('CL.sb.functions.invoke("academia-self",{body:{email:e}})', 'matsSelf(e)', 1)

# --- volver a la tienda / panel de la tienda ---
rep('location.href="/#admin"', 'location.href=MATS.admin', 2)
rep('href="/#admin"', 'href="\'+MATS.admin+\'"', 1)
rep('location.href=\\\'/\\\'', 'location.href=MATS.home', 2)
rep('href="/" style="color:var(--g)"', 'href="\'+MATS.home+\'" style="color:var(--g)"', 1)
rep('if(x[2]==="/")location.href="/";', 'if(x[2].charAt(0)==="/")location.href=x[2];', 1)
rep('[["🛍️","Volver al estudio","/"],["🎓","Academia online","#/academia"],["📅","Turnos","/"],["🎁","Gift cards","/"],',
    '[["🛍️","Volver al estudio",MATS.home],["🎓","Academia online","#/academia"],["📅","Turnos",MATS.home]].concat(MATS.gift?[["🎁","Gift cards",MATS.home+"/regalo"]]:[]).concat([', 1)
rep('["🔒","Acceso privado","#/ingresar"]];', '["🔒","Acceso privado","#/ingresar"]]);', 1)
rep("/@campus\\.lmacademy\\.app$/", "/@campus\\.mats\\.invalid$/", 1)

# --- Mercado Pago: link de cobro de la tienda ---
rep("onclick=\"toast(\\'En el sitio real se abre Mercado Pago\\')\"", 'onclick="matsMP()"', None)

# --- datos de cobro: se toman de la tienda (Cobros), no se cargan dos veces ---
rep('fld("pay","alias","Alias")+fld("pay","cbu","CBU / CVU")+fld("pay","titular","Titular")+fld("pay","banco","Banco")+\'<label class="l"><input type="checkbox" data-o="pay" data-f="mp" \'+(P.mp?"checked":"")+\'> Ofrecer Mercado Pago</label>',
    "matsPayNote()+'", 2)

rep('id="so7">Salir', 'id="so7">Cerrar sesión', 3)
# pestañas nuevas del panel (ronda 15): reseñas y exámenes (las funciones están en mats-layer.js)
rep('promo:pPromo,site:pSite,works:pWorks,ajustes:pAjustes};', 'promo:pPromo,site:pSite,works:pWorks,ajustes:pAjustes,resenas:pResenas,examenes:pExamenes};', 1)
# el examen y el vencimiento siguen la configuración de cada curso
rep('s.exp=Date.now()+D.pay.meses*30*DAY;', 's.exp=acaExpNew(s);', 2)
rep('async function cloudSession(){', 'async function cloudSession_o(){', 1)
rep('async function cloudPush(){', 'async function cloudPush_o(){', 1)
rep('function pubState(){', 'function pubState_o(){', 1)
rep('function logoutAll(){try', 'function logoutAll_o(){try', 1)
rep('function shrink(f,cb){', 'function shrink_o(f,cb){', 1)
rep('function pAlumnos(){var all=D.students.filter(function(s){return s.st==="pagado"});', 'function pAlumnos_o(){var all=D.students.filter(function(s){return s.st==="pagado"});', 1)
rep('nc.onclick=function(){var id="c"+Date.now();', 'nc.onclick=function(){if(!matsCanAdd())return;var id="c"+Date.now();', 2)
rep('<input id="p0" type="email" autocomplete="email" placeholder="nombre@gmail.com">',
    '<input id="p0" type="email" autocomplete="email" placeholder="nombre@gmail.com" value="\'+esc(CL.ses&&CL.ses.user&&CL.ses.user.email||"")+\'">', 1)

# --- textos de estética de Luciana → genéricos para cualquier rubro ---
for a, b in [("Volver al estudio", "Volver a la tienda"), ('<span class="cap9">estudio</span>', '<span class="cap9">tienda</span>'),
             ("Panel del estudio (tienda)", "Panel de la tienda"), ("Luciana Moyano Studio · Pestañas • Cejas • Academia", "Luciana Moyano Studio · Academia"),
             ("Acceso retirado por el estudio", "Acceso retirado por la academia"), ("panel del Studio", "panel de la tienda"),
             ('Luciana Moyano <span class="acc">Studio</span>', "Luciana Moyano")]:
    rep(a, b)

# --- portada de la academia: sin datos fijos de Luciana ---
rep('''[["todas","Todas"],["online","Online"],["presencial","Presencial"],["mentoria","Mentoría"],["pack","Packs"]].map(''',
    '''[["todas","Todas"],["online","Online"],["presencial","Presencial"],["mentoria","Mentoría"],["pack","Packs"]].filter(function(x){return x[0]==="todas"||act.some(function(c){return c.tipo===x[0]})}).map(''', 1)
rep("'+list.length+' formaciones disponibles</div>", "'+list.length+(list.length===1?' formación disponible':' formaciones disponibles')+'</div>", 1)
rep(''''<div class="w" style="padding-top:20px"><h2 style="font-family:Poppins,sans-serif;font-size:30px">Resultados <span class="acc">reales</span></h2>''',
    '''(ws.length?'<div class="w" style="padding-top:20px"><h2 style="font-family:Poppins,sans-serif;font-size:30px">Resultados <span class="acc">reales</span></h2>''', 1)
rep('''<figcaption>'+esc(x.cap)+'</figcaption></figure>'}).join("")+'</div></div>'+
 (ofe.length?''', '''<figcaption>'+esc(x.cap)+'</figcaption></figure>'}).join("")+'</div></div>':"")+
 (ofe.length?''', 1)
rep(''' fx("📍","Cómo llegar",esc(S.addr),''', ''' (S.addr?fx("📍","Cómo llegar",esc(S.addr),''', 1)
rep('''encodeURIComponent(S.addr)+'">Abrir en Maps</a>')+''', '''encodeURIComponent(S.addr)+'">Abrir en Maps</a>'):"")+''', 1)
rep('''<a class="btn s o" target="_blank" rel="noopener" href="'+esc(S.ig)+'">📷 Instagram</a><button class="btn s o" onclick="toast(\\'Acá se abre el formulario de reseñas\\')">⭐ Dejanos tu reseña</button>''',
    """'+(S.ig?'<a class="btn s o" target="_blank" rel="noopener" href="'+esc(S.ig)+'">📷 Instagram</a>':"")+'""", 1)

rep('S.trust=S.trust||"Más de 5 años de experiencia · cientos de estudiantes formadas";S.addr=S.addr||"Martín García Merou 7010 - Gregorio de Laferrere";S.ig=S.ig||"https://instagram.com/";',
    'S.trust=S.trust||"Formación profesional con acompañamiento real";S.addr=MATS.addr||"";S.ig=MATS.ig||"";', 1)
rep('S.tiles=S.tiles||"🎬|Clases grabadas|Aprendé a tu ritmo\\n🎥|En vivo por Zoom|Practicá con Luciana\\n🏅|Certificado|Con código verificable\\n💳|Cuotas|Hasta 3 pagos";',
    'S.tiles=S.tiles||matsTiles();', 1)
rep('D.promo=D.promo||{on:true,img:"k:aca",text:"15% OFF en la formación inicial · hasta el 31/12",btn:"Reservar",to:"cursos"};', 'D.promo=D.promo||{};', 1)

# --- colores: los de la tienda ---
for a, b in [("#b13cf0", "var(--mb)"), ("#a63be6", "var(--mb)"), ("#e3a3ff", "var(--mg)"), ("177,60,240", "var(--mbr)"), ("227,163,255", "var(--mgr)"),
             ("#3b1d6a", "#2b2514"), ("#a855f7", "var(--mb)"), ("#7d3bd1", "var(--mb)"), ("#d58bff", "var(--mg)"), ("#f0c8ff", "var(--mg)"), ("#ffd1f0", "var(--mg)"), ("#2a1245", "#1d1a12"), ("#0b0512", "#0a0a0a"), ("11,5,18", "10,10,10"), ("#1a0d29", "#141210"), ("#cdb9ea", "#bdb3a0"), ("#f4ecff", "#f4efe6"),
             ("#c9a24b", "var(--mb)"), ("#e8cf8e", "var(--mg)"), ("201,162,75", "var(--mbr)"), ("232,207,142", "var(--mgr)")]:
    s = s.replace(a, b)

# --- capa Mats al final ---
mats = (here / "mats-layer.js").read_text()
rep("\n</script></body></html>", "\n" + mats + "\n</script></body></html>", 1)

(here / "app.html").write_text(s)
import json
ts = here.parent / "src" / "lib" / "academia-html.ts"
ts.write_text("// Generado por academia/port.py — no editar a mano.\n/* eslint-disable */\nexport const ACADEMIA_HTML: string = " + json.dumps(s, ensure_ascii=False) + ";\n")
print("ok", len(s))
