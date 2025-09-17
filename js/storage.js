(function () {
    const Storage = {
        loadJSON(key, fallback) {
            try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
            catch (e) { return fallback; }
        },
        saveJSON(key, obj) {
            localStorage.setItem(key, JSON.stringify(obj));
        }
    };
    window.App = window.App || {};
    App.Storage = Storage;
})();
