/* Local KnowDrug conversations, separated by representative account. */
const RepLocal = (() => {
  let connection;

  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open('knowdrug-representative-video-desk', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('conversations', { keyPath: 'id' });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => { connection = null; reject(request.error); };
      });
    }
    return connection;
  }

  async function run(mode, operation) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('conversations', mode);
      const request = operation(transaction.objectStore('conversations'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(new Error('未能保存本机问答记录，请检查浏览器存储空间。'));
    });
  }

  const get = id => run('readonly', store => store.get(id));
  const put = record => run('readwrite', store => store.put(record));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  return { get, put, escape };
})();
