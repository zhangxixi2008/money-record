// app.js - 主入口、路由、Toast
// 依赖: window.DB, window.Home

const App = (() => {
  const routes = {
    home:          () => Home.init(),
    stats:         () => Stats.init && Stats.init(),
    reimbursement: () => Reimbursement.init && Reimbursement.init(),
    settings:      () => Settings.init && Settings.init()
  };

  const titles = {
    home: '记账',
    stats: '统计',
    reimbursement: '报销专区',
    settings: '我的'
  };

  let currentRoute = 'home';

  function toast(msg, duration = 1500) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), duration);
  }

  function navigate(route) {
    if (!routes[route]) route = 'home';
    currentRoute = route;

    // 路由切换前,释放 #main 内所有 blob: URL,防止跨页面累积泄露
    document.querySelectorAll('#main img[src^="blob:"]').forEach(img => {
      URL.revokeObjectURL(img.src);
    });

    // 更新底部导航高亮
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.route === route);
    });

    // 更新标题
    document.getElementById('pageTitle').textContent = titles[route] || '记账';

    // 渲染页面
    try {
      routes[route]();
    } catch (err) {
      // 子模块未实现时显示占位
      document.getElementById('main').innerHTML =
        `<div class="placeholder">该模块开发中…<br><small>${err.message}</small></div>`;
    }
  }

  async function start() {
    // 应用保存的主题(避免闪烁)
    if (window.Settings && Settings.applyThemeOnLoad) {
      Settings.applyThemeOnLoad();
    }

    // 注册 Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js')
        .catch(err => console.warn('SW 注册失败:', err));
    }

    // 打开数据库
    await DB.open();

    // 绑定底部导航
    document.getElementById('bottomNav').addEventListener('click', (e) => {
      e.preventDefault();
      const item = e.target.closest('.nav-item');
      if (!item) return;
      const route = item.dataset.route;
      location.hash = route;
    });

    // 监听 hash 变化
    window.addEventListener('hashchange', () => {
      const route = (location.hash || '#home').slice(1);
      navigate(route);
    });

    // 首次进入
    const initRoute = (location.hash || '#home').slice(1);
    navigate(initRoute);
  }

  return { toast, navigate, start };
})();

document.addEventListener('DOMContentLoaded', App.start);
