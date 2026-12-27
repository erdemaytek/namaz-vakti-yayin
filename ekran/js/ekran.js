// Ekran yardımcıları: dini gün metni, saat uyarıları, ekran koruması. Hesaplar testler/ekran.test.mjs ile sınanır.
(function (kok, fabrika) {
    const E = fabrika();
    if (typeof module === "object" && module.exports) { module.exports = E; return; }
    kok.Ekran = E;
    E.korumayiBaslat(document);
})(this, function () {
    const YAKLASAN_GUN = 7;

    // Tek saat dilimi olan ülkeler; diğerlerinde (ABD, Rusya...) denetim yapılmaz.
    const DILIMLER = {
        "Türkiye": "Europe/Istanbul", "KKTC": "Asia/Nicosia", "Almanya": "Europe/Berlin", "Avusturya": "Europe/Vienna",
        "Belçika": "Europe/Brussels", "Danimarka": "Europe/Copenhagen", "Fransa": "Europe/Paris", "Hollanda": "Europe/Amsterdam",
        "İngiltere": "Europe/London", "İskoçya": "Europe/London", "İrlanda": "Europe/Dublin", "İsveç": "Europe/Stockholm",
        "İsviçre": "Europe/Zurich", "İtalya": "Europe/Rome", "Norveç": "Europe/Oslo", "Finlandiya": "Europe/Helsinki",
        "Lüksemburg": "Europe/Luxembourg", "Polonya": "Europe/Warsaw", "Çek Cumhuriyeti": "Europe/Prague", "Macaristan": "Europe/Budapest",
        "Romanya": "Europe/Bucharest", "Bulgaristan": "Europe/Sofia", "Yunanistan": "Europe/Athens", "Makedonya": "Europe/Skopje",
        "Kosova": "Europe/Belgrade", "Arnavutluk": "Europe/Tirane", "Bosna Hersek": "Europe/Sarajevo", "Sırbistan": "Europe/Belgrade",
        "Azerbaycan": "Asia/Baku", "Suudi Arabistan": "Asia/Riyadh"
    };

    function gunFarki(a, b) { // "2027-01-04" - "2027-01-01" = 3
        return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
    }

    // liste: [{ tarih, ad }]. Bugün dini günse onu, değilse 7 gün içindeki ilk günü yazar.
    function diniGunMetni(liste, bugun) {
        const yakin = liste.map((g) => ({ ad: g.ad, kalan: gunFarki(bugun, g.tarih) }))
            .filter((g) => g.kalan >= 0 && g.kalan <= YAKLASAN_GUN)
            .sort((a, b) => a.kalan - b.kalan)[0];
        if (!yakin) return "";
        if (yakin.kalan === 0) return "Bugün " + yakin.ad;
        if (yakin.kalan === 1) return "Yarın " + yakin.ad;
        return yakin.ad + ": " + yakin.kalan + " gün kaldı";
    }

    // farkSn: bilgisayar saati - gerçek saat (saniye); bilinmiyorsa null
    function saatUyarisi(farkSn) {
        if (typeof farkSn !== "number" || Math.abs(farkSn) < 60) return "";
        const dk = Math.round(Math.abs(farkSn) / 60);
        const sure = dk < 120 ? dk + " dakika" : Math.round(dk / 60) + " saat";
        return "Bilgisayarın saati " + sure + (farkSn > 0 ? " ileri" : " geri") + ". Windows saat ayarını düzeltin.";
    }

    function dilimFarkiDk(simdi, dilim) {
        const p = {};
        new Intl.DateTimeFormat("en-US", {
            timeZone: dilim, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric"
        }).formatToParts(simdi).forEach((x) => { p[x.type] = Number(x.value); });
        return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - simdi.getTime()) / 60000);
    }

    function dilimUyarisi(ulke, simdi) {
        const dilim = DILIMLER[ulke];
        if (!dilim) return "";
        let beklenen;
        try { beklenen = dilimFarkiDk(simdi, dilim); } catch (e) { return ""; }
        if (Math.abs(beklenen + simdi.getTimezoneOffset()) <= 1) return "";
        return "Bilgisayarın saat dilimi seçili bölgeye (" + ulke + ") uymuyor. Windows saat dilimini düzeltin.";
    }

    // Ekranın köşesinde kısa süre görünen yazı; g: masaustu/guncelleyici.js durumu
    function guncellemeBildirimi(g, simdi) {
        if (!g) return "";
        const taze = (an, sn) => Math.abs(simdi - an) < sn * 1000;
        if (g.asama === "kuruluyor") return "Güncelleme kuruluyor, ekran birazdan yeniden açılacak";
        if (g.asama === "iniyor") return "Güncelleme indiriliyor" + (g.yuzde ? " %" + g.yuzde : "…");
        if (g.asama === "hazir" && !g.hata && taze(g.an, 30)) return "Güncelleme indirildi";
        if (g.bildirim && taze(g.bildirim.an, 30)) return g.bildirim.metin;
        return "";
    }

    // Ayarlar panelinde sürümün altındaki yazı
    function guncellemeNotu(g) {
        if (!g) return "";
        switch (g.asama) {
            case "denetleniyor": return "Güncelleme denetleniyor…";
            case "iniyor": return "Sürüm " + g.surum + " indiriliyor" + (g.yuzde ? " %" + g.yuzde : "…");
            case "hazir": return g.hata ? "Sürüm " + g.surum + " kurulamadı. Yeniden deneyebilirsiniz." : "Sürüm " + g.surum + " hazır. Dokunmazsanız gece kendiliğinden kurulur.";
            case "kuruluyor": return "Sürüm " + g.surum + " kuruluyor…";
            case "guncel": return "Program güncel.";
            case "hata": return "Güncelleme denetlenemedi. İnternet bağlantısını kontrol edin.";
            default: return "";
        }
    }

    // Ekran yanmasına karşı içerik dakikada bir birkaç piksel kayar. Yalnızca sola/yukarı kayar ki kaydırma çubuğu çıkmasın.
    const KAYMALAR = [[0, 0], [-4, 0], [-8, 0], [-8, -4], [-8, -8], [-4, -8], [0, -8], [0, -4]];

    function korumayiBaslat(belge) {
        const kok = belge.documentElement;
        let adim = 0;
        setInterval(() => {
            adim = (adim + 1) % KAYMALAR.length;
            kok.style.setProperty("--kayma-x", KAYMALAR[adim][0] + "px");
            kok.style.setProperty("--kayma-y", KAYMALAR[adim][1] + "px");
        }, 60000);

        // Fare 5 saniye kıpırdamazsa imleç gizlenir.
        let zaman = null, x = -1, y = -1;
        const uyandir = (e) => {
            // Ekran değişince tarayıcı fare oynamadan da olay gönderir; konum aynıysa sayma.
            if (e && e.type === "mousemove" && e.screenX === x && e.screenY === y) return;
            if (e) { x = e.screenX; y = e.screenY; }
            kok.classList.remove("imlec-gizli");
            clearTimeout(zaman);
            zaman = setTimeout(() => kok.classList.add("imlec-gizli"), 5000);
        };
        ["mousemove", "mousedown", "wheel"].forEach((o) => belge.addEventListener(o, uyandir, { passive: true }));
        uyandir();
    }

    // Hiç yer seçilmemişse kullanılacak yer. 4.1.7 ve öncesinde varsayılan Menzil'di: yer seçmeden kurulmuş
    // programlar güncellenince Menzil'de kalır. Yeni kurulumda ana program sayfayı ?ayar=1 veya ?ilk=1 ile açar.
    function varsayilanYer(masaustu, sorgu) {
        return masaustu && !/[?&](ayar|ilk)=1/.test(sorgu)
            ? { id: "d907", ad: "Menzil, Adıyaman", ulke: "Türkiye" }
            : { id: "c34", ad: "İstanbul", ulke: "Türkiye" };
    }

    return { varsayilanYer, diniGunMetni, saatUyarisi, dilimUyarisi, guncellemeBildirimi, guncellemeNotu, korumayiBaslat, KAYMALAR };
});
