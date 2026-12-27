// Yer arama: arayüzden bağımsızdır, testler/arama.test.mjs ile sınanır.
(function (kok, fabrika) {
    if (typeof module === "object" && module.exports) module.exports = fabrika();
    else kok.Arama = fabrika();
})(this, function () {
    const OZEL = { "ı": "i", "ø": "o", "ß": "ss", "æ": "ae", "œ": "oe", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ə": "e" };

    // "Şanlıurfa" -> "sanliurfa", "København" -> "kobenhavn"
    function sadelestir(s) {
        return s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[ıøßæœłđðþə]/g, (h) => OZEL[h])
            .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    }

    // yerler: [[kimlik, ad, ülke, başka adlar?], ...]
    function hazirla(yerler) {
        return yerler.map((y) => {
            const ad = sadelestir(y[1].split(",")[0]);
            const digerAd = sadelestir(y[3] || "");
            return { id: y[0], ad: y[1], ulke: y[2], _ad: ad, _diger: digerAd, _tum: " " + [sadelestir(y[1]), digerAd, sadelestir(y[2])].join(" ") };
        });
    }

    // Her kelime bir kelimenin başıyla eşleşmeli. Önce tam ad, sonra adı öyle başlayanlar, sonra diğerleri.
    function ara(liste, sorgu, enFazla) {
        const q = sadelestir(sorgu);
        if (!q) return [];
        const kelimeler = q.split(" ");
        const bulunan = [];
        liste.forEach((y) => {
            if (!kelimeler.every((k) => y._tum.indexOf(" " + k) !== -1)) return;
            const puan = y._ad === q || y._diger === q ? 0 : y._ad.indexOf(q) === 0 || y._diger.indexOf(q) === 0 ? 1 : 2;
            bulunan.push({ y: y, puan: puan * 2 + (y.ulke === "Türkiye" ? 0 : 1) });
        });
        return bulunan.sort((a, b) => a.puan - b.puan || a.y.ad.localeCompare(b.y.ad, "tr"))
            .slice(0, enFazla || 50).map((x) => x.y);
    }

    return { sadelestir, hazirla, ara };
});
