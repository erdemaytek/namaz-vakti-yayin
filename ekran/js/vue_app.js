const gunler = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const aylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

const ICERIK_KOKU = window.ICERIK_KOKU || ''; // yalnızca internetten açılan sürümde doludur
const YATSI_FARKI_DK = 75;

// Son seçilen yer. Kimlik c<şehir> ya da d<ilçe> biçimindedir; tanınmayan kayıt varsayılana döner.
function kayitliYer() {
    const varsayilan = Ekran.varsayilanYer(!!window.masaustu, location.search);
    const id = localStorage.getItem('selectedCity');
    if (!/^[cd]\d+$/.test(id || '')) {
        // Kaydedilir ki varsayılan ileride değişirse çalışan ekranın yeri kendiliğinden değişmesin.
        localStorage.setItem('selectedCity', varsayilan.id);
        localStorage.setItem('selectedCityAd', varsayilan.ad);
        localStorage.setItem('selectedCityUlke', varsayilan.ulke);
        return varsayilan;
    }
    return { id, ad: localStorage.getItem('selectedCityAd') || id, ulke: localStorage.getItem('selectedCityUlke') || '' };
}

const YENIDEN_DENEME_MS = 5 * 60 * 1000;
const dosyalar = {}; // anahtar -> { satirlar: {tarih: satır} | null, bitti, sonDeneme }

function listeAc(liste) {
    const satirlar = {};
    liste.forEach(s => { satirlar[s.tarih] = s; });
    return satirlar;
}

let yerListesi = []; // arama kutusunun listesi; büyük olduğu için Vue'nun izlemesine verilmez

// Dosyayı bir kez yükler; bulunamazsa aralıklarla yeniden dener (yeni yıl verisi sonradan gelebilir).
// ac: inen içeriği {tarih: satır} biçimine çevirir; anahtar, aynı dosyadaki farklı yerleri ayırır.
function dosyaAl(adres, anahtar = adres, ac = listeAc) {
    const d = dosyalar[anahtar] || (dosyalar[anahtar] = { satirlar: null, bitti: false, sonDeneme: 0 });
    if (!d.satirlar && Date.now() - d.sonDeneme > YENIDEN_DENEME_MS) {
        d.sonDeneme = Date.now();
        fetch(ICERIK_KOKU + adres, { cache: "no-cache" })
            .then(res => {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            })
            .then(icerik => { d.satirlar = ac(icerik); })
            .catch(err => console.warn(adres + " yüklenemedi:", err))
            .then(() => { d.bitti = true; app.guncelle(); });
    }
    return d;
}

var app = new Vue({
    el: '#app',
    data: {
        tarih: "",
        gun: "",
        saat: "",
        seciliTarihiOlay: {},
        seciliNamazVakti: {},
        kalanNamazVakti: "--:--:--",
        vakitDurumlari: { imsak: false, gunes: false, oglen: false, ikindi: false, aksam: false, yatsi: false },
        showCitySelection: false,
        yer: kayitliYer(),
        yatsiAyari: localStorage.getItem('yatsi75') || '', // ayarın açıldığı yerin kimliği; yer değişince geçersizdir
        yatsiOnayi: false,
        hicriOnde: localStorage.getItem('hicriOnde') !== '0', // büyük tarih satırında hicri tarih mi, gün mü
        diniGun: "",
        saatFarki: null, // saniye; yalnızca Windows uygulaması ölçer
        aramaMetni: "",
        yerlerHazir: false,
        temalar: [],
        seciliTema: Tema.secili(),
        masaustu: window.masaustu || null, // yalnızca Windows uygulamasında bulunur
        surumNotu: "",
        guncelleme: null, // Windows uygulamasının güncelleme durumu
        guncellemeBildirimi: "",
        uyari: "",
        veriNotu: ""
    },
    computed: {
        // Ekranda ilçe adı yeter ("Menzil, Adıyaman" -> MENZİL); merkez ilçede il adı yazılır.
        bolgeAdi() {
            const p = this.yer.ad.split(", ");
            return (p[0] === "Merkez" && p[1] ? p[1] : p[0]).toLocaleUpperCase('tr-TR');
        },
        // Büyük satırda miladi tarihin yanındaki; diğeri alttaki küçük satıra geçer. Hicri tarih yoksa gün yazılır.
        gunBuyuk() { return this.gun.toLocaleUpperCase('tr-TR'); },
        hicriTarih() { return this.seciliTarihiOlay.Hijri || ""; },
        oneCikan() { return this.hicriOnde && this.hicriTarih ? this.hicriTarih : this.gunBuyuk; },
        yatsi75() { return this.yatsiAyari === this.yer.id; },
        yatsiOnayMetni() {
            const satir = this.hamVakitSatiri(Vakit.tarihAnahtari(new Date()));
            const ornek = satir ? ` Bugün ${satir.yatsi} yerine ${Vakit.yatsiAksamdanSonra(satir, YATSI_FARKI_DK).yatsi} görünecek.` : "";
            return `${this.yer.ad} için takvimdeki yatsı vakti yerine akşamdan ${YATSI_FARKI_DK} dakika sonrası kullanılacak.${ornek} Yalnızca bazı bölgelerde kullanılır; emin değilseniz açmayın.`;
        },
        aramaSonuclari() {
            return this.yerlerHazir && this.aramaMetni.trim() ? Arama.ara(yerListesi, this.aramaMetni, 50) : [];
        },
        guncellemeNotu() { return Ekran.guncellemeNotu(this.guncelleme); },
        guncellemeDenetlenebilir() { return !!this.guncelleme && ["bos", "guncel", "hata"].includes(this.guncelleme.asama); }
    },
    methods: {
        vakitFormatla(vakitStr) {
            if (!vakitStr) return "--:--";
            const dk = Vakit.dakika(vakitStr);
            return Vakit.ikiHane(Math.floor(dk / 60)) + ":" + Vakit.ikiHane(dk % 60);
        },
        toggleCitySelection() {
            this.showCitySelection = !this.showCitySelection;
            this.aramaMetni = "";
            this.yatsiOnayi = false;
            if (!this.showCitySelection) return;
            // Dokunmatik ekranda klavye kendiliğinden açılıp ayarları örtmesin.
            if (!window.matchMedia('(pointer: coarse)').matches) this.$nextTick(() => this.$refs.arama.focus());
            if (this.yerlerHazir) return;
            fetch(ICERIK_KOKU + 'takvim_verisi/yerler.json', { cache: "no-cache" }).then(res => res.json()).then(liste => {
                yerListesi = Arama.hazirla(liste);
                this.yerlerHazir = true;
            }).catch(err => console.error("Yer listesi yüklenemedi:", err));
        },
        yerSec(yer) {
            if (!yer) return;
            // Yatsı ayarı yere özeldir: başka yer seçilince kapanır.
            if (yer.id !== this.yer.id) this.yatsiAyarla(false);
            this.yer = { id: yer.id, ad: yer.ad, ulke: yer.ulke };
            localStorage.setItem('selectedCity', yer.id);
            localStorage.setItem('selectedCityAd', yer.ad);
            localStorage.setItem('selectedCityUlke', yer.ulke);
            this.showCitySelection = false;
            this.guncelle();
        },
        // Açmak onay ister, kapatmak istemez.
        yatsiTikla() {
            if (this.yatsi75) this.yatsiAyarla(false);
            else this.yatsiOnayi = !this.yatsiOnayi;
        },
        yatsiAyarla(acik) {
            this.yatsiOnayi = false;
            this.yatsiAyari = acik ? this.yer.id : '';
            if (acik) localStorage.setItem('yatsi75', this.yer.id);
            else localStorage.removeItem('yatsi75');
            this.guncelle();
        },
        hicriDegistir() {
            this.hicriOnde = !this.hicriOnde;
            localStorage.setItem('hicriOnde', this.hicriOnde ? '1' : '0');
        },
        temaDegistir(id) {
            this.seciliTema = id;
            Tema.sec(id);
        },
        vakitDosyasi(yil) {
            const kimlik = this.yer.id;
            // Yerler 32'lik paketlerdedir (araclar/yerleri_indir.mjs).
            const paket = kimlik[0] + Math.floor(kimlik.slice(1) / 32);
            return dosyaAl(`takvim_verisi/${yil}/yerler/${paket}.json`, `${yil}/${kimlik}`, icerik => {
                if (!icerik[kimlik]) throw new Error(kimlik + " pakette yok");
                return Vakit.yilAc(icerik[kimlik], yil);
            });
        },
        hamVakitSatiri(anahtar) {
            const d = this.vakitDosyasi(anahtar.slice(0, 4));
            return d.satirlar ? d.satirlar[anahtar] : undefined;
        },
        vakitSatiri(anahtar) {
            const satir = this.hamVakitSatiri(anahtar);
            return satir && this.yatsi75 ? Vakit.yatsiAksamdanSonra(satir, YATSI_FARKI_DK) : satir;
        },
        guncelle() {
            const simdi = new Date();
            const yil = simdi.getFullYear();
            const bugun = Vakit.tarihAnahtari(simdi);

            // Saat ve tarih, veri olmasa da çalışır.
            this.saat = `${Vakit.ikiHane(simdi.getHours())}:${Vakit.ikiHane(simdi.getMinutes())}`;
            this.tarih = `${simdi.getDate()} ${aylar[simdi.getMonth()]} ${yil}`;
            this.gun = gunler[simdi.getDay()];
            this.guncellemeBildirimi = Ekran.guncellemeBildirimi(this.guncelleme, simdi);

            const olaylar = dosyaAl(`takvim_verisi/${yil}/tarihi_olaylar.json`).satirlar;
            this.seciliTarihiOlay = (olaylar && olaylar[bugun]) || {};
            this.seciliNamazVakti = this.vakitSatiri(bugun) || {};

            const durum = Vakit.hesapla(simdi, this.vakitSatiri);
            Vakit.VAKITLER.forEach(k => { this.vakitDurumlari[k] = !!durum && durum.aktif === k; });
            this.kalanNamazVakti = durum && durum.hedef ? Vakit.farkFormatla(durum.hedef - simdi) : "--:--:--";

            // Yanlış yılın vaktini göstermektense uyarı gösterilir.
            this.uyari = !durum && this.vakitDosyasi(yil).bitti
                ? (ICERIK_KOKU ? "Vakitler yüklenemedi. İnternet bağlantınızı kontrol edin." : `${yil} yılı namaz vakitleri yüklü değil. Lütfen uygulamayı güncelleyin.`) : "";

            // Vakit verisi uyarısı yoksa saat uyarıları gösterilir: yanlış saat, yanlış geri sayım demektir.
            if (!this.uyari) this.uyari = Ekran.saatUyarisi(this.saatFarki) || Ekran.dilimUyarisi(this.yer.ulke, simdi);

            // Yaklaşan dini gün; yıl sonunda ocak ayındakiler de görünsün diye bir hafta sonrasının yılına da bakılır.
            const diniGunler = [];
            new Set([yil, Vakit.gunEkle(simdi, 7).getFullYear()]).forEach(y => {
                const d = dosyaAl(`takvim_verisi/${y}/dini_gunler.json`);
                if (d.satirlar) diniGunler.push(...Object.values(d.satirlar));
            });
            this.diniGun = Ekran.diniGunMetni(diniGunler, bugun);

            // Yıl bitmeden, yalnızca ayarlar panelinde hatırlatılır.
            this.veriNotu = "";
            if (Vakit.gunEkle(simdi, 30).getFullYear() > yil) {
                const sonraki = this.vakitDosyasi(yil + 1);
                if (sonraki.bitti && !sonraki.satirlar) this.veriNotu = `${yil + 1} vakitleri henüz yüklenmedi.`;
                else if (this.uyari && sonraki.satirlar) this.uyari = `Bu bölgenin vakitleri 1 Ocak ${yil + 1} tarihinde başlayacak.`;
            }
        }
    },
    mounted() {
        Tema.liste().then(data => {
            this.temalar = data;
            // Seçili tema listeden kaldırılmışsa varsayılana döner.
            if (!data.some(t => t.id === this.seciliTema)) this.temaDegistir("klasik");
        })
            .catch(err => console.error("Temalar yüklenemedi:", err));

        // İki ekranlı kullanımda diğer pencerede yapılan seçim bu pencereye de yansır.
        window.addEventListener('storage', () => {
            this.yer = kayitliYer();
            this.yatsiAyari = localStorage.getItem('yatsi75') || '';
            this.hicriOnde = localStorage.getItem('hicriOnde') !== '0';
            this.seciliTema = Tema.secili();
            this.guncelle();
        });

        // dosyaAl geri çağrısı app değişkenini kullanır; atama bittikten sonra başlat.
        setTimeout(this.guncelle, 0);
        if (this.masaustu) {
            const durumAl = () => this.masaustu.durum().then(d => {
                const i = String(d.icerikSurumu); // YYYYAAGGSSDD
                this.surumNotu = `Sürüm ${d.surum} · İçerik ${i.slice(6, 8)}.${i.slice(4, 6)}.${i.slice(0, 4)}`;
                this.saatFarki = d.saatFarki;
                this.guncelleme = d.guncelleme;
            });
            // Eski program sürümlerinde bulunmaz.
            if (this.masaustu.guncellemeDinle) this.masaustu.guncellemeDinle(d => { this.guncelleme = d; });
            durumAl();
            setInterval(durumAl, 30000);
        }
        // Telefonda internet gelince ya da sayfaya dönülünce beklemeden yeniden denenir.
        if (ICERIK_KOKU) {
            const dene = () => { Object.values(dosyalar).forEach(d => { d.sonDeneme = 0; }); this.guncelle(); };
            window.addEventListener('online', dene);
            document.addEventListener('visibilitychange', () => { if (!document.hidden) dene(); });
        }
        // Kurulumdan sonraki ilk açılışta bölge seçimi hazır gelsin.
        if (new URLSearchParams(location.search).has('ayar')) this.toggleCitySelection();
        setInterval(this.guncelle, 1000);
    }
});
