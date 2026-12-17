/* Native scroll-linked prototype; content remains visible without JS. */
(()=>{'use strict';
const header=document.querySelector('.ssnc-header');if(!header)return;
const scenes=[...document.querySelectorAll('[data-im-scene]')], reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=n=>Math.min(1,Math.max(0,n));let pending=false;
function paint(){pending=false;const vh=innerHeight,y=scrollY,total=Math.max(1,document.documentElement.scrollHeight-vh);header.style.setProperty('--ssnc-progress',clamp(y/total));let active=null;
for(const s of scenes){const r=s.getBoundingClientRect();if(r.top<=vh*.45&&r.bottom>vh*.45)active=s;if(!reduced.matches&&r.bottom>0&&r.top<vh){const p=clamp(-r.top/Math.max(1,r.height-vh));s.style.setProperty('--im-zoom',1.04+p*.15);s.style.setProperty('--im-shift',(-p*12)+'px')}else if(reduced.matches){s.style.removeProperty('--im-zoom');s.style.removeProperty('--im-shift')}}
const e=document.querySelector('.im-elements')?.getBoundingClientRect();header.dataset.dark=String(!!active||!!(e&&e.top<vh*.45&&e.bottom>vh*.45));header.dataset.deep=String(active?.dataset.tone==='deep')}
function schedule(){if(!pending){pending=true;requestAnimationFrame(paint)}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});reduced.addEventListener?.('change',schedule);
if('IntersectionObserver'in window&&!reduced.matches){const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('im-enter');o.unobserve(e.target)}}),{threshold:.15});document.querySelectorAll('.im-element,.im-service-preview,.im-legacy-preview,.im-consult-preview').forEach(e=>o.observe(e))}
paint();
})();