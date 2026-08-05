// stats-list.js - 统计-明细视图(Phase 2 实现)
// 列出每笔记录,支持点击编辑

const StatsList = (() => {
  let filterCategory = '';
  let filterStart = '';
  let filterEnd = '';
  let keyword = '';
  let records = [];
  let categories = [];

  async function render(container) {
    categories = await DB.all('categories');
    const catMap = {};
    categories.forEach(c => catMap[c.id] = c);

    // 默认筛选:本月
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (!filterStart) filterStart = `${ym}-01`;
    if (!filterEnd) filterEnd = `${ym}-31`;

    container.innerHTML = `
      <div style="margin-bottom:10px;">
        <input type="text" class="input" id="slKeyword" placeholder="搜索备注…" value="${escapeHtml(keyword)}">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:10px;">
        <input type="date" class="input" id="slStart" value="${filterStart}">
        <input type="date" class="input" id="slEnd" value="${filterEnd}">
        <select class="select" id="slCat">
          <option value="">全部分类</option>
          <optgroup label="支出">
            ${categories.filter(c => c.type === 'expense').sort((a,b)=>a.sort-b.sort).map(c =>
              `<option value="${c.id}" ${filterCategory===c.id?'selected':''}>${c.icon} ${c.name}</option>`
            ).join('')}
          </optgroup>
          <optgroup label="收入">
            ${categories.filter(c => c.type === 'income').sort((a,b)=>a.sort-b.sort).map(c =>
              `<option value="${c.id}" ${filterCategory===c.id?'selected':''}>${c.icon} ${c.name}</option>`
            ).join('')}
          </optgroup>
        </select>
      </div>
      <div id="slList"></div>
    `;

    container.querySelector('#slKeyword').addEventListener('input', (e) => {
      keyword = e.target.value;
      renderList(container, catMap);
    });
    container.querySelector('#slStart').addEventListener('change', (e) => {
      filterStart = e.target.value;
      renderList(container, catMap);
    });
    container.querySelector('#slEnd').addEventListener('change', (e) => {
      filterEnd = e.target.value;
      renderList(container, catMap);
    });
    container.querySelector('#slCat').addEventListener('change', (e) => {
      filterCategory = e.target.value;
      renderList(container, catMap);
    });

    await renderList(container, catMap);
  }

  async function renderList(container, catMap) {
    const el = container.querySelector('#slList');
    const start = filterStart || '1970-01-01';
    const end = filterEnd || '9999-12-31';
    // 同时查询支出和收入
    const expenses = (await DB.queryByDateRange('expenses', start, end)).map(r => ({ ...r, _type: 'expense' }));
    const incomes  = (await DB.queryByDateRange('incomes',  start, end)).map(r => ({ ...r, _type: 'income'  }));
    let list = [...expenses, ...incomes];
    if (filterCategory) list = list.filter(r => r.category === filterCategory);
    if (keyword.trim()) list = list.filter(r => (r.note || '').toLowerCase().includes(keyword.trim().toLowerCase()));
    list.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time || '').localeCompare(a.time || '');
    });

    records = list;

    if (list.length === 0) {
      el.innerHTML = `<div class="placeholder">没有符合条件的记录</div>`;
      return;
    }

    const totalExp = list.filter(r => r._type === 'expense').reduce((s, r) => s + Number(r.amount), 0);
    const totalInc = list.filter(r => r._type === 'income').reduce((s, r) => s + Number(r.amount), 0);
    el.innerHTML = `
      <div class="today-list-title" style="margin-bottom:8px;">
        <span>共 ${list.length} 笔</span>
        <span>支出 ¥${totalExp.toFixed(2)} · 收入 ¥${totalInc.toFixed(2)}</span>
      </div>
      ${list.map(r => {
        const cat = catMap[r.category] || { icon:'❓', color:'#999', name:'未知' };
        const type = r._type;
        return `
          <div class="today-item" data-id="${r.id}" data-type="${type}" style="cursor:pointer;">
            <div class="icon" style="background:${cat.color}20;color:${cat.color};">${cat.icon}</div>
            <div class="info">
              <div class="name">${cat.name} · ${r.date}${r.time ? ' ' + r.time.slice(0,5) : ''}</div>
              ${r.note ? `<div class="note">${escapeHtml(r.note)}</div>` : ''}
            </div>
            <div class="amount ${type}">${type==='expense'?'-':'+'}¥${Number(r.amount).toFixed(2)}</div>
          </div>
        `;
      }).join('')}
    `;

    el.querySelectorAll('.today-item').forEach(item => {
      item.addEventListener('click', () => {
        const id = Number(item.dataset.id);
        const type = item.dataset.type;
        const rec = records.find(r => r.id === id && r._type === type);
        if (rec) openEdit(rec, container);
      });
    });
  }

  function openEdit(rec, container) {
    // 用 modal 编辑
    let mask = document.getElementById('editMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'editMask';
      mask.className = 'modal-mask';
      document.body.appendChild(mask);
    }
    // 根据记录类型选择 store 和分类列表
    const type = rec._type || 'expense';
    const store = type === 'expense' ? 'expenses' : 'incomes';
    const typeCats = categories.filter(c => c.type === type && c.active).sort((a,b)=>a.sort-b.sort);

    mask.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">编辑${type==='expense'?'支出':'收入'}记录</div>
          <button class="modal-close" id="editClose">×</button>
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>金额</label>
          <input type="number" step="0.01" class="input" id="editAmount" value="${rec.amount}">
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>分类</label>
          <select class="select" id="editCat">
            ${typeCats.map(c => `<option value="${c.id}" ${rec.category===c.id?'selected':''}>${c.icon} ${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>日期</label>
          <input type="date" class="input" id="editDate" value="${rec.date}">
        </div>
        <div class="form-row" style="margin-bottom:12px;">
          <label>备注</label>
          <textarea class="textarea" id="editNote" maxlength="200">${escapeHtml(rec.note || '')}</textarea>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-danger" style="flex:1;" id="editDelete">删除</button>
          <button class="btn" style="flex:2;" id="editSave">保存修改</button>
        </div>
      </div>
    `;
    mask.classList.add('show');

    mask.querySelector('#editClose').onclick = () => mask.classList.remove('show');
    mask.onclick = (e) => { if (e.target === mask) mask.classList.remove('show'); };

    mask.querySelector('#editSave').onclick = async () => {
      const amount = parseFloat(mask.querySelector('#editAmount').value);
      if (!amount || amount <= 0) { App.toast('金额无效'); return; }
      // 去掉前端临时字段 _type 再写回 DB
      const { _type, ...data } = rec;
      await DB.put(store, {
        ...data,
        amount,
        category: mask.querySelector('#editCat').value,
        date: mask.querySelector('#editDate').value,
        note: mask.querySelector('#editNote').value.trim(),
        updatedAt: Date.now()
      });
      App.toast('已更新 ✓');
      mask.classList.remove('show');
      render(container);
    };

    mask.querySelector('#editDelete').onclick = async () => {
      if (!confirm('确定删除该记录?此操作不可撤销。')) return;
      await DB.delete(store, rec.id);
      App.toast('已删除');
      mask.classList.remove('show');
      render(container);
    };
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  return { render };
})();
window.StatsList = StatsList;
