// home.js - 首页记账(支出默认,含高级选项)
// 依赖: window.DB, window.App.toast

const Home = (() => {
  let amount = '';          // 当前输入金额(字符串便于编辑)
  let selectedCategory = null;
  let categories = [];      // 当前类型分类(expense/income)
  let mode = 'expense';     // 'expense' | 'income'
  let advancedOpen = false;
  let customDate = '';      // YYYY-MM-DD,空表示今天
  let note = '';

  const todayStr = () => {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  };

  async function loadCategories() {
    const all = await DB.all('categories');
    categories = all.filter(c => c.type === mode && c.active)
                    .sort((a, b) => a.sort - b.sort);
    // 默认选第一个
    if (!selectedCategory || !categories.find(c => c.id === selectedCategory.id)) {
      selectedCategory = categories[0] || null;
    }
  }

  function render() {
    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="budget-card" id="budgetCard"></div>

      <div class="amount-input-area">
        <div class="amount-display ${amount ? '' : 'empty'}" id="amountDisplay">
          ${amount
            ? `<span class="currency">¥</span>${amount}`
            : '输入金额'}
        </div>
        <div class="amount-keypad" id="keypad"></div>
      </div>

      <div class="advanced-toggle ${advancedOpen ? 'open' : ''}" id="advToggle">
        <span>${advancedOpen ? '收起' : '高级'}选项</span>
        <span class="arrow">▼</span>
      </div>
      <div class="advanced-panel ${advancedOpen ? 'open' : ''}" id="advPanel">
        <div class="form-row">
          <label>日期(留空为今天)</label>
          <input type="date" class="input" id="dateInput" value="${customDate}" max="${todayStr()}">
        </div>
        <div class="form-row">
          <label>备注(可选,最多200字)</label>
          <textarea class="textarea" id="noteInput" maxlength="200" placeholder="补充说明...">${note}</textarea>
        </div>
      </div>

      <div class="category-section">
        <div class="category-section-title">
          ${mode === 'expense' ? '选择支出分类' : '选择收入分类'}
        </div>
        <div class="category-grid" id="categoryGrid"></div>
      </div>

      <button class="btn btn-block" id="saveBtn" style="margin-bottom:12px;">保存</button>

      <div class="today-list" id="todayList"></div>
    `;

    renderBudgetCard();
    renderKeypad();
    renderCategories();
    renderTodayList();
    bindEvents();
  }

  async function renderBudgetCard() {
    const el = document.getElementById('budgetCard');
    if (!el) return;

    // 当月支出汇总
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const start = `${ym}-01`;
    const end = `${ym}-31`;
    const expenses = await DB.queryByDateRange('expenses', start, end);
    const totalSpent = expenses.reduce((s, e) => s + Number(e.amount), 0);

    // 预算
    const budget = await DB.get('budgets', ym);
    const budgetTotal = budget ? Number(budget.totalBudget || 0) : 0;
    const pct = budgetTotal > 0 ? (totalSpent / budgetTotal * 100) : 0;
    const over = pct >= 90;
    const remain = budgetTotal - totalSpent;

    if (mode === 'expense') {
      el.innerHTML = `
        <div class="budget-row">
          <span class="budget-label">${now.getMonth() + 1}月已支出</span>
          ${budgetTotal > 0 ? `<span class="budget-label">${pct.toFixed(0)}%</span>` : ''}
        </div>
        <div class="budget-amount">¥${totalSpent.toFixed(2)}<span class="unit">${budgetTotal > 0 ? `/ ¥${budgetTotal.toFixed(2)}` : ''}</span></div>
        ${budgetTotal > 0 ? `
          <div class="budget-bar"><div class="budget-bar-fill ${over ? 'over' : ''}" style="width:${Math.min(pct, 100)}%"></div></div>
          <div class="budget-hint">${over && pct >= 100
            ? `已超支 ¥${Math.abs(remain).toFixed(2)}`
            : `剩余预算 ¥${remain.toFixed(2)}`}</div>
        ` : `
          <div class="budget-hint">未设置预算 · 可在"我的"中配置</div>
        `}
      `;
    } else {
      const incomes = await DB.queryByDateRange('incomes', start, end);
      const totalIn = incomes.reduce((s, i) => s + Number(i.amount), 0);
      el.innerHTML = `
        <div class="budget-row"><span class="budget-label">${now.getMonth() + 1}月收入</span></div>
        <div class="budget-amount">¥${totalIn.toFixed(2)}</div>
        <div class="budget-hint">收入不计入预算统计</div>
      `;
    }
  }

  function renderKeypad() {
    const keys = ['1','2','3','4','5','6','7','8','9','.','0','⌫'];
    const el = document.getElementById('keypad');
    el.innerHTML = keys.map(k => {
      let cls = 'keypad-btn';
      if (k === '⌫') cls += ' fn fn-del';
      else if (k === '.') cls += ' fn';
      return `<button class="${cls}" data-key="${k}">${k}</button>`;
    }).join('');
  }

  function renderCategories() {
    const el = document.getElementById('categoryGrid');
    el.innerHTML = categories.map(c => `
      <div class="category-item ${selectedCategory && selectedCategory.id === c.id ? 'selected' : ''}"
           data-id="${c.id}">
        <div class="category-icon" style="background:${c.color}20;color:${c.color};">${c.icon}</div>
        <div class="category-name">${c.name}</div>
      </div>
    `).join('');
  }

  async function renderTodayList() {
    const el = document.getElementById('todayList');
    const today = todayStr();
    const expenses = (await DB.queryByDateRange('expenses', today, today))
      .sort((a, b) => (b.time || '').localeCompare(a.time || ''));
    const incomes = (await DB.queryByDateRange('incomes', today, today))
      .sort((a, b) => (b.time || '').localeCompare(a.time || ''));

    if (expenses.length === 0 && incomes.length === 0) {
      el.innerHTML = `
        <div class="today-list-title"><span>今日记录</span><span>0 笔</span></div>
        <div class="placeholder" style="padding:20px;">今天还没有记账</div>
      `;
      return;
    }

    const allCats = await DB.all('categories');
    const catMap = {};
    allCats.forEach(c => catMap[c.id] = c);

    const renderItem = (item, type) => {
      const cat = catMap[item.category] || { icon: '❓', color: '#999', name: '未知' };
      return `
        <div class="today-item">
          <div class="icon" style="background:${cat.color}20;color:${cat.color};">${cat.icon}</div>
          <div class="info">
            <div class="name">${cat.name}</div>
            ${item.note ? `<div class="note">${escapeHtml(item.note)}</div>` : ''}
          </div>
          <div class="amount ${type}">${type === 'expense' ? '-' : '+'}¥${Number(item.amount).toFixed(2)}</div>
        </div>
      `;
    };

    el.innerHTML = `
      <div class="today-list-title">
        <span>今日记录</span>
        <span>${expenses.length + incomes.length} 笔</span>
      </div>
      ${expenses.map(e => renderItem(e, 'expense')).join('')}
      ${incomes.map(i => renderItem(i, 'income')).join('')}
    `;
  }

  function bindEvents() {
    // 键盘
    document.getElementById('keypad').addEventListener('click', (e) => {
      const btn = e.target.closest('.keypad-btn');
      if (!btn) return;
      const k = btn.dataset.key;
      onKey(k);
    });

    // 高级选项切换
    document.getElementById('advToggle').addEventListener('click', () => {
      advancedOpen = !advancedOpen;
      // 保留已输入值
      const dateEl = document.getElementById('dateInput');
      const noteEl = document.getElementById('noteInput');
      if (dateEl) customDate = dateEl.value;
      if (noteEl) note = noteEl.value;
      render();
    });

    // 分类选择
    document.getElementById('categoryGrid').addEventListener('click', (e) => {
      const item = e.target.closest('.category-item');
      if (!item) return;
      const id = item.dataset.id;
      selectedCategory = categories.find(c => c.id === id);
      renderCategories();
    });

    // 保存
    document.getElementById('saveBtn').addEventListener('click', save);

    // 切换收入/支出浮动按钮
    if (!document.getElementById('fabIncome')) {
      const fab = document.createElement('button');
      fab.id = 'fabIncome';
      fab.className = 'fab-income';
      fab.title = '切换收入/支出';
      fab.textContent = mode === 'expense' ? '➕' : '➖';
      fab.onclick = toggleMode;
      document.body.appendChild(fab);
    } else {
      const fab = document.getElementById('fabIncome');
      fab.textContent = mode === 'expense' ? '➕' : '➖';
      fab.onclick = toggleMode;
    }
  }

  function onKey(k) {
    if (k === '⌫') {
      amount = amount.slice(0, -1);
    } else if (k === '.') {
      // 金额为空时不允许以小数点开头,避免显示 "¥."
      if (!amount || amount.includes('.')) return;
      amount += '.';
    } else {
      // 限制:整数部分最多8位,小数部分最多2位
      const parts = amount.split('.');
      if (parts.length === 2) {
        if (parts[1].length >= 2) return;
      } else {
        if (parts[0].length >= 8) return;
      }
      // 防止前导零
      if (amount === '0' && k !== '.') amount = k;
      else amount += k;
    }
    // 实时更新显示
    const disp = document.getElementById('amountDisplay');
    if (amount) {
      disp.className = 'amount-display';
      disp.innerHTML = `<span class="currency">¥</span>${amount}`;
    } else {
      disp.className = 'amount-display empty';
      disp.textContent = '输入金额';
    }
  }

  function toggleMode() {
    // 保留输入值再切换
    captureAdvancedInputs();
    mode = mode === 'expense' ? 'income' : 'expense';
    selectedCategory = null;
    loadCategories().then(() => {
      render();
      App.toast(`已切换到${mode === 'expense' ? '支出' : '收入'}记账`);
    });
  }

  function captureAdvancedInputs() {
    const dateEl = document.getElementById('dateInput');
    const noteEl = document.getElementById('noteInput');
    if (dateEl) customDate = dateEl.value;
    if (noteEl) note = noteEl.value;
  }

  async function save() {
    captureAdvancedInputs();

    const num = parseFloat(amount);
    if (!num || num <= 0) {
      App.toast('请输入有效金额');
      return;
    }
    if (!selectedCategory) {
      App.toast('请选择分类');
      return;
    }

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
    const date = customDate || todayStr();

    const record = {
      amount: num,
      category: selectedCategory.id,
      date,
      time,
      note: note.trim(),
      createdAt: now.getTime()
    };

    const store = mode === 'expense' ? 'expenses' : 'incomes';
    await DB.add(store, record);

    App.toast(mode === 'expense' ? '已记账 ✓' : '已记录收入 ✓');

    // 重置(保留分类选择,提升连续记账效率)
    amount = '';
    note = '';
    customDate = '';
    advancedOpen = false;
    render();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  // 外部接口
  return {
    init: async () => {
      await loadCategories();
      render();
    },
    refresh: () => {
      // 从其他页面返回时刷新今日列表
      if (document.getElementById('todayList')) {
        render();
      }
    }
  };
})();

window.Home = Home;
