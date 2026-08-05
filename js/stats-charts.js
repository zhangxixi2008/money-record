// stats-charts.js - 统计-图表视图(纯 Canvas 实现,无外部依赖)
// 包含: 分类占比饼图 / 每日趋势折线图 / 月度对比柱状图

const StatsCharts = (() => {

  async function render(container, start, end) {
    const cats = await DB.all('categories');
    const catMap = {};
    cats.forEach(c => catMap[c.id] = c);

    const expenses = await DB.queryByDateRange('expenses', start || '1970-01-01', end || '9999-12-31');
    const incomes  = await DB.queryByDateRange('incomes', start || '1970-01-01', end || '9999-12-31');

    const totalExp = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const totalInc = incomes.reduce((s, i) => s + Number(i.amount), 0);
    const balance = totalInc - totalExp;

    // 按分类汇总
    const byCategory = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
    });
    const catList = Object.entries(byCategory)
      .map(([id, amt]) => ({ cat: catMap[id] || {id, name:'未知', icon:'❓', color:'#999'}, amount: amt }))
      .sort((a, b) => b.amount - a.amount);

    // 按日期汇总
    const byDate = {};
    expenses.forEach(e => {
      byDate[e.date] = (byDate[e.date] || 0) + Number(e.amount);
    });
    const dateList = Object.entries(byDate).sort((a, b) => a[0].localeCompare(b[0]));

    // 近6月对比
    const monthlyData = await getMonthlyData();

    container.innerHTML = `
      <div class="stats-summary">
        <div class="stats-summary-item">
          <div class="num" style="color:var(--danger);">-¥${totalExp.toFixed(2)}</div>
          <div class="lbl">总支出</div>
        </div>
        <div class="stats-summary-item">
          <div class="num" style="color:var(--primary);">+¥${totalInc.toFixed(2)}</div>
          <div class="lbl">总收入</div>
        </div>
        <div class="stats-summary-item">
          <div class="num" style="color:${balance>=0?'var(--primary)':'var(--danger)'};">${balance>=0?'+':'-'}¥${Math.abs(balance).toFixed(2)}</div>
          <div class="lbl">结余</div>
        </div>
        <div class="stats-summary-item">
          <div class="num">¥${expenses.length > 0 ? (totalExp / expenses.length).toFixed(2) : '0.00'}</div>
          <div class="lbl">笔均支出</div>
        </div>
      </div>

      ${expenses.length === 0 && incomes.length === 0 ? `
        <div class="placeholder">所选区间暂无数据</div>
      ` : `
        ${catList.length > 0 ? `
          <div class="chart-card">
            <h4>分类占比</h4>
            <div class="chart-container" id="pieChart"></div>
            <div class="cat-legend" id="pieLegend"></div>
          </div>
        ` : ''}

        ${dateList.length > 0 ? `
          <div class="chart-card">
            <h4>每日支出趋势</h4>
            <div class="chart-container" id="lineChart" style="height:200px;"></div>
          </div>
        ` : ''}

        ${monthlyData.length > 0 ? `
          <div class="chart-card">
            <h4>近6月支出对比</h4>
            <div class="chart-container" id="barChart" style="height:200px;"></div>
          </div>
        ` : ''}

        ${catList.length > 0 ? `
          <div class="chart-card">
            <h4>分类排行</h4>
            <div id="catRank"></div>
          </div>
        ` : ''}
      `}
    `;

    if (catList.length > 0) {
      drawPieChart(document.getElementById('pieChart'), catList);
      renderPieLegend(document.getElementById('pieLegend'), catList, totalExp);
      renderCatRank(document.getElementById('catRank'), catList, totalExp);
    }
    if (dateList.length > 0) {
      drawLineChart(document.getElementById('lineChart'), dateList);
    }
    if (monthlyData.length > 0) {
      drawBarChart(document.getElementById('barChart'), monthlyData);
    }
  }

  async function getMonthlyData() {
    const result = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const expenses = await DB.queryByDateRange('expenses', `${ym}-01`, `${ym}-31`);
      const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
      result.push({ month: `${d.getMonth() + 1}月`, total });
    }
    return result;
  }

  // ========== 饼图 ==========
  function drawPieChart(container, data) {
    const canvas = document.createElement('canvas');
    const size = Math.min(container.clientWidth || 240, 240);
    canvas.width = size * 2;  // 高清屏
    canvas.height = size * 2;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    const cx = size / 2;
    const cy = size / 2;
    const r = Math.max(20, size / 2 - 10);
    const total = data.reduce((s, d) => s + d.amount, 0);
    let startAngle = -Math.PI / 2;

    data.forEach(d => {
      const angle = (d.amount / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startAngle, startAngle + angle);
      ctx.closePath();
      ctx.fillStyle = d.cat.color;
      ctx.fill();
      startAngle += angle;
    });

    // 中心镂空
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--card-bg').trim() || '#fff';
    ctx.fill();

    // 中心文字
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('¥' + total.toFixed(0), cx, cy - 6);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#999';
    ctx.fillText('总支出', cx, cy + 12);
  }

  function renderPieLegend(container, data, total) {
    container.innerHTML = data.slice(0, 8).map(d => `
      <div class="legend-item">
        <span class="legend-dot" style="background:${d.cat.color};"></span>
        <span class="legend-name">${d.cat.icon} ${d.cat.name}</span>
        <span class="legend-pct">${(d.amount/total*100).toFixed(1)}%</span>
        <span class="legend-amt">¥${d.amount.toFixed(2)}</span>
      </div>
    `).join('');
  }

  function renderCatRank(container, data, total) {
    const maxAmt = data[0].amount;
    container.innerHTML = data.map((d, i) => `
      <div class="rank-item">
        <div class="rank-num">${i + 1}</div>
        <div class="rank-info">
          <div class="rank-header">
            <span>${d.cat.icon} ${d.cat.name}</span>
            <span>¥${d.amount.toFixed(2)} <small>(${(d.amount/total*100).toFixed(1)}%)</small></span>
          </div>
          <div class="rank-bar">
            <div class="rank-bar-fill" style="width:${(d.amount/maxAmt*100)}%;background:${d.cat.color};"></div>
          </div>
        </div>
      </div>
    `).join('');
  }

  // ========== 折线图 ==========
  function drawLineChart(container, data) {
    const canvas = document.createElement('canvas');
    const w = container.clientWidth || 300;
    const h = 200;
    canvas.width = w * 2;
    canvas.height = h * 2;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    const padding = { top: 20, right: 15, bottom: 30, left: 45 };
    const cw = w - padding.left - padding.right;
    const ch = h - padding.top - padding.bottom;
    const maxVal = Math.max(...data.map(d => d[1]), 1);

    const cs = getComputedStyle(document.documentElement);
    const textColor = cs.getPropertyValue('--text-secondary').trim() || '#999';
    const borderColor = cs.getPropertyValue('--border').trim() || '#eee';
    const cardBg = cs.getPropertyValue('--card-bg').trim() || '#fff';

    // Y轴网格+刻度
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.fillStyle = textColor;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
      const y = padding.top + ch - (i / ySteps) * ch;
      const val = (i / ySteps) * maxVal;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + cw, y);
      ctx.stroke();
      ctx.fillText('¥' + Math.round(val), padding.left - 4, y);
    }

    // 折线
    if (data.length === 1) {
      // 单点显示柱状
      const x = padding.left + cw / 2;
      const y = padding.top + ch - (data[0][1] / maxVal) * ch;
      ctx.fillStyle = '#4CAF50';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const points = data.map((d, i) => ({
        x: padding.left + (i / (data.length - 1)) * cw,
        y: padding.top + ch - (d[1] / maxVal) * ch,
        val: d[1],
        date: d[0]
      }));

      // 渐变填充
      const grad = ctx.createLinearGradient(0, padding.top, 0, padding.top + ch);
      grad.addColorStop(0, 'rgba(76,175,80,0.3)');
      grad.addColorStop(1, 'rgba(76,175,80,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(points[0].x, padding.top + ch);
      points.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(points[points.length - 1].x, padding.top + ch);
      ctx.closePath();
      ctx.fill();

      // 线
      ctx.strokeStyle = '#4CAF50';
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();

      // 点
      ctx.fillStyle = '#4CAF50';
      points.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // X轴标签(最多6个)
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const step = Math.max(1, Math.floor(data.length / 6));
    data.forEach((d, i) => {
      if (i % step === 0 || i === data.length - 1) {
        const x = data.length === 1
          ? padding.left + cw / 2
          : padding.left + (i / (data.length - 1)) * cw;
        const label = d[0].slice(5); // MM-DD
        ctx.fillText(label, x, padding.top + ch + 6);
      }
    });
  }

  // ========== 柱状图 ==========
  function drawBarChart(container, data) {
    const canvas = document.createElement('canvas');
    const w = container.clientWidth || 300;
    const h = 200;
    canvas.width = w * 2;
    canvas.height = h * 2;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    const padding = { top: 20, right: 15, bottom: 30, left: 45 };
    const cw = w - padding.left - padding.right;
    const ch = h - padding.top - padding.bottom;
    const maxVal = Math.max(...data.map(d => d.total), 1);

    const cs = getComputedStyle(document.documentElement);
    const textColor = cs.getPropertyValue('--text-secondary').trim() || '#999';
    const borderColor = cs.getPropertyValue('--border').trim() || '#eee';

    // Y轴网格
    ctx.strokeStyle = borderColor;
    ctx.fillStyle = textColor;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
      const y = padding.top + ch - (i / ySteps) * ch;
      const val = (i / ySteps) * maxVal;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + cw, y);
      ctx.stroke();
      ctx.fillText('¥' + Math.round(val), padding.left - 4, y);
    }

    // 柱子
    const barW = cw / data.length * 0.55;
    const gap = cw / data.length;
    data.forEach((d, i) => {
      const x = padding.left + i * gap + (gap - barW) / 2;
      const barH = (d.total / maxVal) * ch;
      const y = padding.top + ch - barH;

      // 渐变
      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, '#66BB6A');
      grad.addColorStop(1, '#4CAF50');
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, barW, Math.max(barH, 1), 4);
      ctx.fill();

      // X轴标签
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.month, x + barW / 2, padding.top + ch + 6);

      // 顶部数值
      if (barH > 15) {
        ctx.fillStyle = '#fff';
        ctx.font = '10px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('¥' + Math.round(d.total), x + barW / 2, y + 8);
      }
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { render };
})();
window.StatsCharts = StatsCharts;
