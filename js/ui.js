// js/ui.js
(function () {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => Array.from(document.querySelectorAll(s));
    const { entries, perCraftBreakdown, getYield } = App.Calc;
    const State = App.State;

    // ---------- アイコン画像設定 ----------
    const IMAGE_BASE = "image/";
    const IMAGE_EXTS = [".webp", ".png", ".jpg", ".jpeg"];
    const FALLBACK_NOIMAGE = "NoImage.png";  // image/NoImage.png を用意

    function buildIconSrc(name, idx) {
        const safe = encodeURIComponent(name);
        const ext = IMAGE_EXTS[idx] || IMAGE_EXTS[0];
        return IMAGE_BASE + safe + ext;
    }

    function onImgError(ev) {
        const img = ev.target;
        const name = img.getAttribute("data-name");
        let idx = parseInt(img.getAttribute("data-idx") || "0", 10);
        idx++;
        if (idx < IMAGE_EXTS.length) {
            img.setAttribute("data-idx", String(idx));
            img.src = buildIconSrc(name, idx);
        } else {
            img.onerror = null; // ループ防止
            img.src = IMAGE_BASE + FALLBACK_NOIMAGE;
        }
    }

    // ---------- 段（tier）取得 ----------
    function getTier(name, dict) {
        const D = App.Data;
        if (D.TIER && D.TIER[name]) return D.TIER[name]; // 明示指定
        const recipe = dict[name];
        if (!recipe) return "基礎";
        if (name.includes("初級")) return "初級";
        if (name.includes("中級")) return "中級";
        if (name.includes("上級")) return "上級";
        return "その他";
    }

    // 段順でソート
    const sortByTier = (dict) => (a, b) => {
        const [na] = a, [nb] = b;
        const ta = getTier(na, dict), tb = getTier(nb, dict);
        const order = App.Data.ORDER_TIER || ["基礎", "初級", "中級", "上級", "最終", "SoC", "アーツ学", "その他"];
        const ia = order.indexOf(ta), ib = order.indexOf(tb);
        const pa = (ia === -1 ? order.length : ia), pb = (ib === -1 ? order.length : ib);
        if (pa !== pb) return pa - pb;
        return na.localeCompare(nb, "ja");
    };

    // 共通：アイコン要素のHTML
    function iconHTML(name) {
        return `<img class="icon" alt="${name}" src="${buildIconSrc(name, 0)}"
            data-name="${name}" data-idx="0" onerror="App.UI._onImgError(event)">`;
    }

    const UI = {
        els: {
            q: $("#q"),
            breakdown: $("#breakdown"),
            tbody: $("#tbody"),
            addName: $("#newName"),
            addRecipe: $("#newRecipe"),
            btnAdd: $("#addItem"),
            btnReset: $("#resetAll"),
            btnClear: $("#clearFilter")
        },

        // ▼ 必要素材のレシピHTML（1生成あたり）
        _buildRecipeHTML(name, dict) {
            const recipe = dict[name];
            const y = getYield(name);
            if (!recipe) {
                return `<div class="muted small">レシピ: —（基底素材）</div>`;
            }
            const items = entries(recipe).map(([k, v]) => {
                return `
          <div class="ri">
            ${iconHTML(k)}
            <span class="ri-name">${k}</span>
            <span class="mono">× ${v}</span>
          </div>`;
            }).join("");
            return `
        <div class="small muted">レシピ（1生成${y > 1 ? `⇒${y}個` : ``}）</div>
        <div class="ri-list">${items}</div>
      `;
        },

        // 上部サマリ（アイコン付きで表示）
        updateBreakdown() {
            const dict = State.itemDict;
            const names = Object.keys(dict);

            // 不足（分解しない）集計
            const deficits = {};
            names.forEach(name => {
                const s = State.inv[name] || { need: 0, have: 0 };
                const d = Math.max(0, (s.need | 0) - (s.have | 0));
                if (d > 0) deficits[name] = d;
            });

            // 合成元素材（一次素材を必要数合計で）
            const comps = {};
            for (const [item, d] of Object.entries(deficits)) {
                const recipe = dict[item];
                if (!recipe) continue;
                const y = App.Calc.getYield(item);
                const crafts = Math.ceil(d / y);
                for (const [child, n] of Object.entries(recipe)) {
                    comps[child] = (comps[child] || 0) + n * crafts;
                }
            }

            // 在庫控除
            const netComps = {};
            for (const [child, totalNeed] of Object.entries(comps)) {
                const have = ((State.inv[child] && State.inv[child].have) | 0);
                const net = Math.max(0, totalNeed - have);
                if (net > 0) netComps[child] = net;
            }

            // DOM構築
            const sortDef = sortByTier(dict);
            const wrap = document.createElement("div");
            wrap.className = "break-wrapper";

            // ===== 【必要素材】 =====
            const hNeed = document.createElement("div");
            hNeed.className = "break-title";
            hNeed.textContent = "【必要素材】";
            wrap.appendChild(hNeed);

            const listNeed = document.createElement("div");
            listNeed.className = "break-list";

            const entriesNeed = Object.entries(deficits).sort(sortDef);
            if (entriesNeed.length === 0) {
                const none = document.createElement("div");
                none.className = "muted";
                none.textContent = "不足はありません。";
                listNeed.appendChild(none);
            } else {
                for (const [n, q] of entriesNeed) {
                    const item = document.createElement("div");
                    item.className = "break-item clickable";
                    item.setAttribute("data-name", n);
                    item.innerHTML = `
        ${iconHTML(n)}
        <span class="break-name">${n}</span>
        <span class="mono">× ${q}</span>
      `;
                    listNeed.appendChild(item);
                }
            }
            wrap.appendChild(listNeed);

            // ===== 【合成元素材（まとめ）】 =====
            const hComp = document.createElement("div");
            hComp.className = "break-title";
            hComp.textContent = "【合成元素材（まとめ）】";
            wrap.appendChild(hComp);

            const listComp = document.createElement("div");
            listComp.className = "break-list";

            const entriesComp = Object.entries(netComps).sort(sortDef);
            if (entriesComp.length === 0) {
                const none = document.createElement("div");
                none.className = "muted";
                none.textContent = "（必要なし）";
                listComp.appendChild(none);
            } else {
                for (const [n, q] of entriesComp) {
                    const item = document.createElement("div");
                    item.className = "break-item clickable";
                    item.setAttribute("data-name", n);
                    item.innerHTML = `
        ${iconHTML(n)}
        <span class="break-name">${n}</span>
        <span class="mono">× ${q}</span>
      `;
                    listComp.appendChild(item);
                }
            }
            wrap.appendChild(listComp);

            // 置き換え
            UI.els.breakdown.innerHTML = "";
            UI.els.breakdown.appendChild(wrap);

            // ===== 共通フローティングパネル（1個だけ使い回す） =====
            const fly = document.createElement("div");
            fly.className = "break-fly";
            fly.hidden = true;
            // ひとまず必要素材側にぶら下げておく（クリック時に付け替える）
            listNeed.appendChild(fly);

            // 共通表示関数
            const showFly = (listEl, rowEl) => {
                // 既存の active を両リストから外す
                wrap.querySelectorAll(".break-item.active").forEach(el => el.classList.remove("active"));

                const name = rowEl.getAttribute("data-name");
                const sameTarget = !fly.hidden && fly.getAttribute("data-for") === name;

                if (sameTarget) {
                    // 同じ行を再クリック → 閉じる
                    fly.hidden = true;
                    fly.removeAttribute("data-for");
                    return;
                }

                // パネルを該当リストの子に移動（座標基準のため）
                if (fly.parentElement !== listEl) {
                    listEl.appendChild(fly);
                }

                // 中身更新＆表示
                fly.innerHTML = UI._buildRecipeHTML(name, dict);
                fly.setAttribute("data-for", name);
                fly.hidden = false;

                // 行をアクティブ表示
                rowEl.classList.add("active");

                // 位置決め（行の直下、右端はみ出し補正あり）
                const top = rowEl.offsetTop + rowEl.offsetHeight + 6;
                const left = rowEl.offsetLeft;
                fly.style.top = `${top}px`;
                fly.style.left = `${left}px`;

                const maxRight = listEl.clientWidth;
                const flyRight = left + fly.offsetWidth;
                if (flyRight > maxRight) {
                    const shift = flyRight - maxRight + 8;
                    fly.style.left = `${Math.max(0, left - shift)}px`;
                }
            };

            // クリック: 必要素材
            listNeed.addEventListener("click", (ev) => {
                const row = ev.target.closest(".break-item.clickable");
                if (!row) return;
                showFly(listNeed, row);
            });

            // クリック: 合成元素材
            listComp.addEventListener("click", (ev) => {
                const row = ev.target.closest(".break-item.clickable");
                if (!row) return;
                showFly(listComp, row);
            });
        },

        // 行同期
        syncRow(name, row) {
            const st = State.inv[name] || { need: 0, have: 0 };
            const deficit = Math.max(0, (st.need | 0) - (st.have | 0));
            const needInput = row.querySelector('input[data-need]');
            if (needInput && (needInput.value | 0) !== (st.need | 0)) needInput.value = st.need | 0;
            const deficitEl = row.querySelector('[data-deficit]');
            if (deficitEl) {
                deficitEl.textContent = deficit;
                deficitEl.className = (deficit > 0 ? 'danger' : 'ok') + ' mono';
            }
        },

        updateRowFromInput(el) {
            const row = el.closest('tr'); if (!row) return;
            const name = el.getAttribute('data-need') || el.getAttribute('data-have');
            if (!name) return;
            UI.syncRow(name, row);
            UI.updateBreakdown();
        },

        // 本体テーブル描画
        render() {
            const term = (UI.els.q.value || "").trim().toLowerCase();
            const dict = State.itemDict;
            const dictSort = sortByTier(dict);

            const names = Object.keys(dict).map(n => [n, 0]).sort(dictSort).map(([n]) => n);
            UI.els.tbody.innerHTML = "";
            UI.updateBreakdown();

            let currentTier = null;

            for (const name of names) {
                if (term && !name.toLowerCase().includes(term)) continue;

                const recipe = dict[name];
                const st = State.inv[name] || { need: 0, have: 0 };
                const deficit = Math.max(0, (st.need | 0) - (st.have | 0));
                const y = getYield(name);
                const tier = getTier(name, dict);

                // 見出し
                if (tier !== currentTier) {
                    currentTier = tier;
                    let label = tier;
                    if (tier === "基礎") label = "基礎素材";
                    if (tier === "初級") label = "初級素材";
                    if (tier === "中級") label = "中級素材";
                    if (tier === "上級") label = "上級素材";
                    if (tier === "最終") label = "最終素材";
                    if (tier === "SoC") label = "SoC";
                    if (tier === "アーツ学") label = "アーツ学";
                    if (tier === "その他") label = "その他";
                    const th = document.createElement("tr");
                    th.innerHTML = `<th colspan="5" class="section">${label}</th>`;
                    UI.els.tbody.appendChild(th);
                }

                // 1生成あたり内訳
                const recipeStr = recipe
                    ? entries(recipe).map(([k, v]) => `${k}×${v}`).join(", ")
                    : "—";
                const perCraft = recipe ? perCraftBreakdown(name, dict) : null;
                const perCraftStr = perCraft
                    ? Object.entries(perCraft).map(([k, v]) => `${k}×${v}`).join(", ")
                    : "—";

                const tr = document.createElement("tr");
                tr.innerHTML = `
          <td>
            <div class="item-header">
              ${iconHTML(name)}
              <div class="item-text">
                <div class="item-name">${name}</div>
                <div class="small muted">
                  レシピ: <span class="mono">${recipeStr}</span>${y > 1 ? ` <span class="mono">(1生成⇒${y}個)</span>` : ""
                    }
                </div>
              </div>
            </div>
          </td>
          <td><input class="num" type="number" min="0" value="${st.need | 0}" data-need="${name}"></td>
          <td><input class="num" type="number" min="0" value="${st.have | 0}" data-have="${name}"></td>
          <td><span class="${deficit > 0 ? 'danger' : 'ok'} mono" data-deficit>${deficit}</span></td>
          <td class="small mono muted">${perCraftStr}</td>
        `;
                UI.els.tbody.appendChild(tr);
            }

            // 入力ハンドラ（差分更新）
            $$('.num[data-need]').forEach(inp => {
                inp.oninput = e => {
                    const name = e.target.getAttribute('data-need');
                    State.setNeed(name, e.target.value | 0, { silent: true });
                    UI.updateRowFromInput(e.target);
                };
            });
            $$('.num[data-have]').forEach(inp => {
                inp.oninput = e => {
                    const name = e.target.getAttribute('data-have');
                    State.setHave(name, e.target.value | 0, { silent: true });
                    UI.updateRowFromInput(e.target);
                };
            });
        },

        bind() {
            State.on(() => UI.render());
            UI.els.q.oninput = () => UI.render();
            UI.els.btnClear.onclick = () => { UI.els.q.value = ""; UI.render(); };
            UI.els.btnReset.onclick = () => {
                if (confirm("保存した必要/所持データとカスタム辞書を初期化します。よろしいですか？")) {
                    State.resetAll();
                }
            };
            UI.els.btnAdd.onclick = () => {
                const name = (UI.els.addName.value || "").trim();
                const recipeText = UI.els.addRecipe.value || "";
                if (!name) return alert("素材名を入力してください。");
                try {
                    const recipe = App.Calc.parseRecipe(recipeText); // null 可（基底素材）
                    State.addItem(name, recipe);
                    UI.els.addName.value = ""; UI.els.addRecipe.value = "";
                } catch (e) { alert(e.message); }
            };
        },

        _onImgError: onImgError
    };

    window.App = window.App || {};
    App.UI = UI;
})();
