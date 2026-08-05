// settings.js - 设置页
// 包含: 分类管理(增删改排序) / 预算设置 / 数据导出导入 / 主题切换

const Settings = (() => {
  let activeTab = 'categories'; // 'categories' | 'budget' | 'data' | 'appearance'

  async function init() {
    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="settings-tabs">
        <button class="settings-tab ${activeTab==='categories'?'active':''}" data-tab="categories">分类</button>
        <button class="settings-tab ${activeTab==='budget'?'active':''}" data-tab="budget">预算</button>
        <button class="settings-tab ${activeTab==='data'?'active':''}" data-tab="data">数据</button>
        <button class="settings-tab ${activeTab==='appearance'?'active':''}" data-tab="appearance">外观</button>
      </div>
      <div id="settingsContent"></div>
    `;

    main.querySelectorAll('.settings-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        main.querySelectorAll('.settings-tab').forEach(b =>
          b.classList.toggle('active', b.dataset.tab === activeTab));
        renderContent();
      });
    });

    renderContent();
  }

  async function renderContent() {
    const el = document.getElementById('settingsContent');
    if (activeTab === 'categories')    return renderCategories(el);
    if (activeTab === 'budget')        return renderBudget(el);
    if (activeTab === 'data')          return renderData(el);
    if (activeTab === 'appearance')    return renderAppearance(el);
  }

  // ============ 分类管理 ============
  async function renderCategories(container) {
    const cats = await DB.all('categories');
    const expenseCats = cats.filter(c => c.type === 'expense').sort((a,b) => a.sort - b.sort);
    const incomeCats  = cats.filter(c => c.type === 'income').sort((a,b) => a.sort - b.sort);

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>支出分类</h3>
          <button class="btn btn-sm" id="addExpenseCat">+ 新增</button>
        </div>
        <div id="expenseCatList" class="cat-list"></div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3>收入分类</h3>
          <button class="btn btn-sm" id="addIncomeCat">+ 新增</button>
        </div>
        <div id="incomeCatList" class="cat-list"></div>
      </div>
      <div class="card">
        <div class="hint-block">
          <strong>说明:</strong><br>
          · 停用分类不会删除历史记录,仅不在记账页显示<br>
          · 删除分类时,该分类下的历史记录会自动归入"其他"<br>
          · 长按上下箭头调整排序
        </div>
      </div>
    `;

    renderCatList('expenseCatList', expenseCats);
    renderCatList('incomeCatList', incomeCats);

    container.querySelector('#addExpenseCat').onclick = () => openCatEditor('expense');
    container.querySelector('#addIncomeCat').onclick  = () => openCatEditor('income');
  }

  function renderCatList(elId, list) {
    const el = document.getElementById(elId);
    el.innerHTML = list.map((c, i) => `
      <div class="cat-row" data-id="${c.id}">
        <div class="cat-row-icon" style="background:${c.color}20;color:${c.color};">${c.icon}</div>
        <div class="cat-row-info">
          <div class="cat-row-name">${c.name}</div>
          <div class="cat-row-status">
            <span class="badge ${c.active ? 'badge-active' : 'badge-inactive'}">${c.active ? '启用' : '停用'}</span>
            ${c.id.startsWith('c_') ? '<span class="badge badge-custom">自定义</span>' : ''}
          </div>
        </div>
        <div class="cat-row-actions">
          <button class="icon-btn" data-act="up" ${i===0?'disabled':''}>↑</button>
          <button class="icon-btn" data-act="down" ${i===list.length-1?'disabled':''}>↓</button>
          <button class="icon-btn" data-act="toggle">${c.active ? '🚫' : '✅'}</button>
          <button class="icon-btn" data-act="edit">✏️</button>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('.cat-row').forEach(row => {
      const id = row.dataset.id;
      row.querySelectorAll('.icon-btn').forEach(btn => {
        btn.onclick = async () => {
          const act = btn.dataset.act;
          const cat = list.find(c => c.id === id);
          if (act === 'up' || act === 'down') {
            await moveCategory(cat, act === 'up' ? -1 : 1, list);
          } else if (act === 'toggle') {
            cat.active = !cat.active;
            await DB.put('categories', cat);
          } else if (act === 'edit') {
            openCatEditor(cat.type, cat);
          }
          if (act !== 'edit') renderContent();
        };
      });
    });
  }

  async function moveCategory(cat, delta, list) {
    const idx = list.indexOf(cat);
    const newIdx = idx + delta;
    if (newIdx < 0 || newIdx >= list.length) return;
    const other = list[newIdx];
    const tmp = cat.sort;
    cat.sort = other.sort;
    other.sort = tmp;
    await DB.put('categories', cat);
    await DB.put('categories', other);
  }

  // 备选图标与颜色
  const ICON_CHOICES = ['🍚','🍜','🍕','☕','🧋','🚌','🚕','🚇','🛍️','👕','👟','💄','💡','📱','🏠','🌊','📚','✏️','🎓','💻','🎮','🎬','🎵','⚽','💊','🏥','🧴','🐶','🐱','🎁','📦','📥','💰','🧧','💵','💳','💼','🏆','other'];
  const COLOR_CHOICES = ['#FF9800','#FF5722','#F44336','#E91E63','#9C27B0','#673AB7','#3F51B5','#2196F3','#03A9F4','#00BCD4','#009688','#4CAF50','#8BC34A','#CDDC39','#FFC107','#FFEB3B','#795548','#607D8B','#9E9E9E'];

  function openCatEditor(type, existing) {
    let mask = document.getElementById('catEditorMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'catEditorMask';
      mask.className = 'modal-mask';
      document.body.appendChild(mask);
    }
    const cat = existing || { id: 'c_' + Date.now(), name: '', icon: '📦', color: '#607D8B', type, sort: 99, active: true };

    mask.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">${existing ? '编辑分类' : '新增分类'}</div>
          <button class="modal-close" id="catEditClose">×</button>
        </div>
        <div class="form-row" style="margin-bottom:12px;">
          <label>名称</label>
          <input type="text" class="input" id="catName" value="${escapeHtml(cat.name)}" maxlength="10" placeholder="如:零食">
        </div>
        <div class="form-row" style="margin-bottom:12px;">
          <label>图标</label>
          <div class="icon-picker" id="iconPicker">
            ${ICON_CHOICES.map(ic => `<button type="button" class="icon-choice ${ic===cat.icon?'selected':''}" data-icon="${ic}">${ic}</button>`).join('')}
          </div>
        </div>
        <div class="form-row" style="margin-bottom:16px;">
          <label>颜色</label>
          <div class="color-picker" id="colorPicker">
            ${COLOR_CHOICES.map(co => `<button type="button" class="color-choice ${co===cat.color?'selected':''}" data-color="${co}" style="background:${co}"></button>`).join('')}
          </div>
        </div>
        ${existing ? `<button class="btn btn-danger btn-block" id="catDelete" style="margin-bottom:8px;">删除该分类</button>` : ''}
        <button class="btn btn-block" id="catSave">保存</button>
      </div>
    `;
    mask.classList.add('show');

    let chosenIcon = cat.icon;
    let chosenColor = cat.color;

    mask.querySelector('#iconPicker').addEventListener('click', (e) => {
      const b = e.target.closest('.icon-choice');
      if (!b) return;
      chosenIcon = b.dataset.icon;
      mask.querySelectorAll('.icon-choice').forEach(x => x.classList.toggle('selected', x === b));
    });
    mask.querySelector('#colorPicker').addEventListener('click', (e) => {
      const b = e.target.closest('.color-choice');
      if (!b) return;
      chosenColor = b.dataset.color;
      mask.querySelectorAll('.color-choice').forEach(x => x.classList.toggle('selected', x === b));
    });

    mask.querySelector('#catEditClose').onclick = () => mask.classList.remove('show');
    mask.onclick = (e) => { if (e.target === mask) mask.classList.remove('show'); };

    mask.querySelector('#catSave').onclick = async () => {
      const name = mask.querySelector('#catName').value.trim();
      if (!name) { App.toast('请输入分类名称'); return; }
      cat.name = name;
      cat.icon = chosenIcon;
      cat.color = chosenColor;
      await DB.put('categories', cat);
      App.toast('已保存 ✓');
      mask.classList.remove('show');
      renderContent();
    };

    if (existing) {
      mask.querySelector('#catDelete').onclick = async () => {
        if (!confirm(`确定删除分类"${cat.name}"?\n该分类下的历史记录将归入"其他"。`)) return;
        // 把历史记录迁移到 other
        const allExp = await DB.all('expenses');
        const allInc = await DB.all('incomes');
        const targetId = cat.type === 'expense' ? 'other' : 'other_in';
        for (const r of allExp) {
          if (r.category === cat.id) { r.category = targetId; await DB.put('expenses', r); }
        }
        for (const r of allInc) {
          if (r.category === cat.id) { r.category = targetId; await DB.put('incomes', r); }
        }
        await DB.delete('categories', cat.id);
        App.toast('已删除并迁移记录');
        mask.classList.remove('show');
        renderContent();
      };
    }
  }

  // ============ 预算设置 ============
  async function renderBudget(container) {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const budget = await DB.get('budgets', ym) || { month: ym, totalBudget: 0, categoryBudgets: {} };

    const cats = (await DB.all('categories')).filter(c => c.type === 'expense' && c.active).sort((a,b) => a.sort - b.sort);

    // 当月已支出(按分类汇总)
    const expenses = await DB.queryByDateRange('expenses', `${ym}-01`, `${ym}-31`);
    const spentByCat = {};
    let totalSpent = 0;
    expenses.forEach(e => {
      spentByCat[e.category] = (spentByCat[e.category] || 0) + Number(e.amount);
      totalSpent += Number(e.amount);
    });

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>${now.getFullYear()}年${now.getMonth()+1}月预算</h3>
        </div>
        <div class="form-row" style="margin-bottom:16px;">
          <label>总预算 (¥)</label>
          <input type="number" step="0.01" min="0" class="input" id="totalBudget" value="${budget.totalBudget || ''}" placeholder="如 2000">
          <div class="hint-text">本月已支出 <strong>¥${totalSpent.toFixed(2)}</strong></div>
        </div>

        <label style="font-size:13px;color:var(--text-secondary);margin-bottom:8px;display:block;">分类预算(可选,留空表示不限)</label>
        <div id="catBudgetList">
          ${cats.map(c => {
            const cb = budget.categoryBudgets?.[c.id] || '';
            const spent = spentByCat[c.id] || 0;
            return `
              <div class="cat-budget-row">
                <div class="cat-budget-icon" style="background:${c.color}20;color:${c.color};">${c.icon}</div>
                <div class="cat-budget-info">
                  <div>${c.name}</div>
                  <div class="hint-text">已花 ¥${spent.toFixed(2)}</div>
                </div>
                <input type="number" step="0.01" min="0" class="input cat-budget-input" data-id="${c.id}" value="${cb}" placeholder="不限">
              </div>
            `;
          }).join('')}
        </div>

        <button class="btn btn-block" id="saveBudget" style="margin-top:16px;">保存预算</button>
      </div>

      <div class="card">
        <h3 style="margin-bottom:8px;">下个月预算</h3>
        <div class="hint-text">每月1号会自动创建当月预算,默认继承上月设置。</div>
      </div>
    `;

    container.querySelector('#saveBudget').onclick = async () => {
      const total = parseFloat(container.querySelector('#totalBudget').value) || 0;
      const categoryBudgets = {};
      container.querySelectorAll('.cat-budget-input').forEach(inp => {
        const v = parseFloat(inp.value);
        if (v > 0) categoryBudgets[inp.dataset.id] = v;
      });
      await DB.put('budgets', { month: ym, totalBudget: total, categoryBudgets });
      App.toast('预算已保存 ✓');
    };
  }

  // ============ 数据导出/导入 ============
  async function renderData(container) {
    const expCount = (await DB.all('expenses')).length;
    const incCount = (await DB.all('incomes')).length;
    const reimCount = (await DB.all('reimbursements')).length;
    const attCount = (await DB.all('reim_attachments')).length;

    container.innerHTML = `
      <div class="card">
        <h3 style="margin-bottom:8px;">本地数据统计</h3>
        <div class="data-stats">
          <div class="data-stat-item"><div class="num">${expCount}</div><div class="lbl">支出记录</div></div>
          <div class="data-stat-item"><div class="num">${incCount}</div><div class="lbl">收入记录</div></div>
          <div class="data-stat-item"><div class="num">${reimCount}</div><div class="lbl">报销记录</div></div>
          <div class="data-stat-item"><div class="num">${attCount}</div><div class="lbl">图片附件</div></div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:12px;">导出</h3>
        <button class="btn btn-block" id="exportCSV" style="margin-bottom:8px;">📥 导出 CSV (Excel 可打开)</button>
        <button class="btn btn-block btn-outline" id="exportJSON" style="margin-bottom:8px;">💾 导出 JSON 完整备份</button>
        <div class="hint-text">CSV 适合在电脑上用 Excel 整理;JSON 备份可用于日后恢复全部数据(含分类/预算)。</div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:12px;">导入</h3>
        <input type="file" id="importFile" accept=".json" style="display:none;">
        <button class="btn btn-block btn-outline" id="importBtn">📤 从 JSON 备份恢复</button>
        <div class="hint-text" style="color:var(--warning);margin-top:8px;">⚠️ 导入会覆盖当前所有数据,请谨慎操作</div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:12px;">清空数据</h3>
        <button class="btn btn-block btn-danger" id="clearData">🗑️ 清空全部数据</button>
        <div class="hint-text" style="color:var(--danger);margin-top:8px;">⚠️ 不可恢复,建议先导出备份</div>
      </div>
    `;

    container.querySelector('#exportCSV').onclick = exportCSV;
    container.querySelector('#exportJSON').onclick = exportJSON;

    container.querySelector('#importBtn').onclick = () => container.querySelector('#importFile').click();
    container.querySelector('#importFile').onchange = importJSON;

    container.querySelector('#clearData').onclick = async () => {
      if (!confirm('确定清空全部数据?此操作不可恢复!')) return;
      if (!confirm('再次确认:所有支出/收入/报销记录将被永久删除!')) return;
      await DB.clear('expenses');
      await DB.clear('incomes');
      await DB.clear('reimbursements');
      await DB.clear('reim_attachments');
      await DB.clear('budgets');
      await DB.clear('categories');
      // 恢复默认分类,避免清空后首页无法记账
      await DB.reseedDefaultCategories();
      App.toast('已清空全部数据');
      renderContent();
    };
  }

  async function exportCSV() {
    const cats = await DB.all('categories');
    const catMap = {};
    cats.forEach(c => catMap[c.id] = c.name);

    const expenses = (await DB.all('expenses')).sort((a,b) => a.date.localeCompare(b.date));
    const incomes  = (await DB.all('incomes')).sort((a,b) => a.date.localeCompare(b.date));
    const reims    = (await DB.all('reimbursements')).sort((a,b) => a.date.localeCompare(b.date));

    const rows = [];
    rows.push(['类型','日期','时间','金额','分类','备注','状态']);
    expenses.forEach(e => rows.push(['支出', e.date, e.time||'', e.amount, catMap[e.category]||'未知', e.note||'', '']));
    incomes.forEach(i => rows.push(['收入', i.date, i.time||'', i.amount, catMap[i.category]||'未知', i.note||'', '']));
    reims.forEach(r => rows.push(['报销', r.date, '', r.amount, r.category||'', r.description||'', r.status||'']));

    // BOM 让 Excel 正确识别 UTF-8
    const csv = '\ufeff' + rows.map(r => r.map(c => {
      const s = String(c);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
    }).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `记账导出_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    App.toast('CSV 已导出 ✓');
  }

  async function exportJSON() {
    // 图片附件的 Blob 需转成 Base64 才能序列化
    const attachments = await DB.all('reim_attachments');
    const attachmentsB64 = [];
    for (const att of attachments) {
      const b64 = await blobToBase64(att.blob);
      attachmentsB64.push({
        id: att.id,
        mimeType: att.mimeType,
        size: att.size,
        createdAt: att.createdAt,
        dataURL: b64
      });
    }

    const data = {
      exportedAt: new Date().toISOString(),
      version: 2,
      expenses: await DB.all('expenses'),
      incomes: await DB.all('incomes'),
      reimbursements: await DB.all('reimbursements'),
      budgets: await DB.all('budgets'),
      categories: await DB.all('categories'),
      reim_attachments: attachmentsB64
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `记账备份_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    App.toast('JSON 备份已导出 ✓');
  }

  // Blob → Base64 DataURL
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Blob 读取失败'));
      reader.readAsDataURL(blob);
    });
  }

  // Base64 DataURL → Blob
  function base64ToBlob(dataURL) {
    const [meta, base64] = dataURL.split(',');
    const mime = (meta.match(/:(.*?);/) || [, 'image/jpeg'])[1];
    const bytes = atob(base64);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function importJSON(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm('导入将覆盖当前所有数据,确定继续?')) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.expenses || !data.categories) {
        App.toast('文件格式不正确');
        return;
      }

      // 阶段 1:先解析所有附件 Base64 → Blob,全部成功后再清空写入
      // 避免解析失败导致旧数据已清空而新数据未写入
      const parsedAttachments = [];
      for (const att of (data.reim_attachments || [])) {
        const blob = base64ToBlob(att.dataURL);
        parsedAttachments.push({
          id: att.id,
          blob,
          mimeType: att.mimeType,
          size: att.size,
          createdAt: att.createdAt
        });
      }

      // 阶段 2:清空所有表
      await DB.clear('expenses');
      await DB.clear('incomes');
      await DB.clear('reimbursements');
      await DB.clear('budgets');
      await DB.clear('categories');
      await DB.clear('reim_attachments');

      // 阶段 3:写入新数据
      for (const r of data.expenses) await DB.put('expenses', r);
      for (const r of (data.incomes||[])) await DB.put('incomes', r);
      for (const r of (data.reimbursements||[])) await DB.put('reimbursements', r);
      for (const r of (data.budgets||[])) await DB.put('budgets', r);
      for (const r of (data.categories||[])) await DB.put('categories', r);
      for (const att of parsedAttachments) await DB.put('reim_attachments', att);

      App.toast('数据已恢复 ✓');
      renderContent();
    } catch (err) {
      App.toast('导入失败: ' + err.message);
    }
    // 清空 input value 以便再次选择同一文件触发 onchange
    e.target.value = '';
  }

  // ============ 外观 ============
  async function renderAppearance(container) {
    const theme = localStorage.getItem('theme') || 'light';
    container.innerHTML = `
      <div class="card">
        <h3 style="margin-bottom:12px;">主题</h3>
        <div class="theme-options">
          <button class="theme-option ${theme==='light'?'active':''}" data-theme="light">
            <span class="theme-preview light"></span>
            <span>浅色</span>
          </button>
          <button class="theme-option ${theme==='dark'?'active':''}" data-theme="dark">
            <span class="theme-preview dark"></span>
            <span>深色</span>
          </button>
        </div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:8px;">关于</h3>
        <div class="hint-block">
          <strong>Money Record 记账</strong><br>
          版本: 1.0.0<br>
          类型: 纯本地 PWA 应用<br>
          数据存储: IndexedDB(浏览器本地)<br>
          适配: vivo Y500 / Android<br>
          <br>
          所有数据均保存在手机本地,不会上传任何服务器。
        </div>
      </div>
    `;

    container.querySelectorAll('.theme-option').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.theme;
        localStorage.setItem('theme', t);
        applyTheme(t);
        container.querySelectorAll('.theme-option').forEach(b =>
          b.classList.toggle('active', b === btn));
        App.toast(t === 'dark' ? '已切换深色模式' : '已切换浅色模式');
      };
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#1E1E1E' : '#4CAF50';
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  return {
    init,
    applyThemeOnLoad: () => applyTheme(localStorage.getItem('theme') || 'light')
  };
})();
window.Settings = Settings;
