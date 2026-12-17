
/* SSNC native scroll engine — accessible progressive enhancement. */
(()=>{'use strict';
const header=document.querySelector('.ssnc-header');if(!header)return;
const scenes=[...document.querySelectorAll('[data-im-scene]')], therapies=[...document.querySelectorAll('[data-im-therapy]')],chapters=[...document.querySelectorAll('.chapter[id]')],tree=document.querySelector('[data-im-tree]'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=n=>Math.min(1,Math.max(0,n));let pending=false,lastYear='';
function paint(){pending=false;const vh=innerHeight,y=scrollY,total=Math.max(1,document.documentElement.scrollHeight-vh);header.style.setProperty('--ssnc-progress',clamp(y/total));header.dataset.compact=String(y>80);let active=null;
for(const s of scenes){const r=s.getBoundingClientRect();if(r.top<=vh*.45&&r.bottom>vh*.45)active=s;if(!reduced.matches&&r.bottom>0&&r.top<vh){const p=clamp(-r.top/Math.max(1,r.height-vh));s.style.setProperty('--im-zoom',1.04+p*.15);s.style.setProperty('--im-shift',(-p*12)+'px')}else if(reduced.matches){s.style.removeProperty('--im-zoom');s.style.removeProperty('--im-shift')}}
const e=document.querySelector('.im-elements')?.getBoundingClientRect();header.dataset.dark=String(!!active||!!(e&&e.top<vh*.45&&e.bottom>vh*.45)||!!document.querySelector('.im-page-opening')&&y<vh*.45||!!tree&&y<vh*.45);header.dataset.deep=String(active?.dataset.tone==='deep');
for(const t of therapies){const r=t.getBoundingClientRect();if(r.bottom>0&&r.top<vh)t.style.setProperty('--im-therapy-zoom',reduced.matches?'1':String(1+clamp((vh-r.top)/(r.height+vh))*.08))}
if(tree){tree.classList.toggle('im-tree-active',!reduced.matches);tree.style.setProperty('--im-tree-progress',String(reduced.matches?1:clamp(.55+y/Math.max(1,vh*.65))))}
let year='';for(const c of chapters){const r=c.getBoundingClientRect();if(r.top<vh*.5&&r.bottom>vh*.25){year=c.id;break}}if(year!==lastYear){document.querySelectorAll('.im-year-nav a').forEach(a=>{if(a.getAttribute('href')==='#'+year)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});lastYear=year}}
function schedule(){if(!pending){pending=true;requestAnimationFrame(paint)}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});reduced.addEventListener?.('change',schedule);
const menu=header.querySelector('details');if(menu){menu.addEventListener('click',e=>{if(e.target.closest('a'))menu.open=false});addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary')?.focus()}})}
if('IntersectionObserver'in window&&!reduced.matches){const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('im-enter');o.unobserve(e.target)}}),{threshold:.12});document.querySelectorAll('[data-im-reveal],.im-service-preview,.im-legacy-preview,.im-consult-preview,.chapter,.archive-group,.ssnc-founder').forEach(e=>o.observe(e))}
paint();
})();