/**
 * Bienvenida animada SOLO en las apps instaladas (pantalla completa), nunca en la web.
 * Misma idea que la de Luciana Moyano Studio (logo + carga al abrir la app), con otra animación:
 * una línea dorada se abre como un telón, revela el logo con un brillo y el nombre sube letra por letra.
 */
export const SPLASH_JS = `(function(){try{
var sa=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(!sa||sessionStorage.getItem('mats-spl'))return;sessionStorage.setItem('mats-spl','1');
var ic=document.querySelector('link[rel="apple-touch-icon"]'),lg=(window.MATS&&MATS.logo)||(ic&&ic.href)||'/brand/mats-logo.png';
var nm=((window.MATS&&MATS.name)||document.title.split(' · ')[0]||'').slice(0,40);
var st=document.createElement('style');st.textContent='#mspl{position:fixed;inset:0;z-index:2147483000;background:radial-gradient(120% 80% at 50% 40%,#17130c,#050505 70%);display:grid;place-items:center;transition:opacity .55s ease,transform .55s ease}#mspl.out{opacity:0;transform:scale(1.04);pointer-events:none}'+
'#mspl .ln{position:absolute;left:50%;top:50%;height:1px;width:0;background:linear-gradient(90deg,transparent,#f0d28c,transparent);transform:translate(-50%,-50%);animation:mslA .7s cubic-bezier(.2,.8,.2,1) forwards}'+
'#mspl .bx{position:relative;display:flex;flex-direction:column;align-items:center;gap:18px;clip-path:inset(50% 0 50% 0);animation:mslB .9s .55s cubic-bezier(.2,.8,.2,1) forwards}'+
'#mspl img{width:min(46vw,190px);height:auto;max-height:34vh;object-fit:contain;border-radius:22%;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6))}'+
'#mspl .sh{position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,236,190,.55) 50%,transparent 65%);background-size:250% 100%;background-position:120% 0;mix-blend-mode:screen;animation:mslS 1.1s 1.1s ease forwards}'+
'#mspl .nm{font:600 13px/1.2 var(--font-head,Poppins),sans-serif;letter-spacing:.32em;text-transform:uppercase;color:#e8d3a4;display:flex}'+
'#mspl .nm span{opacity:0;transform:translateY(8px);animation:mslL .5s forwards}'+
'#mspl .bar{position:absolute;bottom:calc(12vh + env(safe-area-inset-bottom,0px));left:50%;width:120px;height:2px;margin-left:-60px;background:rgba(255,255,255,.1);border-radius:2px;overflow:hidden}#mspl .bar i{display:block;height:100%;width:40%;background:#d4aa55;animation:mslR 1.1s ease-in-out infinite}'+
'@keyframes mslA{to{width:min(70vw,320px)}}@keyframes mslB{to{clip-path:inset(0 0 0 0)}}@keyframes mslS{to{background-position:-120% 0}}@keyframes mslL{to{opacity:1;transform:none}}@keyframes mslR{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}'+
'@media (prefers-reduced-motion:reduce){#mspl *{animation-duration:.01s!important;animation-delay:0s!important}}';
document.head.appendChild(st);
var d=document.createElement('div');d.id='mspl';d.setAttribute('aria-hidden','true');
d.innerHTML='<div class="ln"></div><div class="bx"><img alt="" src="'+lg.replace(/"/g,'')+'"><div class="sh"></div><div class="nm"></div></div><div class="bar"><i></i></div>';
var n=d.querySelector('.nm');nm.split('').forEach(function(c,i){var s=document.createElement('span');s.textContent=c===' '?'\\u00a0':c;s.style.animationDelay=(1.25+i*.035)+'s';n.appendChild(s)});
(document.body||document.documentElement).appendChild(d);
var t0=Date.now(),done=false,out=function(){if(done)return;done=true;d.classList.add('out');setTimeout(function(){d.remove();st.remove()},600)};
var go=function(){setTimeout(out,Math.max(0,2300-(Date.now()-t0)))};
if(document.readyState==='complete')go();else addEventListener('load',go);setTimeout(out,5000);
}catch(e){}})();`;
