// stats.js - 统计页(三视图: 图表/明细/日历)
const Stats = (() => {
  let currentView = 'charts'; // 'charts' | 'list' | 'calendar'
  let filterStart = '';
  let filterEnd = '';

  function getDefaultRange() {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return { start: `${ym}-01`, end: `${ym}-31` };
  }

  async function init() {
    if (!filterStart) {
      const r = getDefaultRange();
      filterStart = r.start;
      filterEnd = r.end;
    }
    render();
  }

  function render() {
    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="stats-view-tabs">
        <button class="stats-view-tab ${currentView==='charts'?'active':''}" data-view="charts">📊 图表</button>
        <button class="stats-view-tab ${currentView==='list'?'active':''}" data-view="list">📝 明细</button>
        <button class="stats-view-tab ${currentView==='calendar'?'active':''}" data-view="calendar">📅 日历</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;">
        <input type="date" class="input" id="statsStart" value="${filterStart}">
        <input type="date" class="input" id="statsEnd" value="${filterEnd}">
      </div>
      <div id="statsView"></div>
    `;

    main.querySelectorAll('.stats-view-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        currentView = btn.dataset.view;
        render();
      });
    });

    main.querySelector('#statsStart').addEventListener('change', (e) => {
      filterStart = e.target.value;
      renderView();
    });
    main.querySelector('#statsEnd').addEventListener('change', (e) => {
      filterEnd = e.target.value;
      renderView();
    });

    renderView();
  }

  function renderView() {
    const el = document.getElementById('statsView');
    if (currentView === 'list') {
      StatsList.render(el);
    } else if (currentView === 'charts') {
      StatsCharts.render(el, filterStart, filterEnd);
    } else if (currentView === 'calendar') {
      StatsCalendar.render(el);
    }
  }

  return { init, refresh: init };
})();
window.Stats = Stats;
