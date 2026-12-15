'use strict';

(() => {
  const model = document.querySelector('.model');
  if (!model) return;
  const get = selector => model.querySelector(selector);
  const all = selector => [...model.querySelectorAll(selector)];
  const rows = all('.pl-sheet tbody tr');
  const steps = all('.pl-nav button');
  const plans = all('.plans button');
  const stories = all('[data-story]');
  const player = get('.pl-play');
  const guide = get('.pl-guide');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');

  // Monthly amounts in 万円. This example has no non-operating income or expenses.
  function statement(sales, variable, fixed) {
    const margin = sales - variable;
    const rate = (100 * margin / sales).toLocaleString('ja-JP', {maximumFractionDigits:1}) + '％';
    return {sales, variable, margin, rate, fixed, profit:margin - fixed};
  }
  const before = statement(250, 150, 80);
  const increase = statement(before.sales, before.variable, before.fixed + 10);
  const shortfall = before.profit - increase.profit;
  const extraSales = shortfall * before.sales / before.margin;
  const goal = {fixed:increase.fixed, profit:before.profit, margin:increase.fixed + before.profit};
  const options = {
    A: statement(before.sales + shortfall, before.variable, increase.fixed),
    B: statement(before.sales + extraSales, before.variable + extraSales - shortfall, increase.fixed),
    C: statement(before.sales, before.variable - shortfall, increase.fixed),
    D: statement(before.sales, before.variable, increase.fixed - shortfall)
  };
  const formula = {
    1:['100万円','−','80万円','20万円'],
    2:['100万円','−','90万円','10万円'],
    3:['90万円','＋','20万円','110万円'],
    A:['250万円','×','4％','10万円'],
    B:['10万円','÷','40％','25万円'],
    C:['150万円','−','10万円','140万円'],
    D:['90万円','−','10万円','80万円']
  };
  for (const story of stories) {
    const expression = document.createElement('div');
    expression.className = 'pl-equation';
    const [left, sign, right, answer] = formula[story.dataset.story];
    for (const part of [left, sign, right, '＝', answer]) {
      const span = document.createElement('span');
      span.textContent = part;
      expression.append(span);
    }
    story.append(expression);
  }

  let plan = 'B';
  let step = motion.matches ? 1 : 4;
  let playing = motion.matches;
  let onScreen = !('IntersectionObserver' in window);
  let timer;
  let effects = [];
  let firstEntry = true;

  function highlight(column, lines) {
    for (const effect of effects) effect.cancel();
    effects = [];
    if (!motion.matches || !Element.prototype.animate || !onScreen) return;
    // Trace the calculation in the statement without showing intermediate sums.
    for (const [index, name] of lines.entries()) {
      const cell = get('[data-line="' + name + '"]').cells[column];
      const tint = column === 2 ? '#fbb76b88' : '#5ce2cf77';
      effects.push(cell.animate([
        {boxShadow:'inset 0 0 0 50px transparent'},
        {boxShadow:'inset 0 0 0 50px ' + tint, offset:.32},
        {boxShadow:'inset 0 0 0 50px transparent'}
      ],{duration:1000,delay:200 + index * 450,easing:'ease-out'}));
    }
  }

  function render(announce = false) {
    const column = [1,2,2,3][step-1];
    const state = [before,increase,goal,options[plan]][step-1];
    const story = get('[data-story="' + (step === 4 ? plan : step) + '"]');
    model.dataset.step = String(step);
    for (const row of rows) {
      const key = row.dataset.line;
      const last = row.cells[3];
      last.textContent = options[plan][key];
      last.classList.toggle('pl-changed', options[plan][key] !== increase[key]);
    }
    for (const row of get('#pl-table').rows) {
      for (const cell of row.cells) cell.classList.toggle('pl-current',cell.cellIndex === column);
    }
    for (const item of stories) item.setAttribute('aria-hidden',String(item !== story));
    for (const item of plans) item.setAttribute('aria-pressed',String(item.dataset.plan === plan));
    for (const item of steps) {
      if (Number(item.dataset.index) === step) item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    }
    get('.pl-counter').textContent = '0' + step + ' / 04　' + steps[step-1].textContent;
    get('.pl-bar-title span').textContent = step === 3 ? '必要な限界利益' : '限界利益';
    get('.pl-bar-title b').textContent = state.margin + '万円';
    get('.pl-key span:first-child b').textContent = state.fixed + '万円';
    get('.pl-key em').textContent = step === 3 ? '目標利益' : '経常利益';
    get('.pl-key span:last-child b').textContent = state.profit + '万円';
    guide.style.setProperty('--fixed', (100 * state.fixed / goal.margin) + '%');
    guide.style.setProperty('--profit', (100 * state.profit / goal.margin) + '%');
    const changed = rows.filter(r => r.cells[3].classList.contains('pl-changed')).map(r=>r.dataset.line);
    const trace = [
      ['sales','variable','margin','fixed','profit'],
      ['fixed','profit'],
      ['profit','fixed','margin'],
      changed
    ];
    highlight(column, trace[step-1]);
    if (announce) {
      get('.pl-announce').textContent = story.querySelector('h4').textContent + '。' + story.querySelector('p').textContent +
        (step===4 ? ' 対策後の経常利益は月' + state.profit + '万円です。' : '');
    }
    schedule();
  }

  // Run once on arrival. Navigating manually cancels the automatic progression.
  function schedule() {
    clearTimeout(timer);
    if (step === 4) playing = false;
    player.dataset.state = playing ? 'playing' : step === 4 ? 'ended' : 'paused';
    get('.pl-play span').textContent = playing ? '一時停止' : step === 4 ? 'もう一度' : '再生';
    if (!playing || !onScreen || document.hidden) return;
    timer = setTimeout(() => {
      step++;
      render();
    }, 6000);
  }
  function updateVisibility() {
    if (firstEntry && onScreen && !document.hidden) {
      firstEntry = false;
      if (playing && step === 1) {
        render();
        return;
      }
    }
    schedule();
  }
  for (const button of plans) button.addEventListener('click', () => {
    playing = false;
    plan = button.dataset.plan;
    step = 4;
    render(true);
  });
  for (const button of steps) button.addEventListener('click', () => {
    playing = false;
    step = Number(button.dataset.index);
    render(true);
  });
  player.addEventListener('click', () => {
    playing = !playing;
    if (step === 4) {
      step = 1;
      render(true);
    } else {
      for (const effect of effects) {
        if (!playing && effect.playState === 'running') effect.pause();
        else if (playing && effect.playState === 'paused') effect.play();
      }
      schedule();
    }
  });
  motion.addEventListener('change', () => {
    playing = false;
    if (!motion.matches) step = 4;
    render();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.intersectionRatio >= .42;
      updateVisibility();
    }, {threshold:[0,.42]});
    observer.observe(guide);
  }
  document.addEventListener('visibilitychange', updateVisibility);
  player.hidden = false;
  get('.pl-nav').hidden = false;
  get('.pl-options').hidden = false;
  render();
})();
