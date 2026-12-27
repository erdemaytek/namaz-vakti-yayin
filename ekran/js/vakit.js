// Vakit hesaplama: arayüzden bağımsızdır, testler/vakit.test.mjs ile sınanır.
(function (kok, fabrika) {
    if (typeof module === "object" && module.exports) module.exports = fabrika();
    else kok.Vakit = fabrika();
})(this, function () {
    const VAKITLER = ["imsak", "gunes", "oglen", "ikindi", "aksam", "yatsi"];
    const ikiHane = (n) => (n < 10 ? "0" + n : "" + n);

    // Yerel saate göre "2027-01-31". toISOString UTC döndürdüğü için kullanılmaz.
    function tarihAnahtari(d) {
        return d.getFullYear() + "-" + ikiHane(d.getMonth() + 1) + "-" + ikiHane(d.getDate());
    }

    function gunEkle(d, n) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    }

    function dakika(vakit) {
        const p = vakit.split(":");
        return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    }

    function gununOlaylari(gun, satir) {
        const dk = VAKITLER.map(function (ad) { return dakika(satir[ad]); });
        // Öğle o günündür. Kuzey şehirlerinde yatsı (ör. 00:10) ertesi güne, imsak (ör. 23:50) önceki güne taşabilir.
        const OGLE = 2;
        const kayma = [0, 0, 0, 0, 0, 0];
        for (let i = OGLE + 1; i < 6; i++) kayma[i] = kayma[i - 1] + (dk[i] < dk[i - 1] ? 1 : 0);
        for (let i = OGLE - 1; i >= 0; i--) kayma[i] = kayma[i + 1] - (dk[i] > dk[i + 1] ? 1 : 0);
        return VAKITLER.map(function (ad, i) {
            return {
                ad: ad,
                an: new Date(gun.getFullYear(), gun.getMonth(), gun.getDate() + kayma[i], Math.floor(dk[i] / 60), dk[i] % 60)
            };
        });
    }

    // satirBul("2027-01-31") o günün vakitlerini ya da undefined döndürür.
    // Bugünün verisi yoksa null; yarının verisi yoksa yatsıdan sonra hedef null olur.
    function hesapla(simdi, satirBul) {
        if (!satirBul(tarihAnahtari(simdi))) return null;
        let olaylar = [];
        [-1, 0, 1].forEach(function (n) {
            const gun = gunEkle(simdi, n);
            const satir = satirBul(tarihAnahtari(gun));
            if (satir) olaylar = olaylar.concat(gununOlaylari(gun, satir));
        });
        let aktif = "yatsi"; // dünün verisi yoksa imsaktan önce yatsı vaktidir
        let hedef = null;
        for (let i = 0; i < olaylar.length; i++) {
            if (olaylar[i].an <= simdi) aktif = olaylar[i].ad;
            else { hedef = olaylar[i].an; break; }
        }
        return { aktif: aktif, hedef: hedef };
    }

    // Sıkıştırılmış yıl: gün başına 24 rakam (imsak..yatsı, SSDD). Sonuç {"2027-01-01": satır} olur.
    function yilAc(metin, yil) {
        const satirlar = {};
        for (let i = 0; i * 24 < metin.length; i++) {
            const satir = { tarih: tarihAnahtari(new Date(yil, 0, 1 + i)) };
            VAKITLER.forEach(function (ad, j) {
                const p = i * 24 + j * 4;
                satir[ad] = metin.substr(p, 2) + ":" + metin.substr(p + 2, 2);
            });
            satirlar[satir.tarih] = satir;
        }
        return satirlar;
    }

    // Yatsısı akşamdan dk dakika sonra olan yeni satır; verilen satır (takvimin ham verisi) değişmez.
    function yatsiAksamdanSonra(satir, dk) {
        const t = (dakika(satir.aksam) + dk) % 1440;
        return Object.assign({}, satir, { yatsi: ikiHane(Math.floor(t / 60)) + ":" + ikiHane(t % 60) });
    }

    function farkFormatla(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        return ikiHane(Math.floor(s / 3600)) + ":" + ikiHane(Math.floor(s / 60) % 60) + ":" + ikiHane(s % 60);
    }

    return { VAKITLER, ikiHane, tarihAnahtari, gunEkle, dakika, hesapla, yilAc, yatsiAksamdanSonra, farkFormatla };
});
