// db.js - IndexedDB 封装
// 数据库: money-record, 版本: 1
// 表: expenses(支出) / incomes(收入) / reimbursements(报销) / budgets(预算) / categories(分类)

const DB_NAME = 'money-record';
const DB_VERSION = 2;  // v2: 增加报销图片附件表

let _db = null;

// 默认支出分类(8项)
const DEFAULT_EXPENSE_CATEGORIES = [
  { id: 'food',          name: '餐饮',     icon: '🍚', color: '#FF9800', type: 'expense', sort: 1, active: true },
  { id: 'transport',     name: '交通',     icon: '🚌', color: '#2196F3', type: 'expense', sort: 2, active: true },
  { id: 'shopping',      name: '购物',     icon: '🛍️', color: '#E91E63', type: 'expense', sort: 3, active: true },
  { id: 'bills',         name: '生活缴费', icon: '💡', color: '#4CAF50', type: 'expense', sort: 4, active: true },
  { id: 'study',         name: '学习',     icon: '📚', color: '#9C27B0', type: 'expense', sort: 5, active: true },
  { id: 'entertainment', name: '娱乐',     icon: '🎮', color: '#FF5722', type: 'expense', sort: 6, active: true },
  { id: 'medical',       name: '医疗',     icon: '💊', color: '#00BCD4', type: 'expense', sort: 7, active: true },
  { id: 'other',         name: '其他',     icon: '📦', color: '#607D8B', type: 'expense', sort: 99, active: true }
];

const DEFAULT_INCOME_CATEGORIES = [
  { id: 'salary',    name: '工资', icon: '💰', color: '#4CAF50', type: 'income', sort: 1, active: true },
  { id: 'scholar',   name: '奖学金', icon: '🎓', color: '#2196F3', type: 'income', sort: 2, active: true },
  { id: 'redpacket', name: '红包', icon: '🧧', color: '#E91E63', type: 'income', sort: 3, active: true },
  { id: 'other_in',  name: '其他', icon: '📥', color: '#607D8B', type: 'income', sort: 99, active: true }
];

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      // 支出表
      if (!db.objectStoreNames.contains('expenses')) {
        const s = db.createObjectStore('expenses', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date',   'date',   { unique: false });
        s.createIndex('category', 'category', { unique: false });
        s.createIndex('date_category', ['date', 'category'], { unique: false });
      }
      // 收入表
      if (!db.objectStoreNames.contains('incomes')) {
        const s = db.createObjectStore('incomes', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date', { unique: false });
      }
      // 报销表
      if (!db.objectStoreNames.contains('reimbursements')) {
        const s = db.createObjectStore('reimbursements', { keyPath: 'id', autoIncrement: true });
        s.createIndex('status', 'status', { unique: false });
        s.createIndex('date',   'date',   { unique: false });
      }
      // 预算表(按月)
      if (!db.objectStoreNames.contains('budgets')) {
        db.createObjectStore('budgets', { keyPath: 'month' });
      }
      // 分类表
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }
      // v2: 报销图片附件表(存储压缩后的 Blob)
      if (!db.objectStoreNames.contains('reim_attachments')) {
        db.createObjectStore('reim_attachments', { keyPath: 'id', autoIncrement: true });
      }
    };

    req.onsuccess = (e) => {
      _db = e.target.result;
      // 首次初始化默认分类
      seedDefaultCategories(_db).then(() => resolve(_db));
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// 初始化默认分类(若分类表为空)
function seedDefaultCategories(db) {
  return new Promise((resolve) => {
    const tx = db.transaction('categories', 'readonly');
    const store = tx.objectStore('categories');
    const countReq = store.count();
    countReq.onsuccess = () => {
      if (countReq.result > 0) { resolve(); return; }
      const txW = db.transaction('categories', 'readwrite');
      const st = txW.objectStore('categories');
      [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].forEach((c) => st.put(c));
      txW.oncomplete = () => resolve();
      txW.onerror = () => resolve();
    };
    countReq.onerror = () => resolve();
  });
}

// 强制重新写入默认分类(用于清空数据后恢复)
function reseedDefaultCategories() {
  return new Promise((resolve, reject) => {
    if (!_db) { reject(new Error('DB 未打开')); return; }
    const tx = _db.transaction('categories', 'readwrite');
    const st = tx.objectStore('categories');
    [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].forEach((c) => st.put(c));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// 通用 CRUD 封装
function dbAdd(store, value) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).add(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbPut(store, value) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbDelete(store, id) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function dbGet(store, id) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbAll(store) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function dbClear(store) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// 按日期范围查询(YYYY-MM-DD)
function dbQueryByDateRange(store, startDate, endDate) {
  return new Promise((resolve, reject) => {
    const tx = _db.transaction(store, 'readonly');
    const idx = tx.objectStore(store).index('date');
    const range = IDBKeyRange.bound(startDate, endDate);
    const req = idx.getAll(range);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

window.DB = {
  open: openDB,
  add: dbAdd,
  put: dbPut,
  delete: dbDelete,
  get: dbGet,
  all: dbAll,
  clear: dbClear,
  queryByDateRange: dbQueryByDateRange,
  reseedDefaultCategories
};
