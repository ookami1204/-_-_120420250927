(function () {
    // 初回：辞書未保存なら保存しておく
    const { KEY_DICT } = App.Data;
    if (!localStorage.getItem(KEY_DICT)) {
        App.Storage.saveJSON(KEY_DICT, App.State.itemDict);
    }
    App.UI.bind();
    App.UI.render();
})();
