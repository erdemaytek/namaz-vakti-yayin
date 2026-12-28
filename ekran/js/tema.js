// Tema: temalar/<id>.json içindeki renkleri CSS değişkenlerine yazar.
// Tema dosyaları ileride merkezden geleceği için yalnızca bilinen alanlar ve güvenli değerler kabul edilir.
(function () {
    const VARSAYILAN = "klasik";
    const ALANLAR = [
        "zemin", "saat-zemin", "saat-yazi", "tarih-zemin", "tarih-yazi",
        "vakit-zemin", "vakit-yazi", "vakit-baslik-zemin", "vakit-baslik-yazi",
        "aktif-zemin", "aktif-yazi", "kalan-baslik-zemin", "kalan-baslik-yazi",
        "kalan-zemin", "kalan-yazi", "bilgi-baslik-zemin", "bilgi-baslik-yazi", "vurgu"
    ];
    const RENK = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i;
    const GORSEL = /^[\w-]+\.(jpe?g|png|webp)$/i;
    const KOK = window.ICERIK_KOKU || ""; // internetten açılan sürümde temalar başka klasördedir
    const KIMLIK = /^[\w-]+$/;

    function uygula(tema) {
        const stil = document.documentElement.style;
        const renkler = (tema && tema.renkler) || {};
        ALANLAR.forEach(function (ad) {
            if (RENK.test(renkler[ad] || "")) stil.setProperty("--" + ad, renkler[ad]);
            else stil.removeProperty("--" + ad); // Site.css'teki varsayılana döner
        });
        if (tema && GORSEL.test(tema.arkaPlanGorseli || "")) {
            const adres = new URL(KOK + "temalar/gorseller/" + tema.arkaPlanGorseli, document.baseURI).href;
            stil.setProperty("--zemin-gorsel", 'url("' + adres + '")');
        } else stil.removeProperty("--zemin-gorsel");
    }

    function secili() {
        const id = localStorage.getItem("tema");
        return KIMLIK.test(id || "") ? id : VARSAYILAN;
    }

    function getir(adres) {
        return fetch(adres, { cache: "no-cache" }).then(function (r) {
            if (!r.ok) throw new Error(adres + ": HTTP " + r.status);
            return r.json();
        });
    }

    function yukle(id) {
        return getir(KOK + "temalar/" + id + ".json").then(function (tema) {
            if (id !== secili()) return; // bu arada başka tema seçildi
            uygula(tema);
            localStorage.setItem("temaVerisi", JSON.stringify(tema));
        }).catch(function (e) { console.error("Tema yüklenemedi:", e); });
    }

    window.Tema = {
        secili: secili,
        liste: function () { return getir(KOK + "temalar/temalar.json"); },
        sec: function (id) {
            if (!KIMLIK.test(id)) return;
            localStorage.setItem("tema", id);
            return yukle(id);
        }
    };

    // İki ekranlı kullanımda (saat.html + vakitler.html) tema diğer pencerede değişince burada da uygulanır.
    window.addEventListener("storage", function (e) {
        if (e.key !== "temaVerisi" || !e.newValue) return;
        try { uygula(JSON.parse(e.newValue)); } catch (hata) { /* bozuk kayıt: mevcut tema kalır */ }
    });

    // Açılışta renk sıçraması olmasın diye önce saklanan kopya uygulanır.
    try { uygula(JSON.parse(localStorage.getItem("temaVerisi"))); } catch (e) { /* bozuk kayıt: varsayılan kalır */ }
    yukle(secili());
})();
