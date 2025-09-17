// js/state.js
(function () {
    const { KEY_STATE, KEY_DICT, BASE_ITEMS } = App.Data;
    const { loadJSON, saveJSON } = App.Storage;
    const { clone } = App.Calc;

    const listeners = new Set();

    function migrateDict(savedDict) {
        return savedDict ? Object.assign({}, BASE_ITEMS, savedDict) : clone(BASE_ITEMS);
    }
    function migrateInv(savedInv) {
        return savedInv || {};
    }

    const savedDict = loadJSON(KEY_DICT, null);
    const savedInv = loadJSON(KEY_STATE, null);

    const State = {
        itemDict: migrateDict(savedDict),
        inv: migrateInv(savedInv), // {name: {need, have}}

        on(fn) { listeners.add(fn); },
        off(fn) { listeners.delete(fn); },
        emit() { listeners.forEach(fn => fn()); },

        ensure(name) {
            if (!this.inv[name]) this.inv[name] = { need: 0, have: 0 };
        },

        setNeed(name, v, opts) {
            this.ensure(name);
            this.inv[name].need = Math.max(0, v | 0);
            saveJSON(KEY_STATE, this.inv);
            if (!(opts && opts.silent)) this.emit();
        },

        // ▼ ここを変更：have を更新しても need は一切いじらない
        setHave(name, v, opts) {
            this.ensure(name);
            this.inv[name].have = Math.max(0, v | 0);
            // ※ 以前は have 増分で need を減算していたが、それをやめる
            saveJSON(KEY_STATE, this.inv);
            if (!(opts && opts.silent)) this.emit();
        },

        addItem(name, recipe) {
            if (this.itemDict[name]) throw new Error("同名の素材が既にあります。");
            this.itemDict[name] = recipe; // null なら基底
            saveJSON(KEY_DICT, this.itemDict);
            this.emit();
        },

        resetAll() {
            this.inv = {};
            this.itemDict = clone(BASE_ITEMS);
            saveJSON(KEY_STATE, this.inv);
            saveJSON(KEY_DICT, this.itemDict);
            this.emit();
        }
    };

    // 永続化
    saveJSON(KEY_DICT, State.itemDict);
    if (savedInv == null) saveJSON(KEY_STATE, State.inv);

    window.App = window.App || {};
    App.State = State;
})();
