// reimbursement.js - 报销专区
// 三状态: 待报销(pending) → 已提交(submitted) → 已到账(received)
// 独立于支出统计,支持状态流转、编辑、删除、图片附件

const Reimbursement = (() => {
  let filterStatus = 'all'; // 'all' | 'pending' | 'submitted' | 'received'

  async function init() {
    // 路由进入报销页时,清理可能残留的图片查看器(避免跨路由 Object URL 泄露)
    const viewer = document.getElementById('imgViewerMask');
    if (viewer) {
      const img = viewer.querySelector('img');
      if (img && img.src && img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
      viewer.classList.remove('show');
    }
    await render();
  }

  async function render() {
    const main = document.getElementById('main');
    // 重渲染前释放所有列表缩略图的 Object URL,避免 Blob 内存累积
    main.querySelectorAll('img[src^="blob:"]').forEach(img => {
      URL.revokeObjectURL(img.src);
    });
    const all = await DB.all('reimbursements');

    const pending = all.filter(r => r.status === 'pending');
    const submitted = all.filter(r => r.status === 'submitted');
    const received = all.filter(r => r.status === 'received');

    const sumAmount = list => list.reduce((s, r) => s + Number(r.amount || 0), 0);

    main.innerHTML = `
      <div class="reim-summary">
        <div class="reim-summary-item pending" data-status="pending">
          <div class="num">¥${sumAmount(pending).toFixed(0)}</div>
          <div class="lbl">待报销 ${pending.length}笔</div>
        </div>
        <div class="reim-summary-item submitted" data-status="submitted">
          <div class="num">¥${sumAmount(submitted).toFixed(0)}</div>
          <div class="lbl">已提交 ${submitted.length}笔</div>
        </div>
        <div class="reim-summary-item received" data-status="received">
          <div class="num">¥${sumAmount(received).toFixed(0)}</div>
          <div class="lbl">已到账 ${received.length}笔</div>
        </div>
      </div>

      <button class="btn btn-block" id="addReim" style="margin-bottom:12px;">+ 新增报销项</button>

      <div class="stats-view-tabs">
        <button class="stats-view-tab ${filterStatus==='all'?'active':''}" data-status="all">全部 ${all.length}</button>
        <button class="stats-view-tab ${filterStatus==='pending'?'active':''}" data-status="pending">待报销 ${pending.length}</button>
        <button class="stats-view-tab ${filterStatus==='submitted'?'active':''}" data-status="submitted">已提交 ${submitted.length}</button>
        <button class="stats-view-tab ${filterStatus==='received'?'active':''}" data-status="received">已到账 ${received.length}</button>
      </div>

      <div id="reimList"></div>

      <div class="card" style="margin-top:12px;">
        <div class="hint-block">
          <strong>报销专区说明</strong><br>
          · 报销记录独立存储,不计入支出统计<br>
          · 适合记录学校/单位可报销的费用(如出差、采购)<br>
          · 报销周期长时,可清晰追踪每笔进度<br>
          · 状态流转: 待报销 → 已提交 → 已到账<br>
          · 支持添加图片附件(发票/收据照片),完全本地存储
        </div>
      </div>
    `;

    main.querySelector('#addReim').onclick = () => openEditor();

    main.querySelectorAll('.reim-summary-item').forEach(item => {
      item.onclick = () => {
        filterStatus = item.dataset.status;
        render();
      };
    });
    main.querySelectorAll('.stats-view-tab').forEach(btn => {
      btn.onclick = () => {
        filterStatus = btn.dataset.status;
        render();
      };
    });

    await renderList(main.querySelector('#reimList'), all);
  }

  async function renderList(container, all) {
    let list = all;
    if (filterStatus !== 'all') list = all.filter(r => r.status === filterStatus);
    list.sort((a, b) => {
      const order = { pending: 0, submitted: 1, received: 2 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return (b.date || '').localeCompare(a.date || '');
    });

    if (list.length === 0) {
      container.innerHTML = `<div class="placeholder">暂无报销记录</div>`;
      return;
    }

    const statusText = { pending: '待报销', submitted: '已提交', received: '已到账' };

    container.innerHTML = list.map(r => {
      const attCount = (r.attachmentIds || []).length;
      return `
        <div class="reim-item" data-id="${r.id}">
          <div class="reim-header">
            <div>
              <div class="reim-title">${escapeHtml(r.description || r.category || '报销项')}</div>
              <div class="reim-meta">
                ${r.date} ·
                <span class="reim-status-badge ${r.status}">${statusText[r.status] || '未知'}</span>
                ${r.receivedDate ? ` · 到账 ${r.receivedDate}` : ''}
                ${attCount > 0 ? ` · 📎${attCount}` : ''}
              </div>
            </div>
            <div class="reim-amount">¥${Number(r.amount || 0).toFixed(2)}</div>
          </div>
          ${r.note ? `<div class="reim-meta" style="margin-top:4px;">📝 ${escapeHtml(r.note)}</div>` : ''}
          ${attCount > 0 ? `<div class="reim-thumbs" data-id="${r.id}"></div>` : ''}
          <div class="reim-actions">
            ${r.status === 'pending' ? `
              <button class="btn" data-act="advance" data-to="submitted">📤 提交报销</button>
              <button class="btn btn-outline" data-act="edit">✏️ 编辑</button>
              <button class="btn btn-danger" data-act="delete">🗑️</button>
            ` : ''}
            ${r.status === 'submitted' ? `
              <button class="btn" data-act="advance" data-to="received">✅ 标记到账</button>
              <button class="btn btn-outline" data-act="back" data-to="pending">↩️ 退回</button>
              <button class="btn btn-outline" data-act="edit">✏️</button>
            ` : ''}
            ${r.status === 'received' ? `
              <button class="btn btn-outline" data-act="edit">✏️ 编辑</button>
              <button class="btn btn-danger" data-act="delete">🗑️ 删除</button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    // 异步加载缩略图
    for (const r of list) {
      if ((r.attachmentIds || []).length > 0) {
        const thumbContainer = container.querySelector(`.reim-thumbs[data-id="${r.id}"]`);
        if (thumbContainer) await renderThumbnails(thumbContainer, r.attachmentIds, r.id);
      }
    }

    container.querySelectorAll('.reim-item').forEach(item => {
      const id = Number(item.dataset.id);
      item.querySelectorAll('[data-act]').forEach(btn => {
        btn.onclick = async () => {
          const act = btn.dataset.act;
          const rec = list.find(r => r.id === id);
          if (!rec) return;

          if (act === 'advance') {
            rec.status = btn.dataset.to;
            if (rec.status === 'submitted') rec.submittedDate = todayStr();
            if (rec.status === 'received') rec.receivedDate = todayStr();
            await DB.put('reimbursements', rec);
            App.toast(rec.status === 'submitted' ? '已标记为已提交' : '已标记为已到账 ✓');
            render();
          } else if (act === 'back') {
            rec.status = btn.dataset.to;
            delete rec.submittedDate;
            delete rec.receivedDate;  // 防御性清理:退回时一并清收到日期
            await DB.put('reimbursements', rec);
            App.toast('已退回到待报销');
            render();
          } else if (act === 'edit') {
            openEditor(rec);
          } else if (act === 'delete') {
            if (!confirm('确定删除该报销记录?\n关联的图片附件也会一并删除。')) return;
            // 删除关联图片(单个失败不应阻断其余附件清理,避免孤儿数据)
            for (const attId of (rec.attachmentIds || [])) {
              try { await DB.delete('reim_attachments', attId); } catch(e) {}
            }
            await DB.delete('reimbursements', id);
            App.toast('已删除');
            render();
          }
        };
      });
    });
  }

  // 渲染缩略图(列表中的小预览)
  async function renderThumbnails(container, attachmentIds, reimId) {
    // 释放上一轮渲染遗留的 Object URL,避免 Blob 内存泄露
    container.querySelectorAll('img[src^="blob:"]').forEach(img => {
      URL.revokeObjectURL(img.src);
    });

    const thumbs = [];
    for (const attId of attachmentIds) {
      const att = await DB.get('reim_attachments', attId);
      if (att) {
        const url = URL.createObjectURL(att.blob);
        thumbs.push(`<img class="reim-thumb" src="${url}" data-att-id="${attId}" data-reim-id="${reimId}">`);
      }
    }
    container.innerHTML = thumbs.join('');

    // 点击缩略图查看大图
    container.querySelectorAll('.reim-thumb').forEach(img => {
      img.onclick = (e) => {
        e.stopPropagation();
        const attId = Number(img.dataset.attId);
        const reimId = Number(img.dataset.reimId);
        viewImage(reimId, attId);
      };
    });
  }

  // ============ 图片附件处理 ============

  // 压缩图片:最大宽度1280,JPEG质量0.8
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const MAX_W = 1280;
          let w = img.width, h = img.height;
          if (w > MAX_W) { h = h * MAX_W / w; w = MAX_W; }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('压缩失败'));
          }, 'image/jpeg', 0.8);
        };
        img.onerror = () => reject(new Error('图片加载失败'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });
  }

  // 编辑器中的附件状态(临时)
  let editingAttachmentIds = [];  // 当前编辑中的附件 id 列表

  // 在编辑器中渲染附件区域
  async function renderEditorAttachments(container) {
    // 释放上一轮渲染遗留的 Object URL
    container.querySelectorAll('img[src^="blob:"]').forEach(img => {
      URL.revokeObjectURL(img.src);
    });

    const thumbs = [];
    for (const attId of editingAttachmentIds) {
      const att = await DB.get('reim_attachments', attId);
      if (att) {
        const url = URL.createObjectURL(att.blob);
        thumbs.push(`
          <div class="att-thumb-wrap">
            <img class="att-thumb" src="${url}" data-att-id="${attId}">
            <button class="att-thumb-del" data-att-id="${attId}" type="button">×</button>
          </div>
        `);
      }
    }
    container.innerHTML = `
      <div class="att-grid">
        ${thumbs.join('')}
        <button class="att-add-btn" id="attAddBtn" type="button">
          <span>📷</span>
          <small>添加图片</small>
        </button>
      </div>
      <div class="hint-text" style="margin-top:6px;">支持发票/收据照片,压缩后本地存储</div>
    `;

    // 添加图片
    container.querySelector('#attAddBtn').onclick = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.onchange = async () => {
        const files = Array.from(input.files);
        for (const f of files) {
          try {
            const blob = await compressImage(f);
            const id = await DB.add('reim_attachments', {
              blob,
              mimeType: 'image/jpeg',
              size: blob.size,
              createdAt: Date.now()
            });
            editingAttachmentIds.push(id);
          } catch (err) {
            App.toast('图片处理失败: ' + err.message);
          }
        }
        await renderEditorAttachments(container);
      };
      input.click();
    };

    // 点击缩略图预览
    container.querySelectorAll('.att-thumb').forEach(img => {
      img.onclick = () => {
        const attId = Number(img.dataset.attId);
        // 用当前编辑中的报销项(可能还没id)查看
        viewImageByAttId(attId, editingAttachmentIds);
      };
    });

    // 删除附件(软删除:仅从 editingAttachmentIds 移除,不直接删除 DB)
    // 实际删除时机:保存时根据 existing 对比统一清理;取消编辑时新增项自动清理
    container.querySelectorAll('.att-thumb-del').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const attId = Number(btn.dataset.attId);
        if (!confirm('删除该图片附件?')) return;
        editingAttachmentIds = editingAttachmentIds.filter(id => id !== attId);
        await renderEditorAttachments(container);
      };
    });
  }

  // 全屏查看大图(按报销项的附件列表,支持左右切换)
  async function viewImage(reimId, attId) {
    const rec = await DB.get('reimbursements', reimId);
    if (!rec || !rec.attachmentIds) return;
    viewImageByAttId(attId, rec.attachmentIds);
  }

  function viewImageByAttId(attId, allIds) {
    let mask = document.getElementById('imgViewerMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'imgViewerMask';
      mask.className = 'img-viewer-mask';
      document.body.appendChild(mask);
    }

    let currentIdx = allIds.indexOf(attId);
    if (currentIdx < 0) currentIdx = 0;

    // 重新打开查看器前,先释放上一轮残留的 Object URL
    const prevImg = mask.querySelector('img');
    if (prevImg && prevImg.src && prevImg.src.startsWith('blob:')) {
      URL.revokeObjectURL(prevImg.src);
    }

    async function showImage() {
      const id = allIds[currentIdx];
      const att = await DB.get('reim_attachments', id);
      if (!att) return;
      // 回收旧 URL
      const oldImg = mask.querySelector('img');
      if (oldImg && oldImg.src) URL.revokeObjectURL(oldImg.src);
      const url = URL.createObjectURL(att.blob);
      const imgEl = mask.querySelector('.img-viewer-img');
      if (imgEl) imgEl.src = url;
      const counter = mask.querySelector('.img-viewer-counter');
      if (counter) counter.textContent = `${currentIdx + 1} / ${allIds.length}`;
      const prevBtn = mask.querySelector('.img-viewer-prev');
      const nextBtn = mask.querySelector('.img-viewer-next');
      if (prevBtn) prevBtn.style.display = allIds.length > 1 ? 'flex' : 'none';
      if (nextBtn) nextBtn.style.display = allIds.length > 1 ? 'flex' : 'none';
    }

    mask.innerHTML = `
      <div class="img-viewer-close" id="imgViewerClose">×</div>
      <div class="img-viewer-prev" id="imgViewerPrev" style="${allIds.length<=1?'display:none;':''}">‹</div>
      <div class="img-viewer-next" id="imgViewerNext" style="${allIds.length<=1?'display:none;':''}">›</div>
      <div class="img-viewer-counter">${currentIdx + 1} / ${allIds.length}</div>
      <img class="img-viewer-img" src="">
    `;
    mask.classList.add('show');

    showImage();

    mask.querySelector('#imgViewerClose').onclick = () => {
      const imgEl = mask.querySelector('img');
      if (imgEl && imgEl.src) URL.revokeObjectURL(imgEl.src);
      mask.classList.remove('show');
    };
    mask.onclick = (e) => {
      if (e.target === mask) {
        const imgEl = mask.querySelector('img');
        if (imgEl && imgEl.src) URL.revokeObjectURL(imgEl.src);
        mask.classList.remove('show');
      }
    };
    mask.querySelector('#imgViewerPrev').onclick = (e) => {
      e.stopPropagation();
      currentIdx = (currentIdx - 1 + allIds.length) % allIds.length;
      showImage();
    };
    mask.querySelector('#imgViewerNext').onclick = (e) => {
      e.stopPropagation();
      currentIdx = (currentIdx + 1) % allIds.length;
      showImage();
    };
  }

  // ============ 编辑器 ============

  function openEditor(existing) {
    let mask = document.getElementById('reimEditorMask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'reimEditorMask';
      mask.className = 'modal-mask';
      document.body.appendChild(mask);
    }

    // 重新打开编辑器前,释放上一轮残留的附件缩略图 Object URL
    mask.querySelectorAll('img[src^="blob:"]').forEach(img => {
      URL.revokeObjectURL(img.src);
    });

    const rec = existing || {
      id: undefined,
      amount: '',
      category: '',
      description: '',
      date: todayStr(),
      status: 'pending',
      note: '',
      attachmentIds: []
    };

    // 初始化编辑中的附件列表(深拷贝)
    editingAttachmentIds = [...(rec.attachmentIds || [])];

    const QUICK_CATS = ['交通费','住宿费','餐饮费','办公用品','会议费','材料费','打印费','快递费','其他'];

    mask.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">${existing ? '编辑报销项' : '新增报销项'}</div>
          <button class="modal-close" id="reimEditClose">×</button>
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>金额 (¥) *</label>
          <input type="number" step="0.01" min="0" class="input" id="reimAmount" value="${rec.amount}" placeholder="如 120.50">
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>类别</label>
          <div class="quick-cats" id="quickCats">
            ${QUICK_CATS.map(c => `<button type="button" class="quick-cat ${c===rec.category?'selected':''}" data-cat="${c}">${c}</button>`).join('')}
          </div>
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>说明(简述报销内容)</label>
          <input type="text" class="input" id="reimDesc" value="${escapeHtml(rec.description)}" maxlength="50" placeholder="如:广州出差高铁票">
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>发生日期</label>
          <input type="date" class="input" id="reimDate" value="${rec.date}">
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>状态</label>
          <select class="select" id="reimStatus">
            <option value="pending" ${rec.status==='pending'?'selected':''}>待报销</option>
            <option value="submitted" ${rec.status==='submitted'?'selected':''}>已提交</option>
            <option value="received" ${rec.status==='received'?'selected':''}>已到账</option>
          </select>
        </div>
        <div class="form-row" style="margin-bottom:10px;">
          <label>备注(可选)</label>
          <textarea class="textarea" id="reimNote" maxlength="200" placeholder="如:导师项目经费">${escapeHtml(rec.note || '')}</textarea>
        </div>
        <div class="form-row" style="margin-bottom:12px;">
          <label>图片附件(发票/收据)</label>
          <div id="attContainer"></div>
        </div>
        <button class="btn btn-block" id="reimSave">保存</button>
      </div>
    `;
    mask.classList.add('show');

    // 渲染附件区域
    const attContainer = mask.querySelector('#attContainer');
    renderEditorAttachments(attContainer);

    let chosenCat = rec.category;
    mask.querySelector('#quickCats').addEventListener('click', (e) => {
      const b = e.target.closest('.quick-cat');
      if (!b) return;
      chosenCat = b.dataset.cat;
      mask.querySelectorAll('.quick-cat').forEach(x => x.classList.toggle('selected', x === b));
      const desc = mask.querySelector('#reimDesc');
      if (!desc.value.trim()) desc.value = b.dataset.cat;
    });

    mask.querySelector('#reimEditClose').onclick = async () => {
      await cancelEditCleanup(existing);
      mask.classList.remove('show');
    };
    mask.onclick = async (e) => {
      if (e.target === mask) {
        await cancelEditCleanup(existing);
        mask.classList.remove('show');
      }
    };

    // 取消编辑时的附件清理:
    // - 新建模式:清理所有新增的图片(都是孤儿)
    // - 编辑模式:仅清理"新增"的图片,被软删除的原有图片自动保留(因为没真删 DB)
    async function cancelEditCleanup(existing) {
      const originalIds = (existing && existing.attachmentIds) || [];
      const toDelete = editingAttachmentIds.filter(id => !originalIds.includes(id));
      for (const attId of toDelete) {
        try { await DB.delete('reim_attachments', attId); } catch(e) {}
      }
    }

    mask.querySelector('#reimSave').onclick = async (e) => {
      const saveBtn = e.currentTarget;
      // 防重复点击
      if (saveBtn.dataset.saving === '1') return;
      saveBtn.dataset.saving = '1';
      saveBtn.style.opacity = '0.6';
      try {
        const amount = parseFloat(mask.querySelector('#reimAmount').value);
        if (!amount || amount <= 0 || !Number.isFinite(amount)) { App.toast('请输入有效金额'); return; }
        if (!mask.querySelector('#reimDate').value) { App.toast('请选择日期'); return; }

        const status = mask.querySelector('#reimStatus').value;
        const data = {
          ...rec,
          amount,
          category: chosenCat,
          description: mask.querySelector('#reimDesc').value.trim(),
          date: mask.querySelector('#reimDate').value,
          status,
          note: mask.querySelector('#reimNote').value.trim(),
          attachmentIds: [...editingAttachmentIds]
        };
        // 状态流转日期:回退时清理不应存在的字段,前进时补缺
        if (status === 'pending')  { delete data.submittedDate; delete data.receivedDate; }
        if (status === 'submitted'){ delete data.receivedDate; if (!data.submittedDate) data.submittedDate = todayStr(); }
        if (status === 'received') { if (!data.submittedDate) data.submittedDate = todayStr(); if (!data.receivedDate) data.receivedDate = todayStr(); }

        // 清理被软删除的图片(编辑模式下对比原始列表)
        if (existing && existing.attachmentIds) {
          const removed = existing.attachmentIds.filter(id => !editingAttachmentIds.includes(id));
          for (const id of removed) {
            try { await DB.delete('reim_attachments', id); } catch(e) {}
          }
        }

        if (existing) {
          await DB.put('reimbursements', data);
        } else {
          delete data.id;
          data.createdAt = Date.now();
          await DB.add('reimbursements', data);
        }
        App.toast('已保存 ✓');
        mask.classList.remove('show');
        render();
      } catch (err) {
        App.toast('保存失败: ' + err.message);
      } finally {
        saveBtn.dataset.saving = '';
        saveBtn.style.opacity = '';
      }
    };
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  return { init, refresh: init };
})();
window.Reimbursement = Reimbursement;
