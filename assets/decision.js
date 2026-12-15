'use strict';

(() => {
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const format = (value, decimals = 1) =>
    value.toLocaleString('ja-JP', { maximumFractionDigits: decimals });

  const header = $('#site-header');
  const menu = $('.menu');
  const nav = $('#site-nav');
  const headerButton = $('.header-cta');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    setMenu(open);
    if (open) $('a', nav).focus({ preventScroll: true });
  });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !menu.contains(e.target)) setMenu(false);
  });
  header.addEventListener('focusout', e => {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  const compact = matchMedia('(max-width:1030px)');
  compact.addEventListener('change', () => setMenu(false));

  // Add the 16% employer cost in whole yen before rounding the hourly rate.
  function hourlyCost(salaryInManYen) {
    const salaryYen = salaryInManYen * 10000;
    const annualHours = 160 * 12;
    const employerCost = salaryYen * 16 / 100;
    return Math.round((salaryYen + employerCost) / annualHours);
  }
  // Use integer inputs. Round required sales UP to the next yen and the
  // maximum permissible sales volume decrease DOWN to the nearest 0.1%.
  // The comparison and the calculator share a single whole-yen ceiling.
  const requiredSales = (cost, rate) => Math.ceil(cost * 1000000 / rate);
  function formatSalesYen(yen) {
    if (yen % 1000 === 0) return { amount: format(yen / 10000), unit: '万円' };
    const man = Math.floor(yen / 10000);
    const amount = (man ? format(man) + '万' : '') + format(yen % 10000);
    return { amount, unit: '円' };
  }
  const simulations = {
    cost(cost, rate) {
      const yen = requiredSales(cost, rate);
      const orders = Math.ceil(yen / 25000);
      const variable = formatSalesYen(yen - cost * 10000);
      return {
        ...formatSalesYen(yen),
        percent: rate,
        legends: ['限界利益 ' + format(cost) + '万円', '変動費 ' + variable.amount + variable.unit],
        assumptions: '追加の売上に対する限界利益率は一定で、ほかの固定費は変わらないと仮定します。売上額は1円未満を切り上げています。',
        talk: '平均単価が2万5,000円なら、月にあと' + format(orders) + '件です。今の月100件を維持でき、変動費が変わらなければ、1件あたり' + format(cost * 100) + '円の値上げでも月' + format(cost) + '万円を補えます。'
      };
    },
    price(raise, margin) {
      const tenths = Math.floor(1000 * raise / (raise + margin));
      return {
        amount: format(tenths / 10),
        percent: (1000 - tenths) / 10,
        legends: ['必要な販売数 ' + format((1000 - tenths) / 10) + '%', '減少幅 ' + format(tenths / 10) + '%'],
        assumptions: '値上げ前の販売数を100％とします。1個あたりの変動費と固定費の総額は変わらないと仮定し、販売数の減少率は小数第2位以下を切り捨てています。'
      };
    },
    auto(salary, entries, share) {
      const rows = Math.floor(entries * share / 100);
      const minutes = rows * 2;
      const hourly = hourlyCost(salary);
      const monthly = hourly * minutes / 60;
      return {
        amount: format(Math.floor(minutes / 60)),
        unit: minutes % 60 ? '時間' + (minutes % 60) + '分' : '時間',
        hourly: format(hourly),
        monthly: format(Math.round(monthly)),
        yearly: format(Math.round(monthly * 12)),
        percent: rows * 100 / entries,
        legends: ['自動化 ' + format(rows) + '行', '手入力 ' + format(entries-rows) + '行'],
        assumptions: '自動化する仕訳行数は、1行未満の端数を切り捨てます。初期設定や最終確認にかかる時間は含みません。時間単価は1円未満を四捨五入し、短縮時間は分単位で計算します。年間額は同じ効果が12か月続くと仮定し、四捨五入前の月額を12倍します。月額と年間額はそれぞれ1円未満を四捨五入して表示します。'
      };
    }
  };
  const memo = $('.memo');
  const message = $('.sample',memo);
  const feedback = $('.feedback',memo);
  const sampleText = {
    cost: (cost, rate) => '固定費が月' + format(cost) + '万円増える場合を、限界利益率' + rate + '％と仮定して試算しました。今の利益を保つには、売上をあといくら増やせばよいでしょうか。値上げでどこまで補えるかも相談したいです。',
    price: (raise, margin) => raise + '％の値上げを検討しています。現在の限界利益率を' + margin + '％と仮定すると、販売数が減ったときに利益はどう変わるでしょうか。値上げの進め方も相談したいです。',
    // Do not include the employee's salary or wage-derived values in the message.
    auto: (_salary, entries, share) => '毎月の仕訳' + format(entries) + '行のうち、' + share + '％を新たに自動化した場合の短縮時間と人件費削減相当額を試算しました。当社ではどの作業を自動化できるか、導入費用に見合う効果があるかを相談したいです。'
  };
  $('.copy-sample').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.textContent);
      feedback.textContent = 'コピーしました';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(message);
      feedback.textContent = '選択した文をコピーしてください';
    }
  });
  // Build the optional example locally. Never place its text in a URL or event.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#contact"]');
    if (!link) return;
    const panel = link.closest('.case');
    memo.hidden = !panel;
    if (panel) {
      message.textContent = sampleText[panel.dataset.mode](
        ...$$('input[type=number]',panel).map(field => field.valueAsNumber)
      );
      feedback.textContent = '';
    }
  });
  const panels = $$('.case');
  for (const panel of panels) {
    const controls = $$('.control', panel);
    const num = control => $('input[type=number]',control);
    const range = control => $('input[type=range]',control);
    const result = $('.output', panel);
    const hourlyDisplay = $('#hourly-cost strong', panel);
    const comparison = $('.rate-comparison', panel);
    const rates = $$('[data-rate]', panel);
    for (const button of rates) {
      button.addEventListener('click', () => {
        $('#n-rate', panel).value = button.dataset.rate;
        update();
      });
    }
    const warning = document.createElement('p');
    warning.className = 'warning';
    warning.setAttribute('role','status');
    warning.hidden = true;
    result.before(warning);
    function update() {
      memo.hidden = true;
      let invalid;
      for (const c of controls) {
        const field = num(c);
        if (field.value === '' || !field.validity.valid) {
          field.setAttribute('aria-invalid','true');
          if (!invalid) invalid = c;
          continue;
        }
        field.removeAttribute('aria-invalid');
        const r = range(c);
        r.value = field.value;
        r.style.setProperty('--frac', (100*(r.valueAsNumber-Number(r.min))/(r.max-r.min))+'%');
        r.setAttribute('aria-valuetext', format(r.valueAsNumber) + $('.input span',c).textContent);
      }
      if (invalid) {
        const field = num(invalid);
        if (hourlyDisplay) {
          const salary = $('#n-salary', panel);
          hourlyDisplay.textContent = field === salary ? '—' : format(hourlyCost(salary.valueAsNumber));
          invalid.after(warning);
        }
        warning.textContent = $('label',invalid).textContent + 'は、' + field.min + '～' + format(Number(field.max)) + $('.input span',invalid).textContent + 'の整数で入力してください。';
        result.hidden = true;
        if (comparison) comparison.hidden = true;
        warning.hidden = false;
        return;
      }
      warning.hidden = true;
      result.hidden = false;
      const data = simulations[panel.dataset.mode](...controls.map(c=>num(c).valueAsNumber));
      $('.amount', panel).textContent = data.amount;
      if (data.unit) $('.unit', panel).textContent = data.unit;
      if (hourlyDisplay) {
        hourlyDisplay.textContent = data.hourly;
        $('.monthly-saving strong', panel).textContent = data.monthly;
        $('.yearly-saving strong', panel).textContent = data.yearly;
        $('.cost-formula', panel).textContent = '時間単価' + data.hourly + '円 × ' + data.amount + data.unit;
      }
      $('.chart i', panel).style.setProperty('--size', data.percent + '%');
      $$('.legend span',panel).forEach((item,i) => { item.textContent = data.legends[i]; });
      $('.assumptions',panel).textContent = data.assumptions;
      if (data.talk) $('.talk',panel).textContent = data.talk;
      if (comparison) {
        const cost = $('#n-cost', panel).valueAsNumber;
        const rate = $('#n-rate', panel).valueAsNumber;
        comparison.hidden = false;
        $('[data-cost-value]', comparison).textContent = format(cost);
        for (const button of rates) {
          const preset = Number(button.dataset.rate);
          button.setAttribute('aria-pressed', String(preset === rate));
          const sales = formatSalesYen(requiredSales(cost, preset));
          $('.rate-sales b', button).textContent = sales.amount;
          $('.rate-unit', button).textContent = sales.unit;
        }
        $('.rate-summary', comparison).textContent =
          '限界利益率' + rate + '％なら、月' + data.amount + data.unit + 'の売上増が必要です。';
      }
    }
    for (const c of controls) {
      range(c).addEventListener('input', () => {
        num(c).value = range(c).value;
        update();
      });
      num(c).addEventListener('input', update);
    }
    $('.reset', panel).addEventListener('click', () => {
      for (const c of controls) num(c).value = num(c).defaultValue;
      update();
    });
    update();
  }

  // Keep old section URLs usable as well as links to individual simulations.
  const selectors = $$('[data-case]');
  function select(key) {
    memo.hidden = true;
    panels.forEach(p => { p.hidden = p.dataset.mode !== key; });
    selectors.forEach(a => {
      if (a.dataset.case === key) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    });
  }
  function showFromHash() {
    const active = panels.find(p => '#' + p.id === location.hash);
    if (active) {
      select(active.dataset.mode);
      $('#sale-kit-value').scrollIntoView({ block:'start' });
    }
  }
  selectors.forEach(a => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.replaceState(null,'',a.hash);
    showFromHash();
  }));
  select('cost');
  showFromHash();
  window.addEventListener('hashchange',showFromHash);

  const gallery = $('.gallery');
  const examples = $$('.example', gallery);
  const viewer = $('#preview');
  let index = 0;
  function rotate(step) {
    index = (index + examples.length + step) % examples.length;
    examples.forEach((el,i) => { el.hidden = i !== index; });
    $('.position b', gallery).textContent = String(index+1).padStart(2,'0');
  }
  $('.prev',gallery).addEventListener('click',() => rotate(-1));
  $('.next',gallery).addEventListener('click',() => rotate(1));
  const zoom = () => {
    const image = $('img', examples[index]);
    $('img',viewer).src = image.src;
    $('img',viewer).alt = image.alt;
  };
  $$('.enlarge',gallery).forEach(button => button.addEventListener('click', () => {
    zoom();
    if (typeof viewer.showModal === 'function') viewer.showModal();
    else window.open($('img',examples[index]).src,'_blank','noopener');
  }));
  viewer.addEventListener('click', e => {
    if (e.target === viewer || e.target.closest('button')) viewer.close();
  });
  for (const target of [gallery,viewer]) {
    target.addEventListener('keydown',e => {
      if (!['ArrowRight','ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      rotate(e.key === 'ArrowRight' ? 1 : -1);
      if (viewer.open) zoom();
      else if (e.target.closest('.example')) $('.enlarge',examples[index]).focus({preventScroll:true});
    });
  }
  viewer.addEventListener('close', () => $('.enlarge',examples[index]).focus({preventScroll:true}));

  // Count user activations, not model initialization or automatic playback.
  document.addEventListener('click',e => {
    const cta = e.target.closest('a[data-cta], button[data-cta]');
    if (!cta || typeof window.gtag !== 'function') return;
    const isLink = cta instanceof HTMLAnchorElement;
    if (!isLink && !e.isTrusted) return;
    const params = {
      cta_id: cta === headerButton && compact.matches ? 'mobile-contact' : cta.dataset.cta,
      page_role:'decision_lp'
    };
    if (isLink) params.link_url = cta.href;
    window.gtag('event','cta_click',params);
  },{passive:true});

  // Scroll is never intercepted. Batch geometry reads before visual updates.
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hero = $('.hero');
  const heroText = $('.hero-text',hero);
  const heroLinks = $('.hero-links',heroText);
  const sea = $('.seascape');
  const photo = $('img', sea);
  const progress = $('.reading-progress');
  const links = [...$$('a[href^="#"]',nav),headerButton];
  const sections = links.map(link => $(link.hash));
  const clamp = n => Math.max(0,Math.min(1,n));
  let current = -1, frame = 0, dirty = true;
  let arrivalObserver;
  let lastTravel, lastPosition;
  let ferryExit = 560;

  // Place the glow on the glass centre at (1486, 248.5) in the original 1921×819
  // photo. Mirror object-fit:cover, including the responsive crop on phones.
  function lampPosition() {
    const [x,y] = getComputedStyle(photo).objectPosition.split(' ').map(v=>parseFloat(v)/100);
    const w = sea.clientWidth, h = sea.clientHeight;
    const width = Number(photo.getAttribute("width")), height = Number(photo.getAttribute("height"));
    const s = Math.max(w / width, h / height);
    const lampX = (w - width*s)*x + 1486*s;
    // The sea sits below the copy on phones. Elsewhere the boat dissolves
    // into the blue shade before reaching the text on the left.
    const narrow = matchMedia('(max-width:650px)').matches;
    const edge = narrow ? -60 : Math.min(w * .59, Math.max(w * .38, 530));
    ferryExit = Math.max(250, Math.min(1010, 1206 + (edge - lampX) / s));
    // Keep the waterline (y=566) clear of the buttons, even if the note wraps.
    const room = hero.clientHeight - heroText.offsetTop - heroLinks.offsetTop;
    const inset = narrow ? Math.max(91, room + 27 - (height-566)*s) : 0;
    return [lampX, (h - height*s)*y + 248.5*s, s, inset];
  }

  function paint() {
    frame = 0;
    const height = document.documentElement.clientHeight;
    const distance = document.documentElement.scrollHeight - height;
    const mark = header.offsetHeight + height * .22;
    const atEnd = distance > 0 && window.scrollY >= distance - 1;
    const active = atEnd ? sections.length - 1 : sections.reduce((last, section, i) =>
      section.getBoundingClientRect().top <= mark ? i : last, -1);
    const moving = motion.matches;
    let travel, position, lamp;
    if (moving) {
      const coast = hero.getBoundingClientRect();
      const tools = gallery.getBoundingClientRect();
      travel = clamp((header.offsetHeight - coast.top) / coast.height);
      position = clamp((height - tools.top) / (height + tools.height));
      if (dirty) lamp = lampPosition();
    }
    dirty = false;
    if (active !== current) {
      if (current >= 0) links[current].removeAttribute('aria-current');
      if (active >= 0) links[active].setAttribute('aria-current','location');
      current = active;
    }
    if (!moving) return;
    if (lamp && lamp.every(Number.isFinite)) {
      sea.style.setProperty('--lamp-x',lamp[0]+'px');
      sea.style.setProperty('--lamp-y',lamp[1]+'px');
      sea.style.setProperty('--scene-scale',String(lamp[2]));
      sea.style.setProperty('--harbour-inset',lamp[3]+'px');
      sea.classList.add('aligned');
    }
    progress.style.setProperty('--read',String(clamp(window.scrollY / Math.max(distance,1))));
    if (travel !== lastTravel) {
      hero.style.setProperty('--travel',travel.toFixed(5));
      lastTravel = travel;
    }
    if (position !== lastPosition) {
      gallery.style.setProperty('--orbit',(-72 + 152*position).toFixed(3)+'deg');
      gallery.style.setProperty('--lift',((.5-position)*26).toFixed(2)+'px');
      lastPosition = position;
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function measure() {
    dirty = true;
    schedule();
  }

  // Content defaults to visible. Run each entrance at most once, and avoid
  // delaying readers on a small screen or on return to a previous section.
  function watchEntrances() {
    if (arrivalObserver) arrivalObserver.disconnect();
    for (const item of $$('.arrived')) item.classList.remove('arrived');
    measure();
    if (!motion.matches || !('IntersectionObserver' in window)) return;
    arrivalObserver = new IntersectionObserver(entries => {
      let steps = 0, bars = 0, rows = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target;
        arrivalObserver.unobserve(item);
        let delay = 0;
        if (item.matches('.steps li')) delay = steps++ * 105;
        if (item.matches('.record')) delay = bars++ * 105;
        if (item.matches('.questions details')) delay = rows++ * 40;
        if (delay) item.style.setProperty('--delay', Math.min(210,delay) + 'ms');
        item.classList.add('arrived');
      }
    }, { threshold:0 });
    const targets = [
      '.sim-heading','.output','.bakery-story','.bakery-stage','.bakery-actions','.story','.portrait','.steps li','.toolstory',
      '.gallery','.results .eyebrow','.results h2','.record','.donut',
      '.faq-wrap>div:first-child','.questions details','.contact-wrap>div:first-child'
    ];
    for (const target of $$(targets.join(','))) arrivalObserver.observe(target);
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  window.addEventListener('pageshow',measure);
  motion.addEventListener('change',watchEntrances);
  if ('ResizeObserver' in window) {
    const layout = new ResizeObserver(measure);
    layout.observe(document.body);
    layout.observe(sea);
  }
  watchEntrances();

  // Paint the harbour ferry just once at twice its source size. The origin
  // is the waterline amidships, with the bow facing the open sea (left).
  function makeFerry() {
    const boat = document.createElement('canvas');
    boat.width = 224;
    boat.height = 60;
    const pen = boat.getContext('2d');
    pen.setTransform(2,0,0,2,112,56);
    const shape = (color,d) => {
      pen.fillStyle = color;
      pen.fill(new Path2D(d));
    };
    const lamp = (x,y,r,color) => {
      const glow = pen.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,'#fffce3');
      glow.addColorStop(.2,color);
      glow.addColorStop(.42,color+'61');
      glow.addColorStop(1,color+'00');
      pen.fillStyle = glow;
      pen.fillRect(x-r,y-r,2*r,2*r);
    };
    // Wheelhouse, mast, funnel and the two illuminated cabin decks.
    shape('#233956','M-24 -16v-8h1v8z M-27 -21h7v.8h-7z M15 -14l2 -6h8l-1 6z M36 -11v-6h1v6z');
    shape('#b46e58','M16 -16l.6 -2h8l-.4 2z');
    shape('#9eb6c9','M-36 -7l4 -7l-1 -3h18l1 2h40l3 3h9l3 5z');
    shape('#d2d6cf','M-34 -17.6h20v1h-20z M-32 -12h69v.9h-69z M-38 -8h83v1h-83z');
    shape('#213c5a','M-32 -16.6h15v1.8h-14z M-27 -14.5h51v2.1h-52z M-33 -11h70v2.6h-71z');
    for (let i=0;i<17;i++) {
      const x = i*4-30;
      pen.fillStyle = ['#fff6dd','#ffca79','#ffdf99','#6b8296','#fff1c8'][i%5];
      pen.fillRect(x,-10.9,2.6,1.95);
      if (i>1 && i<14 && i!==10) pen.fillRect(x,-14.45,2.25,1.6);
    }
    const hull = pen.createLinearGradient(0,-9,0,0);
    hull.addColorStop(0,'#7796b4');
    hull.addColorStop(.45,'#395b7b');
    hull.addColorStop(.55,'#122c48');
    hull.addColorStop(1,'#081c36');
    shape(hull,'M-52 -10Q-40 -7.5 -15 -7.5H49L46 -1Q42 0 36 0H-41Q-47 -1 -52 -10Z');
    shape('#c5ced3','M-52 -10Q-40 -8 -15 -8H48V-7H-15Q-41 -7 -51 -9Z');
    lamp(-23.5,-24,3.3,'#fff4cd');
    lamp(-30,-15.5,3.4,'#ff9069');
    lamp(36,-11,4.8,'#ffcb80');
    lamp(-42,-9,3.2,'#ffdc99');
    return boat;
  }

  // The harbour is drawn in source coordinates, starting at (280, 535).
  // A few hundred moving highlights follow short waves and the longer swell.
  // Nothing samples or distorts the photograph, horizon, tower or rocks.
  function makeTide(surface) {
    const ctx = surface.getContext('2d');
    if (!ctx) return null;
    const {width, height} = surface;
    const shore = new Path2D('M0 0 H1152 L1150 25 H1096 V41 L1060 57 L1031 88 L994 104 L953 117 L916 147 L885 162 L953 173 L1070 197 L1122 220 L1200 234 V284 H0 Z');
    ctx.clip(shore);
    const strokes = ['#abdeff','#001738','#ffcc85','#fff6cf','#052049'].map(color=>{
      const strip = document.createElement('canvas');
      strip.width = 64;
      strip.height = 8;
      const brush = strip.getContext('2d');
      brush.scale(32,4);
      const tint = brush.createRadialGradient(1,1,0,1,1,1);
      tint.addColorStop(0,color);
      tint.addColorStop(.38,color+'cf');
      tint.addColorStop(1,color+'00');
      brush.fillStyle = tint;
      brush.fillRect(0,0,2,2);
      return strip;
    });
    const ferry = makeFerry();
    const channel = new Path2D('M0 0H1152L1150 23L1096 25V70H0Z');
    function drawFerry(seconds) {
      // Each passage starts out of view behind the tower. Keep the ferry
      // on the water while its apparent size falls off towards the horizon.
      const distance = 1208 - ferryExit;
      const speed = Math.min(10.5, distance/42);
      const sailed = (seconds * speed + Math.min(202, distance*.6)) % distance;
      const x = 1208 - sailed;
      const progress = sailed / distance;
      const swell = Math.sin(seconds * 1.47);
      const y = 31 - 7 * progress + .48 * swell;
      const size = 1.06 - .23 * progress;
      const fade = clamp((x-ferryExit) / Math.min(168,distance*.3));
      const alpha = fade * fade * (3 - 2 * fade);
      ctx.save();
      // The low breakwater hides the waterline at the foot of the tower.
      ctx.clip(channel);
      ctx.translate(x,y);
      ctx.scale(size,size);
      // Ripples break up the warm reflections and the short patch of foam.
      ctx.globalAlpha = alpha * .62;
      ctx.drawImage(strokes[1],-53,-1.5,106,9);
      for (let i=0; i<24; i++) {
        const depth = i/24;
        const phase = i*4.1 + seconds*2.8;
        const ripple = Math.sin(phase);
        ctx.globalAlpha = alpha * (1-depth) * (.4 + .24*ripple);
        ctx.drawImage(strokes[2], i%2 ? -39+3*ripple : 20+5*ripple, 1+depth*15, 22+6*ripple, 2);
        ctx.globalAlpha = alpha * (1-depth) * (.48 - .26*ripple);
        ctx.drawImage(strokes[0], 39+depth*55, depth*(i%2 ? 5 : -2) + ripple, 18+5*ripple, 2.6);
      }
      ctx.globalAlpha = alpha * .98;
      ctx.rotate(.006*Math.cos(seconds*1.47));
      ctx.drawImage(ferry,-56,-28,112,30);
      ctx.globalAlpha = alpha * (.74 + .18*swell);
      ctx.drawImage(strokes[0],-50,-1,23,3);
      ctx.restore();
    }
    const waves = Array.from({length:830},(_,i)=>{
      const warm = i < 425;
      const depth = Math.random();
      const y = height * depth * (.24 + .76*depth);
      const x = warm
        ? 900 - 36*depth + (Math.random()-Math.random()) * (55 + 134*depth)
        : Math.random() * width;
      const ink = warm ? 2 + (i % 3) : i % 2;
      const size = (warm ? .48 : .35) + depth * depth;
      return {x, y, ink, size, start:Math.random()*Math.PI*2,
        length:(warm ? 4+Math.random()*50 : 18+Math.random()*111)*size,
        thickness:(1.8+Math.random()*5.8)*size,
        strength:(warm ? .96 : .43)*Math.min(1, y/17, x/110),
        speed:1.5 + Math.random()*2.6};
    });
    return seconds=>{
      ctx.clearRect(0,0,width,height);
      for (const w of waves) {
        const swell = Math.sin(w.y*.09 - seconds*1.82 + w.x*.016);
        const phase = w.start + seconds*w.speed + .75*swell;
        const crest = .5 + .5*Math.sin(phase);
        const alpha = w.strength * crest * crest * (w.ink===4 ? .72 : 1);
        if (alpha < .025) continue;
        const length = w.length * (.51 + .62*crest);
        const x = w.x + w.size*(7.5*Math.cos(phase*.55) + 10*swell);
        const y = w.y + w.size*(4.5*swell - 1.7*Math.cos(phase));
        ctx.globalAlpha = alpha;
        ctx.drawImage(strokes[w.ink],x-length/2,y,length,w.thickness);
      }
      drawFerry(seconds);
    };
  }

  // Rotate in the horizontal (x,z) plane only. The signed x projection
  // changes sides at the front and rear, without pitching the beam on screen.
  function revolvingLight() {
    const beam = [], bloom = [], lens = [], glass = [];
    const duration = 10000;
    const steps = 180, tau = 2*Math.PI;
    for (let i = 0; i <= steps; i++) {
      const azimuth = tau*i/steps;
      const side = Math.cos(azimuth);
      const front = Math.sin(azimuth);
      const projection = 1/(1 - .36*front);
      const signedLength = side*projection;
      // The far side is hidden by the lantern room. Near the viewer the
      // foreshortened cone dissolves into a brief soft glow at the lens.
      const behind = clamp(-front*4);
      const shine = Math.pow(Math.max(0,front),34);
      const visible = front < 0 ? clamp((Math.abs(side)-.07)/.22) : 1-shine;
      const offsetX = -33*behind*side/Math.max(.18,Math.abs(side));
      const spread = projection*(1+.42*shine);
      beam.push({
        transform:'translateX('+offsetX+'px) scale('+signedLength+','+spread+')',
        opacity:(.86+.12*front-.28*behind)*visible
      });
      bloom.push({
        transform:'translateX('+(-side*17)+'px) scale('+(.78+.24*front+.92*shine)+')',
        opacity:.48+.23*front+.29*shine
      });
      lens.push({
        transform:'translateX('+(-side*27)+'px) scale('+(.63+.37*shine)+')',
        opacity:shine*.94
      });
      glass.push({opacity:.8*clamp(-front)});
    }
    const timing = {duration,delay:-640,iterations:Infinity,easing:'linear'};
    return Object.entries({beam,bloom,lens,glass}).map(([name,frames])=>
      $('.'+name,sea).animate(frames,timing));
  }

  // Pause the beacon, ferry and sea reflections together.
  const toggle = $('.scene-toggle');
  let onScreen = !('IntersectionObserver' in window);
  let paused = false, running = false, tideFrame = 0, previousTime = 0, seconds = 0;
  let drawTide, lights = [];
  function advanceTide(now) {
    if (!running) return;
    const elapsed = now - previousTime;
    if (!previousTime || elapsed >= 1000/30 - 1) {
      if (previousTime) seconds += Math.min(elapsed,100)/1000;
      previousTime = now;
      drawTide(seconds);
    }
    tideFrame = requestAnimationFrame(advanceTide);
  }
  function updateHarbour() {
    toggle.hidden = !motion.matches;
    if (!motion.matches && lights.length) {
      for (const layer of lights) layer.cancel();
      lights = [];
    }
    const next = motion.matches && onScreen && !document.hidden && !paused;
    if (next === running) return;
    running = next;
    if (running && !lights.length && typeof sea.animate === 'function') lights = revolvingLight();
    for (const layer of lights) running ? layer.play() : layer.pause();
    cancelAnimationFrame(tideFrame);
    if (running) {
      previousTime = 0;
      if (!drawTide) drawTide = makeTide($('.tide',sea));
      if (drawTide) tideFrame = requestAnimationFrame(advanceTide);
    }
  }
  toggle.addEventListener('click',()=>{
    paused = !paused;
    toggle.classList.toggle('paused',paused);
    toggle.setAttribute('aria-label',paused ? '灯台・船・海のアニメーションを再生' : '灯台・船・海のアニメーションを一時停止');
    updateHarbour();
  });
  if ('IntersectionObserver' in window) {
    const horizon = new IntersectionObserver(entries=>{
      onScreen = entries[entries.length - 1].isIntersecting;
      updateHarbour();
    });
    horizon.observe(hero);
  }
  document.addEventListener('visibilitychange',updateHarbour);
  motion.addEventListener('change',updateHarbour);
  updateHarbour();
})();
