'use strict';

// Only the r37 shopfront drawing is used here. There is no game instance,
// save state, analytics code or play counter attached to the animation.
(() => {
  const film = document.getElementById('bakery-film');
  const trailer = film.querySelector('video');
  const openFilm = document.getElementById('watch-bakery');
  const closeFilm = film.querySelector('button');
  const stage = document.getElementById('bakery-art');
  const toggle = document.getElementById('bakery-motion');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = false, inView = !('IntersectionObserver' in window), held = false;
  let frame = 0, previous = null, elapsed = 0;

  // Let ordinary links work without dialog support and when opening another tab.
  if (typeof film.showModal === 'function') {
    openFilm.setAttribute('aria-haspopup','dialog');
    openFilm.setAttribute('aria-controls',film.id);
    openFilm.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      film.showModal();
      update();
      if (!trailer.hasAttribute('src')) {
        trailer.poster = 'assets/bakery-poster.png';
        trailer.src = openFilm.href;
      }
      trailer.play().catch(() => { /* Keep the native play controls available. */ });
    });
    closeFilm.addEventListener('click', () => film.close());
    film.addEventListener('click', e => {
      if (e.target === film) film.close();
    });
    film.addEventListener('close', () => {
      trailer.pause();
      update();
      openFilm.focus({preventScroll:true});
    });
    film.querySelectorAll('a').forEach(link => link.addEventListener('click', () => trailer.pause()));
  }
  const ctx = stage.getContext('2d');
  if (!ctx) return;
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),w,h);};
  function cloud(x,y){rect(x,y+4,34,7,'#dff8ed');rect(x+7,y,17,9,'#f7fff2');rect(x+25,y+7,20,4,'#dff8ed');}
  function tree(x,y){
   rect(x+10,y+18,5,23,'#69483d');rect(x+3,y+5,19,21,'#31513f');rect(x,y+10,26,10,'#31513f');rect(x+6,y,12,24,'#45674a');rect(x+5,y+10,9,10,'#65825b');
  }
  function person(x,y,c,t){
   rect(x,y+18,10,3,'#5a5750');rect(x+2,y+9,8,7,c);rect(x+4,y+3,6,6,'#e8ac7a');rect(x+3,y,8,4,'#473b42');rect(x+8,y+5,2,2,'#9d694e');rect(x+2,y+15,3,4+(t%2),'#414346');rect(x+7,y+15,3,5-(t%2),'#414346');
  }
  // The two walks converge on the door; the last steps show the customer's back.
  const entryUnit=x=>Math.max(0,Math.min(1,x));
  function standbyVisitor(ms, side, color){
   const t=(ms+(side===1?875:9460))%9800;
   const start=side===1?-16:330, speed=side===1?.045:.038;
   const walk=Math.abs(158-start)/speed;
   const turn=t-walk;
   if(turn>=1490)return null;
   const p=entryUnit(turn/1220);
   return {x:turn<0?start+side*t*speed:158+p*1.2,y:109-34*p,side,color,
    step:Math.floor(ms/145),inward:turn>=0,shade:entryUnit((p-.65)/.35),
    door:Math.min(entryUnit((turn+260)/260),entryUnit((1490-turn)/270))};
  }
  function visitorFig(v){
   const {x,y,color,side,step,inward,shade}=v;
   ctx.save();ctx.globalAlpha=1-shade;
   if(inward){
    rect(x+3,y+1,6,6,'#473b42');rect(x+2,y+3,8,3,'#473b42');
    rect(x+4,y+7,4,2,'#e8ac7a');
    rect(x+2,y+9,8,7,color);
    rect(x+2,y+16,3,3+(step%2),'#414346');rect(x+7,y+16,3,4-(step%2),'#414346');
   }else if(side===1)person(x,y,color,step);
   else{
    ctx.translate(Math.floor(x)*2+11,0);ctx.scale(-1,1);person(x,y,color,step);
   }
   ctx.restore();
  }
  function openShopDoor(amount){
   if(amount<=0)return;
   const aperture=Math.max(1,Math.ceil(19*amount));
   // Opening reveals a warm floor inside, with the hinged leaf remaining at left.
   rect(172-aperture,72,aperture+2,33,'#372d30');
   rect(172-aperture,94,aperture+2,10,'#b58454');
   rect(172-aperture,96,aperture+2,2,'#dbad70');
   rect(172-aperture,73,2,30,'#815447');
   rect(151,103,25,3,'#d3a276');
  }
  const standbyWrap=(x,min,span)=>min+((x-min)%span+span)%span;

  function draw(s,still) {
   const visitors=still?[]:[standbyVisitor(s,1,'#8f6268'),standbyVisitor(s,-1,'#62789d')].filter(Boolean);
   const door=Math.max(0,...visitors.map(v=>v.door));
   rect(0,0,320,135,'#79c9d6');rect(0,39,320,49,'#a9ddd0');rect(264,8,15,21,'#fff0ae');rect(260,12,23,13,'#fff0ae');
    cloud(standbyWrap(22+s*.012,-46,370),28);
    cloud(standbyWrap(197-s*.010,-46,370),22);
   rect(0,70,320,37,'#529360');rect(0,87,320,23,'#77ac69');
   [10,45,253,283,301].forEach((x,i)=>tree(x,55+(i%2)*5));
   rect(0,107,320,28,'#ad9273');rect(0,108,320,3,'#cfb88f');rect(0,128,320,3,'#7e7460');
   for(let i=0;i<19;i++)rect((i*41)%315,113+i%13,5,2,'#87795f');
   rect(76,58,174,50,'#574d42');rect(80,51,165,55,'#ffe1a1');rect(83,56,157,46,'#f5bd76');
   rect(75,46,178,7,'#8f4750');rect(80,42,168,5,'#bc6060');rect(72,50,185,5,'#5b4d46');
   rect(120,32,87,18,'#584036');rect(123,35,81,12,'#f8d597');
   ctx.font='bold 8px monospace';ctx.fillStyle='#544235';ctx.textAlign='center';ctx.fillText('B A K E R Y',163,44);
   rect(91,72,49,26,'#76584c');rect(94,75,43,20,'#41665b');rect(94,83,43,3,'#8e976a');
   for(let i=0;i<5;i++){rect(96+i*8,80,5,3,'#ffda90');rect(97+i*8,79,3,1,'#f8e3a3');rect(96+i*8,91,5,3,'#e6ac69');}
   rect(150,69,27,39,'#805746');rect(153,72,21,33,'#563f3c');rect(155,74,17,15,'#b9a272');rect(158,76,11,11,'#e8c380');rect(169,93,3,3,'#ffc478');
   openShopDoor(door);
   rect(183,72,49,26,'#76584c');rect(186,75,43,20,'#617e61');rect(204,75,3,20,'#e5a96d');rect(186,84,43,2,'#dab078');
   for(let i=0;i<17;i++)rect(80+i*10,58,10,9,i%2?'#fbe1a0':'#c65c56');
   rect(79,66,171,3,'#8a5a4b');rect(144,105,39,3,'#9c7860');
   rect(63,102,11,5,'#755b47');rect(65,97,7,6,'#667f55');rect(258,101,10,6,'#755b47');rect(259,96,7,6,'#7f8f5b');

   person(185,92,'#f0c276',0);
   if(still){person(43,108,'#8f6268',0);person(279,110,'#62789d',0);}
   for(const v of visitors)if(v.shade<1)visitorFig(v);
  }

  function tick(now) {
    if (!playing) return;
    if (previous === null || now - previous >= 1000 / 30 - 1) {
      if (previous !== null) elapsed += Math.min(now - previous, 100);
      previous = now;
      draw(elapsed,false);
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    const next = !!ctx && inView && !document.hidden && !film.open && !held && !reduce.matches;
    if (playing === next) return;
    playing = next;
    cancelAnimationFrame(frame);
    if (playing) {
      previous = null;
      frame = requestAnimationFrame(tick);
    }
  }
  function motionChanged() {
    toggle.hidden = reduce.matches;
    draw(elapsed,reduce.matches);
    update();
  }
  toggle.addEventListener('click', () => {
    held = !held;
    toggle.classList.toggle('paused',held);
    toggle.setAttribute('aria-label',held ? 'パン屋のアニメーションを再生' : 'パン屋のアニメーションを一時停止');
    update();
  });
  motionChanged();
  stage.hidden = false;
  stage.nextElementSibling.hidden = true;
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      update();
    });
    observer.observe(stage);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) trailer.pause();
    update();
  });
  reduce.addEventListener('change',motionChanged);
})();
