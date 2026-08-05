// stats-calendar.js - 统计-日历视图
// 月历布局,每日显示支出金额,热力图颜色,点击展开当日明细,可编辑

const StatsCalendar = (() => {
  let viewYear, viewMonth;
  let selectedDate = '';

  async function render(container) {
    if (!viewYear) {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
    }
    if (!selectedDate) {
      const now = new Date();
      selectedDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    }

    const ym = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const expenses = await DB.queryByDateRange('expenses', `${ym}-01`, `${ym}-31`);
    const reimbursements = await DB.queryByDateRange('reimbursements', `${ym}-01`, `${ym}-31`);

    // 按日期聚合
    const expByDate = {};
    expenses.forEach(e => {
      expByDate[e.date] = (expByDate[e.date] || 0) + Number(e.amount);
    });
    const reimByDate = {};
    reimbursements.forEach(r => {
      reimByDate[r.date] = (reimByDate[r.date] || 0) + 1;
    });

    const maxAmt = Math.max(...Object.values(expByDate), 1);
    const todayStr = getTodayStr();

    // 构造日历
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=周日
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const weekdays = ['日','一','二','三','四','五','六'];

    let cells = '';
    // 前置空格
    for (let i = 0; i < firstDay; i++) {
      cells += `<div class="calendar-day empty"></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${ym}-${String(d).padStart(2, '0')}`;
      const amt = expByDate[dateStr] || 0;
      const hasReim = reimByDate[dateStr] > 0;
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === selectedDate;
      const heatLevel = amt > 0 ? Math.min(4, Math.floor(amt / maxAmt * 4) + 1) : 0;
      const heatBg = heatLevel > 0
        ? `background:rgba(76,175,80,${0.1 + heatLevel * 0.18});`
        : '';

      cells += `
        <div class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${amt > 0 ? 'has-data' : ''}"
             data-date="${dateStr}" style="${heatBg}">
          <div class="day-num">${d}</div>
          ${amt > 0 ? `<div class="day-amount">¥${amt >= 100 ? Math.round(amt) : amt.toFixed(0)}</div>` : ''}
          ${hasReim ? '<div class="reim-dot"></div>' : ''}
        </div>
      `;
    }

    const totalMonth = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const daysWithExp = Object.keys(expByDate).length;
    const avgDaily = daysWithExp > 0 ? totalMonth / daysWithExp : 0;

    container.innerHTML = `
      <div class="stats-summary" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px;">
        <div class="stats-summary-item">
          <div class="num">¥${totalMonth.toFixed(2)}</div>
          <div class="lbl">月总支出</div>
        </div>
        <div class="stats-summary-item">
          <div class="num">${daysWithExp}</div>
          <div class="lbl">消费天数</div>
        </div>
        <div class="stats-summary-item">
          <div class="num">¥${avgDaily.toFixed(2)}</div>
          <div class="lbl">日均消费</div>
        </div>
      </div>

      <div class="calendar-header">
        <button class="nav-btn" id="calPrev">‹</button>
        <div class="month-title">${viewYear}年${viewMonth + 1}月</div>
        <button class="nav-btn" id="calNext">›</button>
      </div>

      <div class="calendar-grid">
        ${weekdays.map(w => `<div class="calendar-weekday">${w}</div>`).join('')}
        ${cells}
      </div>

      <div class="calendar-detail" id="calDetail"></div>
    `;

    container.querySelector('#calPrev').onclick = () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      // 切换月份时若 selectedDate 不属于当前月,重置为该月 1 号
      resetSelectedIfOutOfMonth();
      render(container);
    };
    container.querySelector('#calNext').onclick = () => {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      resetSelectedIfOutOfMonth();
      render(container);
    };

    function resetSelectedIfOutOfMonth() {
      if (!selectedDate) return;
      const [sy, sm] = selectedDate.split('-').map(Number);
      if (sy !== viewYear || sm !== viewMonth + 1) {
        selectedDate = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`;
      }
    }

    container.querySelectorAll('.calendar-day:not(.empty)').forEach(cell => {
      cell.onclick = () => {
        selectedDate = cell.dataset.date;
        render(container);
      };
    });

    renderDetail(container.querySelector('#calDetail'), selectedDate);
  }

  async function renderDetail(container, dateStr) {
    const expenses = (await DB.queryByDateRange('expenses', dateStr, dateStr))
      .sort((a,b) => (b.time||'').localeCompare(a.time||''));
    const incomes = (await DB.queryByDateRange('incomes', dateStr, dateStr))
      .sort((a,b) => (b.time||'').localeCompare(a.time||''));
    const reim = (await DB.queryByDateRange('reimbursements', dateStr, dateStr));

    const cats = await DB.all('categories');
    const catMap = {};
    cats.forEach(c => catMap[c.id] = c);

    const totalExp = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const totalInc = incomes.reduce((s, i) => s + Number(i.amount), 0);

    const renderItem = (item, type) => {
      const cat = catMap[item.category] || { icon:'❓', color:'#999', name:'未知' };
      return `
        <div class="today-item" data-id="${item.id}" data-type="${type}" style="cursor:pointer;">
          <div class="icon" style="background:${cat.color}20;color:${cat.color};">${cat.icon}</div>
          <div class="info">
            <div class="name">${cat.name}${item.time ? ' · ' + item.time.slice(0,5) : ''}</div>
            ${item.note ? `<div class="note">${escapeHtml(item.note)}</div>` : ''}
          </div>
          <div class="amount ${type}">${type==='expense'?'-':'+'}¥${Number(item.amount).toFixed(2)}</div>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="today-list-title" style="margin-bottom:8px;">
        <span>${dateStr.replace(/-/g, '/')} 明细</span>
        <span>${expenses.length + incomes.length} 笔 · 支出 ¥${totalExp.toFixed(2)}</span>
      </div>
      ${expenses.length === 0 && incomes.length === 0 ? `
        <div class="placeholder" style="padding:20px;">该日暂无记录</div>
      ` : `
        ${expenses.map(e => renderItem(e, 'expense')).join('')}
        ${incomes.map(i => renderItem(i, 'income')).join('')}
        ${reim.length > 0 ? `<div class="hint-text" style="margin-top:8px;">另有 ${reim.length} 笔报销记录(详见报销专区)</div>` : ''}
      `}
    `;

    container.querySelectorAll('.today-item').forEach(item => {
      item.onclick = () => {
        const id = Number(item.dataset.id);
        const type = item.dataset.type;
        const store = type === 'expense' ? 'expenses' : 'incomes';
        const list = type === 'expense' ? expenses : incomes;
        const rec = list.find(r => r.id === id);
        if (rec) openEdit(rec, store, container);
      };
    });
  }

  function openEdit(rec, store, container) {
    let mask = document.getElementById('calEditMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'calEditMask';
      mask.className = 'modal-mask';
      document.body.appendChild(mask);
    }

    DB.all('categories').then(cats => {
      const typeCats = cats.filter(c => c.type === (store === 'expenses' ? 'expense' : 'income') && c.active).sort((a,b)=>a.sort-b.sort);

      mask.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <div class="modal-title">编辑记录</div>
            <button class="modal-close" id="calEditClose">×</button>
          </div>
          <div class="form-row" style="margin-bottom:10px;">
            <label>金额</label>
            <input type="number" step="0.01" class="input" id="calEditAmount" value="${rec.amount}">
          </div>
          <div class="form-row" style="margin-bottom:10px;">
            <label>分类</label>
            <select class="select" id="calEditCat">
              ${typeCats.map(c => `<option value="${c.id}" ${rec.category===c.id?'selected':''}>${c.icon} ${c.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-row" style="margin-bottom:10px;">
            <label>日期</label>
            <input type="date" class="input" id="calEditDate" value="${rec.date}">
          </div>
          <div class="form-row" style="margin-bottom:12px;">
            <label>备注</label>
            <textarea class="textarea" id="calEditNote" maxlength="200">${escapeHtml(rec.note || '')}</textarea>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-danger" style="flex:1;" id="calEditDelete">删除</button>
            <button class="btn" style="flex:2;" id="calEditSave">保存修改</button>
          </div>
        </div>
      `;
      mask.classList.add('show');

      mask.querySelector('#calEditClose').onclick = () => mask.classList.remove('show');
      mask.onclick = (e) => { if (e.target === mask) mask.classList.remove('show'); };

      mask.querySelector('#calEditSave').onclick = async () => {
        const amount = parseFloat(mask.querySelector('#calEditAmount').value);
        if (!amount || amount <= 0) { App.toast('金额无效'); return; }
        await DB.put(store, {
          ...rec,
          amount,
          category: mask.querySelector('#calEditCat').value,
          date: mask.querySelector('#calEditDate').value,
          note: mask.querySelector('#calEditNote').value.trim(),
          updatedAt: Date.now()
        });
        App.toast('已更新 ✓');
        mask.classList.remove('show');
        // 重新渲染整个日历视图(因为日期可能变了)
        const view = document.getElementById('statsView');
        render(view);
      };

      mask.querySelector('#calEditDelete').onclick = async () => {
        if (!confirm('确定删除该记录?')) return;
        await DB.delete(store, rec.id);
        App.toast('已删除');
        mask.classList.remove('show');
        const view = document.getElementById('statsView');
        render(view);
      };
    });
  }

  function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  return { render };
})();
window.StatsCalendar = StatsCalendar;
