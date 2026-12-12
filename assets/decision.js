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

  // A single, quiet light trail on the water. Only the short pulse animates.
  const ribbon = $('.threads');
  for (let j = 0; j < 18; j++) {
    const curve = document.createElementNS('http://www.w3.org/2000/svg','path');
    curve.setAttribute('d', 'M0 ' + (194+j*2) + ' C439 ' + (235+j) + ' 502 ' + (67+j*6) + ' 779 ' + (108+j*2.2) + ' S1142 ' + (162-j*4) + ' 1330 ' + (23+j*4));
    curve.setAttribute('stroke', 'url(#current)');
    curve.setAttribute('stroke-width', '.75');
    curve.setAttribute('opacity', String(.6-j*.025));
    ribbon.append(curve);
  }

  // Use integer inputs. Round required sales UP to the next yen and the
  // maximum permissible sales volume decrease DOWN to the nearest 0.1%.
  const simulations = {
    cost(cost, rate) {
      const yen = Math.ceil(cost * 1000000 / rate);
      return {
        amount: format(yen / 10000, 4),
        percent: rate,
        legends: ['限界利益 ' + format(cost) + '万円', '変動費 ' + format((yen - cost * 10000) / 10000, 4) + '万円'],
        assumptions: '追加売上の限界利益率が一定で、ほかの固定費は変わらない場合。必要売上は1円未満を切り上げています。',
        talk: 'たとえば月100件の取引なら、1件あたり' + format(cost * 100) + '円の値上げでも月' + format(cost) + '万円を補えます。件数と変動費が変わらない前提で、新しい売上をつくる案と比べます。'
      };
    },
    price(raise, margin) {
      const tenths = Math.floor(1000 * raise / (raise + margin));
      return {
        amount: format(tenths / 10),
        percent: (1000 - tenths) / 10,
        legends: ['必要な販売数 ' + format((1000 - tenths) / 10) + '%', '減少幅 ' + format(tenths / 10) + '%'],
        assumptions: '値上げ前の販売数を100％とし、1個あたりの変動費と固定費の総額は一定と仮定。減少幅は小数第2位以下を切り捨てています。'
      };
    },
    auto(entries, share) {
      const rows = Math.floor(entries * share / 100);
      const minutes = rows * 2;
      return {
        amount: format(Math.floor(minutes / 60)),
        unit: minutes % 60 ? '時間' + (minutes % 60) + '分' : '時間',
        percent: rows * 100 / entries,
        legends: ['自動化 ' + format(rows) + '行', '手入力 ' + format(entries-rows) + '行'],
        assumptions: '自動化する行数は1行未満切り捨て。初期設定や最終確認の時間は含みません。短縮時間は仮定に基づく目安です。'
      };
    }
  };
  const memo = $('.memo');
  const message = $('.sample',memo);
  const feedback = $('.feedback',memo);
  const sampleText = {
    cost: (cost, rate) => '毎月の固定費が' + format(cost) + '万円増える場合について、限界利益率を' + rate + '％と仮定して試算しました。必要な売上と、価格の見直しで補える金額について相談したいです。',
    price: (raise, margin) => '現在の限界利益率を' + margin + '％と仮定して、' + raise + '％の値上げを検討しています。販売数が減った場合の利益への影響や、改定の進め方を相談したいです。',
    auto: (entries, share) => '月' + format(entries) + '行の仕訳のうち、' + share + '％を新たに自動化する想定で試算しました。当社でどの作業を自動化できるか、導入費用とあわせて相談したいです。'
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
    const warning = document.createElement('p');
    warning.className = 'warning';
    warning.setAttribute('role','status');
    warning.hidden = true;
    result.before(warning);
    function update() {
      memo.hidden = true;
      const invalid = controls.find(c => num(c).value === '' || !num(c).validity.valid);
      if (invalid) {
        const field = num(invalid);
        field.setAttribute('aria-invalid','true');
        warning.textContent = $('label',invalid).textContent + 'は、' + field.min + '～' + field.max + 'の整数で入力してください。';
        result.hidden = true;
        warning.hidden = false;
        return;
      }
      warning.hidden = true;
      result.hidden = false;
      for (const c of controls) {
        const r = range(c);
        num(c).removeAttribute('aria-invalid');
        r.value = num(c).value;
        r.style.setProperty('--frac', (100*(r.valueAsNumber-Number(r.min))/(r.max-r.min))+'%');
        r.setAttribute('aria-valuetext', format(r.valueAsNumber) + $('.input span',c).textContent);
      }
      const data = simulations[panel.dataset.mode](...controls.map(c=>num(c).valueAsNumber));
      $('.amount', panel).textContent = data.amount;
      if (data.unit) $('.unit', panel).textContent = data.unit;
      $('.chart i', panel).style.setProperty('--size', data.percent + '%');
      $$('.legend span',panel).forEach((item,i) => { item.textContent = data.legends[i]; });
      $('.assumptions',panel).textContent = data.assumptions;
      if (data.talk) $('.talk',panel).textContent = data.talk;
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

  // The analytics event carries the destination and placement, never trial inputs.
  document.addEventListener('click',e => {
    const link = e.target.closest('a[data-cta]');
    if (link && typeof window.gtag === 'function') {
      window.gtag('event','cta_click',{
        cta_id: link === headerButton && compact.matches ? 'mobile-contact' : link.dataset.cta,
        link_url:link.href, page_role:'decision_lp'
      });
    }
  },{passive:true});
})();
