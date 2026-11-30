
// ==========================================
// 1. IMPORT FIREBASE
// ==========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
  getFirestore,
  collection,
  onSnapshot
} from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";


// ==========================================
// 2. KONFIGURASI FIREBASE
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
// 3. REFERENSI FIRESTORE
// ==========================================

const transaksiRef = collection(db, "transaksi");

let semuaTransaksiKaka = [];


// ==========================================
// 4. FORMAT RUPIAH
// ==========================================

function formatRupiah(angka) {
  return "Rp" + Number(angka || 0).toLocaleString("id-ID");
}


// ==========================================
// 5. AMBIL DATA TRANSAKSI FIREBASE
// ==========================================

onSnapshot(transaksiRef, (snapshot) => {

  semuaTransaksiKaka = [];

  snapshot.forEach((dokumen) => {

    const data = dokumen.data();

    // Hanya transaksi milik Kaka yang sudah berhasil
    if (
      data.pemilikKasir === "kaka" &&
      data.status === "terbayar" &&
      data.saldoDiproses === true &&
      data.stokDiproses === true
    ) {
      semuaTransaksiKaka.push(data);
    }

  });

  renderLaporan();

}, (error) => {

  console.error("Gagal mengambil laporan:", error);

  document.getElementById("laporan-produk").innerHTML =
    '<p class="keranjang-kosong">Gagal memuat laporan. Periksa koneksi dan aturan Firestore.</p>';

});


// ==========================================
// 6. FILTER PERIODE LAPORAN
// ==========================================

document.getElementById("filter-periode").addEventListener("change", () => {
  renderLaporan();
});


// ==========================================
// 7. TAMPILKAN LAPORAN
// ==========================================

function renderLaporan() {

  const filter = document.getElementById("filter-periode").value;

  const sekarang = new Date();

  let transaksiTerpilih = semuaTransaksiKaka.filter((trx) => {

    const waktu = Number(trx.waktuSaldoMasuk || trx.waktuBuat || 0);

    if (!waktu) return false;

    const tanggal = new Date(waktu);

    if (filter === "hari") {
      return tanggal.toDateString() === sekarang.toDateString();
    }

    if (filter === "minggu") {
      const batas = new Date(sekarang);
      batas.setDate(sekarang.getDate() - 7);
      batas.setHours(0, 0, 0, 0);

      return tanggal >= batas && tanggal <= sekarang;
    }

    if (filter === "bulan") {
      const batas = new Date(sekarang);
      batas.setDate(sekarang.getDate() - 30);
      batas.setHours(0, 0, 0, 0);

      return tanggal >= batas && tanggal <= sekarang;
    }

    return true;

  });


  // ========================================
  // 8. HITUNG TOTAL PENJUALAN DAN MODAL
  // ========================================

  let totalPenjualan = 0;
  let totalModal = 0;
  let totalKeuntungan = 0;

  const daftarProduk = {};

  transaksiTerpilih.forEach((trx) => {

    totalPenjualan += Number(trx.total || 0);

    totalModal += Number(trx.totalModal || 0);

    totalKeuntungan += Number(
      trx.keuntungan ??
      (Number(trx.total || 0) - Number(trx.totalModal || 0))
    );

    // ======================================
    // 9. HITUNG PRODUK TERJUAL
    // ======================================

    (trx.items || []).forEach((item) => {

      const nama = item.nama || "Produk tanpa nama";
      const jumlah = Number(item.jumlah || 0);
      const harga = Number(item.harga || 0);
      const hargaModal = Number(item.hargaModal || 0);

      if (!daftarProduk[nama]) {
        daftarProduk[nama] = {
          jumlah: 0,
          penjualan: 0,
          modal: 0
        };
      }

      daftarProduk[nama].jumlah += jumlah;
      daftarProduk[nama].penjualan += harga * jumlah;
      daftarProduk[nama].modal += hargaModal * jumlah;

    });

  });


  // ========================================
  // 10. HITUNG MARGIN KEUNTUNGAN
  // ========================================

  const margin = totalPenjualan > 0
    ? (totalKeuntungan / totalPenjualan) * 100
    : 0;


  // ========================================
  // 11. TAMPILKAN ANGKA DASHBOARD
  // ========================================

  document.getElementById("laporan-transaksi").textContent =
    transaksiTerpilih.length;

  document.getElementById("laporan-penjualan").textContent =
    formatRupiah(totalPenjualan);

  document.getElementById("laporan-modal").textContent =
    formatRupiah(totalModal);

  document.getElementById("laporan-keuntungan").textContent =
    formatRupiah(totalKeuntungan);

  document.getElementById("laporan-margin").textContent =
    margin.toFixed(1) + "%";


  // ========================================
  // 12. TAMPILKAN RINCIAN PRODUK
  // ========================================

  const wadahProduk = document.getElementById("laporan-produk");

  const produkArray = Object.entries(daftarProduk);

  if (produkArray.length === 0) {

    wadahProduk.innerHTML =
      '<p class="keranjang-kosong">Belum ada produk terjual pada periode ini.</p>';

    return;
  }

  // Urutkan dari jumlah terjual terbanyak
  produkArray.sort((a, b) => b[1].jumlah - a[1].jumlah);

  wadahProduk.innerHTML = produkArray.map(([nama, data]) => {

    return `
      <div class="produk-laporan">
        <div>
          <strong>${nama}</strong>
          <div>${data.jumlah} barang terjual</div>
        </div>

        <strong>${formatRupiah(data.penjualan)}</strong>
      </div>
    `;

  }).join("");

}
