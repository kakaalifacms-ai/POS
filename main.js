// ==========================================
// 1. IMPORT FIREBASE DAN QR CODE
// ==========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
  getFirestore,
  doc,
  collection,
  setDoc,
  onSnapshot,
  runTransaction
} from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import QRCode from "https://esm.sh/qrcode@1.5.3";


// ==========================================
// 2. FIREBASE CONFIG
// ==========================================

const firebaseConfig = {
  apiKey: "GUNAKAN_API_KEY_FIREBASE_GURU_YANG_VALID",
  authDomain: "rpl25-b6db4.firebaseapp.com",
  projectId: "rpl25-b6db4",
  storageBucket: "rpl25-b6db4.firebasestorage.app",
  messagingSenderId: "643920833293",
  appId: "1:643920833293:web:f5ac7fdc746e4e410d5e44"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);


// ==========================================
// 3. REFERENSI FIREBASE
// ==========================================

const saldoRef = doc(db, "pengaturan", "saldoKasirKaka");
const menuRef = collection(db, "menu_kaka");
const transaksiRef = collection(db, "transaksi");


// ==========================================
// 4. STATE
// ==========================================

let keranjang = {};
let subtotalHarga = 0;
let totalDiskon = 0;
let totalHarga = 0;

let trxIdSekarang = "";
let unsubscribeListener = null;

let prosesSedangBerjalan = false;
let sedangMemprosesPembayaran = false;

let suaraDiaktifkan = false;
let notifikasiSudahDitampilkan = false;
let pembayaranLunas = false;

let dataMenuTerbaru = [];


// ==========================================
// 5. FORMAT RUPIAH
// ==========================================

function formatRupiah(angka) {
  return "Rp" + Number(angka || 0).toLocaleString("id-ID");
}


// ==========================================
// 6. PANTAU SALDO
// ==========================================

onSnapshot(saldoRef, (snapshot) => {

  const data = snapshot.exists()
    ? snapshot.data()
    : { saldo: 0, totalPemasukan: 0 };

  document.getElementById("saldo-kasir").innerText =
    formatRupiah(data.saldo);

  document.getElementById("total-pemasukan").innerText =
    formatRupiah(data.totalPemasukan);

}, (error) => {
  console.error("Gagal mengambil saldo:", error);
});


// ==========================================
// 7. PANTAU MENU DAN STOK
// ==========================================

onSnapshot(menuRef, (snapshot) => {

  dataMenuTerbaru = snapshot.docs.map(dokumen => ({
    id: dokumen.id,
    ...dokumen.data()
  }));

  renderMenu();

}, (error) => {
  console.error("Gagal mengambil menu:", error);
});


// ==========================================
// 8. TAMPILKAN MENU
// ==========================================

function renderMenu() {

  const area = document.getElementById("menu-grid");

  area.innerHTML = "";

  if (dataMenuTerbaru.length === 0) {
    area.innerHTML =
      '<p class="keranjang-kosong">Belum ada menu.</p>';
    return;
  }

  dataMenuTerbaru.forEach(item => {

    const nama = String(item.nama || "");
    const harga = Number(item.harga || 0);
    const stok = Number(item.stok ?? 0);

    if (!nama || !Number.isSafeInteger(harga) || harga <= 0) {
      return;
    }

    const kartu = document.createElement("div");
    kartu.className = "menu-card";

    if (item.gambar) {
      const gambar = document.createElement("img");
      gambar.src = item.gambar;
      gambar.alt = nama;
      gambar.className = "menu-image";
      kartu.appendChild(gambar);
    }

    const judul = document.createElement("h3");
    judul.textContent = nama;

    const hargaTeks = document.createElement("p");
    hargaTeks.textContent = formatRupiah(harga);

    const stokTeks = document.createElement("small");
    stokTeks.className = "stok-menu";
    stokTeks.textContent = "Stok: " + stok;

    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.textContent = stok > 0 ? "+ Tambah" : "Stok habis";
    tombol.disabled = stok <= 0 || Boolean(trxIdSekarang) || prosesSedangBerjalan;

    tombol.addEventListener("click", () => {
      tambahKeKeranjang(item);
    });

    kartu.append(judul, hargaTeks, stokTeks, tombol);
    area.appendChild(kartu);

  });

}


// ==========================================
// 9. SUARA KASIR
// ==========================================

function aktifkanSuara() {

  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  window.speechSynthesis.resume();

  suaraDiaktifkan = true;
}


function suaraKasir(teks) {

  if (!("speechSynthesis" in window) || !suaraDiaktifkan) return;

  window.speechSynthesis.cancel();

  const ucapan = new SpeechSynthesisUtterance(teks);
  const daftarSuara = window.speechSynthesis.getVoices();

  const suaraIndonesia = daftarSuara.find(voice =>
    voice.lang.toLowerCase().startsWith("id")
  );

  if (suaraIndonesia) {
    ucapan.voice = suaraIndonesia;
  }

  ucapan.lang = "id-ID";
  ucapan.rate = 0.85;
  ucapan.pitch = 1;

  window.speechSynthesis.speak(ucapan);
}


// ==========================================
// 10. NOTIFIKASI PEMBAYARAN
// ==========================================

function notifikasiPembayaran(total, idTransaksi) {

  const notifikasi = document.getElementById("notifikasi-kasir");

  notifikasi.innerHTML = `
    <div style="font-size:40px;">✅</div>
    <h3>PEMBAYARAN BERHASIL!</h3>
    <p>Saldo masuk:</p>
    <h2>${formatRupiah(total)}</h2>
    <p>ID Transaksi:</p>
    <h3>${idTransaksi}</h3>
    <p>Status: <b>LUNAS</b></p>
  `;

  notifikasi.classList.remove("hidden");

  suaraKasir(
    "Pembayaran berhasil. Uang masuk sebesar " +
    Number(total).toLocaleString("id-ID") +
    " rupiah."
  );

  setTimeout(() => {
    notifikasi.classList.add("hidden");
  }, 5000);
}


// ==========================================
// 11. HITUNG PROMOSI
// ==========================================

function hitungTagihan() {

  subtotalHarga = 0;
  let jumlahBarang = 0;

  Object.values(keranjang).forEach(item => {

    subtotalHarga += item.harga * item.jumlah;
    jumlahBarang += item.jumlah;

  });

  totalDiskon = jumlahBarang >= 10
    ? Math.round(subtotalHarga * 0.10)
    : 0;

  totalHarga = subtotalHarga - totalDiskon;

  return jumlahBarang;
}


// ==========================================
// 12. RENDER KERANJANG
// ==========================================

function renderKeranjang() {

  const area = document.getElementById("daftar-keranjang");
  const daftar = Object.values(keranjang);

  if (daftar.length === 0) {

    area.innerHTML =
      '<p class="keranjang-kosong">Belum ada pesanan.</p>';

  } else {

    area.innerHTML = "";

    daftar.forEach(item => {

      const baris = document.createElement("div");
      baris.className = "item-keranjang";

      const namaItem = document.createElement("span");
      namaItem.textContent =
        `${item.nama} × ${item.jumlah}`;

      const kanan = document.createElement("div");
      kanan.className = "item-kanan";

      const harga = document.createElement("strong");
      harga.textContent =
        formatRupiah(item.harga * item.jumlah);

      const stok = document.createElement("small");
      stok.textContent =
        "Sisa stok: " + item.stok;

      kanan.append(harga, stok);
      baris.append(namaItem, kanan);

      area.appendChild(baris);

    });

  }

  const jumlahBarang = hitungTagihan();

  document.getElementById("subtotal-harga").innerText =
    formatRupiah(subtotalHarga);

  document.getElementById("diskon-harga").innerText =
    totalDiskon > 0
      ? "- " + formatRupiah(totalDiskon)
      : formatRupiah(0);

  document.getElementById("total-harga").innerText =
    formatRupiah(totalHarga);

  document.getElementById("info-promosi").innerText =
    jumlahBarang >= 10
      ? "🎉 Diskon 10% berhasil diterapkan!"
      : `🎁 Tambah ${10 - jumlahBarang} barang lagi untuk diskon 10%.`;

  document.getElementById("btn-bayar").disabled =
    totalHarga <= 0 || Boolean(trxIdSekarang) || prosesSedangBerjalan;

}


// ==========================================
// 13. TAMBAH MENU KE KERANJANG
// ==========================================

function tambahKeKeranjang(menu) {

  if (prosesSedangBerjalan || trxIdSekarang) return;

  const id = menu.id;
  const stokTersedia = Number(menu.stok ?? 0);

  const jumlahDiKeranjang = keranjang[id]?.jumlah || 0;

  if (jumlahDiKeranjang >= stokTersedia) {
    alert("Stok produk tidak mencukupi!");
    return;
  }

  if (!keranjang[id]) {

    keranjang[id] = {
      menuId: id,
      nama: menu.nama,
      harga: Number(menu.harga),
      hargaModal: Number(menu.hargaModal || 0),
      jumlah: 0,
      stok: stokTersedia
    };

  }

  keranjang[id].jumlah++;

  renderKeranjang();
}


// ==========================================
// 14. RESET KERANJANG
// ==========================================

window.resetKeranjang = function() {

  if (prosesSedangBerjalan) return;

  if (trxIdSekarang && !pembayaranLunas) {
    alert("Transaksi masih menunggu pembayaran.");
    return;
  }

  if (unsubscribeListener) {
    unsubscribeListener();
    unsubscribeListener = null;
  }

  keranjang = {};

  subtotalHarga = 0;
  totalDiskon = 0;
  totalHarga = 0;

  trxIdSekarang = "";
  pembayaranLunas = false;
  notifikasiSudahDitampilkan = false;

  document.getElementById("qr-section").classList.add("hidden");
  document.getElementById("notifikasi-kasir").classList.add("hidden");

  renderKeranjang();
  renderMenu();
};


// ==========================================
// 15. BUAT TRANSAKSI QR
// ==========================================

window.buatTransaksiQR = async function() {

  if (prosesSedangBerjalan || totalHarga <= 0 || trxIdSekarang) {
    return;
  }

  prosesSedangBerjalan = true;
  aktifkanSuara();

  const jumlahBarang = hitungTagihan();

  const itemTransaksi = Object.values(keranjang).map(item => ({
    menuId: item.menuId,
    nama: item.nama,
    harga: item.harga,
    hargaModal: item.hargaModal,
    jumlah: item.jumlah
  }));

  const subtotal = subtotalHarga;
  const diskon = totalDiskon;
  const total = totalHarga;

  document.getElementById("btn-bayar").disabled = true;

  try {

    const dokumenBaru = doc(collection(db, "transaksi"));

    trxIdSekarang = "TRX-" + dokumenBaru.id;

    const refTrx = doc(db, "transaksi", trxIdSekarang);

    document.getElementById("tx-id-display").innerText =
      trxIdSekarang;

    document.getElementById("qr-section").classList.remove("hidden");

    const canvas = document.getElementById("qr-canvas");

    await QRCode.toCanvas(canvas, trxIdSekarang, {
      width: 180,
      margin: 2,
      errorCorrectionLevel: "H"
    });

    await setDoc(refTrx, {

      pemilikKasir: "kaka",

      total: total,
      subtotal: subtotal,
      diskon: diskon,
      jumlahBarang: jumlahBarang,

      items: itemTransaksi,

      status: "takterbayar",

      saldoDiproses: false,
      stokDiproses: false,

      waktuBuat: Date.now()

    });

    pembayaranLunas = false;
    notifikasiSudahDitampilkan = false;

    listenStatusPembayaran(trxIdSekarang);

  } catch (error) {

    console.error("Gagal membuat transaksi:", error);

    alert("Gagal membuat transaksi. Periksa Firebase dan koneksi internet.");

    trxIdSekarang = "";

    document.getElementById("qr-section").classList.add("hidden");

  } finally {

    prosesSedangBerjalan = false;

    renderKeranjang();
    renderMenu();

  }

};


// ==========================================
// 16. PROSES SALDO DAN STOK
// ==========================================

async function prosesPembayaranLunas(trxId) {

  const refTrx = doc(db, "transaksi", trxId);

  return await runTransaction(db, async (transaction) => {

    const trxSnapshot = await transaction.get(refTrx);

    if (!trxSnapshot.exists()) return false;

    const dataTrx = trxSnapshot.data();

    if (dataTrx.status !== "terbayar") return false;

    if (
      dataTrx.saldoDiproses === true &&
      dataTrx.stokDiproses === true
    ) {
      return false;
    }

    if (
      dataTrx.saldoDiproses === true ||
      dataTrx.stokDiproses === true
    ) {
      throw new Error(
        "Status pemrosesan saldo dan stok tidak cocok. Perlu pemeriksaan admin."
      );
    }

    if (dataTrx.pemilikKasir !== "kaka") {
      return false;
    }

    const total = Number(dataTrx.total);

    if (!Number.isSafeInteger(total) || total <= 0) {
      throw new Error("Total transaksi tidak valid.");
    }

    const daftarItem = dataTrx.items || [];

    if (!daftarItem.length) {
      throw new Error("Data barang transaksi kosong.");
    }

    // Baca semua dokumen produk dahulu.
    const produkUntukDiproses = [];

    for (const item of daftarItem) {

      const menuId = item.menuId;
      const jumlah = Number(item.jumlah);

      if (!menuId || !Number.isSafeInteger(jumlah) || jumlah <= 0) {
        throw new Error("Data produk transaksi tidak valid.");
      }

      const refMenu = doc(db, "menu_kaka", menuId);
      const snapshotMenu = await transaction.get(refMenu);

      if (!snapshotMenu.exists()) {
        throw new Error("Produk tidak ditemukan: " + item.nama);
      }

      const dataMenu = snapshotMenu.data();
      const stokLama = Number(dataMenu.stok ?? 0);

      if (!Number.isSafeInteger(stokLama) || stokLama < jumlah) {
        throw new Error("Stok tidak cukup untuk: " + item.nama);
      }

      produkUntukDiproses.push({
        refMenu,
        stokBaru: stokLama - jumlah
      });

    }

    // Baca saldo sebelum menulis data.
    const saldoSnapshot = await transaction.get(saldoRef);

    const saldoLama = saldoSnapshot.exists()
      ? Number(saldoSnapshot.data().saldo || 0)
      : 0;

    const pemasukanLama = saldoSnapshot.exists()
      ? Number(saldoSnapshot.data().totalPemasukan || 0)
      : 0;

    if (
      !Number.isSafeInteger(saldoLama) ||
      !Number.isSafeInteger(pemasukanLama)
    ) {
      throw new Error("Data saldo tidak valid.");
    }

    // Hitung modal barang.
    const totalModal = daftarItem.reduce((hasil, item) => {

      return hasil +
        Number(item.hargaModal || 0) *
        Number(item.jumlah || 0);

    }, 0);

    const keuntungan = total - totalModal;

    // Kurangi stok.
    produkUntukDiproses.forEach(produk => {

      transaction.update(produk.refMenu, {
        stok: produk.stokBaru,
        diperbarui: Date.now()
      });

    });

    // Tambahkan saldo dan pemasukan.
    transaction.set(saldoRef, {

      saldo: saldoLama + total,
      totalPemasukan: pemasukanLama + total,
      diperbarui: Date.now()

    }, { merge: true });

    // Tandai transaksi sudah diproses.
    transaction.update(refTrx, {

      saldoDiproses: true,
      stokDiproses: true,

      totalModal: totalModal,
      keuntungan: keuntungan,

      waktuSaldoMasuk: Date.now()

    });

    return true;

  });

}


// ==========================================
// 17. PANTAU STATUS PEMBAYARAN
// ==========================================

function listenStatusPembayaran(trxId) {

  const refTrx = doc(db, "transaksi", trxId);

  unsubscribeListener = onSnapshot(refTrx, async (snapshot) => {

    if (!snapshot.exists()) return;

    const data = snapshot.data();

    if (data.status !== "terbayar") return;

    document.getElementById("status-box").className =
      "status-box status-success";

    document.getElementById("status-teks").innerText =
      "🥳 PEMBAYARAN LUNAS";

    document.getElementById("qr-canvas").style.opacity = "0.2";

    pembayaranLunas = true;

    if (
      data.saldoDiproses === true &&
      data.stokDiproses === true
    ) {

      if (!notifikasiSudahDitampilkan) {
        notifikasiSudahDitampilkan = true;
        notifikasiPembayaran(data.total, trxId);
      }

      if (unsubscribeListener) {
        unsubscribeListener();
        unsubscribeListener = null;
      }

      return;
    }

    if (sedangMemprosesPembayaran) return;

    sedangMemprosesPembayaran = true;

    try {

      const berhasil = await prosesPembayaranLunas(trxId);

      if (berhasil) {
        notifikasiSudahDitampilkan = true;
        notifikasiPembayaran(data.total, trxId);
      }

    } catch (error) {

      console.error("Gagal memproses pembayaran:", error);

      alert(
        "Pembayaran sudah terdeteksi, tetapi stok/saldo belum berhasil diproses. Hubungi admin untuk pemeriksaan."
      );

    } finally {

      sedangMemprosesPembayaran = false;

    }

  }, (error) => {
    console.error("Listener pembayaran gagal:", error);
  });

}


// ==========================================
// 18. LAPORAN PENJUALAN
// ==========================================

let semuaTransaksiKaka = [];

onSnapshot(transaksiRef, (snapshot) => {

  semuaTransaksiKaka = snapshot.docs
    .map(dokumen => ({
      id: dokumen.id,
      ...dokumen.data()
    }))
    .filter(item =>
      item.pemilikKasir === "kaka" &&
      item.status === "terbayar" &&
      item.saldoDiproses === true &&
      item.stokDiproses === true
    );

  renderLaporan();

}, (error) => {
  console.error("Gagal mengambil laporan:", error);
});


// ==========================================
// 19. FILTER PERIODE LAPORAN
// ==========================================

document.getElementById("filter-periode")
  .addEventListener("change", renderLaporan);


function renderLaporan() {

  const periode =
    document.getElementById("filter-periode").value;

  const sekarang = new Date();
  const awal = new Date(sekarang);

  if (periode === "hari") {
    awal.setHours(0, 0, 0, 0);
  }

  if (periode === "minggu") {
    awal.setDate(awal.getDate() - 6);
    awal.setHours(0, 0, 0, 0);
  }

  if (periode === "bulan") {
    awal.setDate(awal.getDate() - 29);
    awal.setHours(0, 0, 0, 0);
  }

  const transaksi = semuaTransaksiKaka.filter(item => {

    if (periode === "semua") return true;

    const waktu = Number(item.waktuSaldoMasuk || item.waktuBuat || 0);

    return waktu >= awal.getTime();

  });

  let totalPenjualan = 0;
  let totalModal = 0;
  let totalKeuntungan = 0;

  const produkTerjual = {};

  transaksi.forEach(item => {

    totalPenjualan += Number(item.total || 0);
    totalModal += Number(item.totalModal || 0);
    totalKeuntungan += Number(item.keuntungan || 0);

    (item.items || []).forEach(produk => {

      if (!produkTerjual[produk.nama]) {
        produkTerjual[produk.nama] = {
          jumlah: 0,
          penjualan: 0
        };
      }

      produkTerjual[produk.nama].jumlah +=
        Number(produk.jumlah || 0);

      produkTerjual[produk.nama].penjualan +=
        Number(produk.harga || 0) *
        Number(produk.jumlah || 0);

    });

  });

  const margin = totalPenjualan > 0
    ? (totalKeuntungan / totalPenjualan) * 100
    : 0;

  document.getElementById("laporan-transaksi").innerText =
    transaksi.length;

  document.getElementById("laporan-penjualan").innerText =
    formatRupiah(totalPenjualan);

  document.getElementById("laporan-modal").innerText =
    formatRupiah(totalModal);

  document.getElementById("laporan-keuntungan").innerText =
    formatRupiah(totalKeuntungan);

  document.getElementById("laporan-margin").innerText =
    margin.toFixed(1) + "%";

  const area = document.getElementById("laporan-produk");

  const daftarProduk = Object.entries(produkTerjual);

  if (daftarProduk.length === 0) {
    area.innerHTML =
      '<p class="keranjang-kosong">Belum ada penjualan pada periode ini.</p>';
    return;
  }

  area.innerHTML = daftarProduk.map(([nama, data]) => `

    <div class="data-card">
      <div>
        <h3>${nama}</h3>
        <p>Terjual: ${data.jumlah} barang</p>
        <small>Penjualan kotor produk: ${formatRupiah(data.penjualan)}</small>
      </div>
    </div>

  `).join("");

}