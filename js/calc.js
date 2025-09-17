// js/calc.js
(function () {
    const Calc = {
        norm(s) { return (s || "").trim(); },
        entries(o) { return Object.entries(o || {}); },
        clone(o) { return JSON.parse(JSON.stringify(o)); },

        getYield(name) {
            const ymap = (window.App && App.Data && App.Data.YIELD) || {};
            const y = ymap[name];
            return (typeof y === "number" && y > 0) ? y : 1;
        },

        parseRecipe(text) {
            const r = {};
            const t = Calc.norm(text);
            if (!t) return null;
            t.split(",").forEach(seg => {
                const m = seg.trim().match(/^(.+?)(?:\*(\d+))?$/);
                if (m) {
                    const name = Calc.norm(m[1]);
                    const n = m[2] ? parseInt(m[2], 10) : 1;
                    if (name) r[name] = (r[name] || 0) + n;
                }
            });
            return Object.keys(r).length ? r : null;
        },

        // 内部：経路セットによる循環カット + root一致もカット
        _expand(itemName, qty, dict, root, path) {
            const recipe = dict[itemName];
            if (!recipe) { // 基底素材
                const o = {}; o[itemName] = (o[itemName] || 0) + qty;
                return o;
            }

            // 経路上に同じノードが来たらそこで打ち切り（自己再帰/長環の両方に効く）
            path = path || new Set();
            if (path.has(itemName)) return {}; // ここで止める

            path.add(itemName);

            const y = Calc.getYield(itemName);            // 1生成あたりの出来高
            const crafts = Math.ceil(qty / y);            // 合成回数
            const sum = {};

            for (const [child, n] of Object.entries(recipe)) {
                // rootに戻る枝も打ち切り（念のため併用）
                if (child === root) continue;
                // 経路上に既にある子なら打ち切り
                if (path.has(child)) continue;

                const need = Calc._expand(child, n * crafts, dict, root, path);
                for (const [k, v] of Object.entries(need)) {
                    sum[k] = (sum[k] || 0) + v;
                }
            }

            path.delete(itemName);
            return sum;
        },

        // 公開：必要数 qty を満たすための基底素材合計
        expandRequirements(itemName, qty, dict) {
            return Calc._expand(itemName, qty, dict, itemName, new Set());
        },

        // 公開：1生成（＝出来高 y 個）あたりの必要素材
        perCraftBreakdown(itemName, dict) {
            const recipe = dict[itemName];
            if (!recipe) return null;
            const y = Calc.getYield(itemName);
            return Calc._expand(itemName, y, dict, itemName, new Set());
        }
    };

    window.App = window.App || {};
    App.Calc = Calc;
})();
