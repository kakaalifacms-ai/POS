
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
// 5. FORMAT WAKTU
// ==========================================

function ambilTimestamp(nilai) {

  if (!nilai) return 0;

  if (typeof nilai === "number") {
    return nilai;
  }

  if (nilai instanceof Date) {
    return nilai.getTime();
  }

  if (typeof nilai.toMillis === "function") {
    return nilai.toMillis();
  }

  return 0;
}


function formatWaktu(nilai) {

  const waktu = ambilTimestamp(nilai);

  if (!waktu) return "-";

  return new Date(waktu).toLocaleString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

}


// ==========================================
// 6. AMANKAN TEKS HTML
// ==========================================

function escapeHTML(teks) {

  return String(teks ?? "").replace(/[&<>"']/g, (karakter) => {
    const pengganti = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return pengganti[karakter];
  });

}


// ==========================================
// 7. AMBIL DATA TRANSAKSI FIREBASE
// ==========================================

onSnapshot(transaksiRef, (snapshot) => {

  semuaTransaksiKaka = [];

  snapshot.forEach((dokumen) => {

    const data = dokumen.data();

    // Hanya transaksi milik Kaka
    if (data.pemilikKasir === "kaka") {

      semuaTransaksiKaka.push({
        id: dokumen.id,
        ...data
      });

    }

  });

  // Urutkan transaksi terbaru di atas
  semuaTransaksiKaka.sort((a, b) => {

    const waktuA = ambilTimestamp(
      a.waktuSaldoMasuk || a.waktuBuat
    );

    const waktuB = ambilTimestamp(
      b.waktuSaldoMasuk || b.waktuBuat
    );

    return waktuB - waktuA;

  });

  renderLaporan();
  renderRiwayatTransaksi();

}, (error) => {

  console.error("Gagal mengambil transaksi:", error);

  document.getElementById("laporan-produk").innerHTML =
    '<p class="keranjang-kosong">Gagal memuat laporan.</p>';

  document.getElementById("riwayat-transaksi").innerHTML =
    '<tr><td colspan="4">Gagal memuat riwayat transaksi.</td></tr>';

});


// ==========================================
// 8. FILTER PERIODE LAPORAN
// ==========================================

document.getElementById("filter-periode").addEventListener("change", () => {
  renderLaporan();
});


// ==========================================
// 9. FILTER TRANSAKSI BERHASIL
// ==========================================

function ambilTransaksiBerhasil() {

  return semuaTransaksiKaka.filter((trx) => {

    return (
      trx.status === "terbayar" &&
      trx.saldoDiproses === true &&
      trx.stokDiproses === true
    );

  });

}


// ==========================================
// 10. TAMPILKAN DASHBOARD PENJUALAN
// ==========================================

function renderLaporan() {

  const filter = document.getElementById("filter-periode").value;

  const sekarang = new Date();

  const transaksiTerpilih = ambilTransaksiBerhasil().filter((trx) => {

    const waktu = ambilTimestamp(
      trx.waktuSaldoMasuk || trx.waktuBuat
    );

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
  // 11. HITUNG PENJUALAN, MODAL, KEUNTUNGAN
  // ========================================

  let totalPenjualan = 0;
  let totalModal = 0;
  let totalKeuntungan = 0;

  const daftarProduk = {};

  transaksiTerpilih.forEach((trx) => {

    const penjualan = Number(trx.total || 0);
    const modal = Number(trx.totalModal || 0);

    totalPenjualan += penjualan;
    totalModal += modal;

    totalKeuntungan += Number(
      trx.keuntungan ?? (penjualan - modal)
    );


    // ======================================
    // 12. HITUNG PRODUK TERJUAL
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
  // 13. HITUNG MARGIN
  // ========================================

  const margin = totalPenjualan > 0
    ? (totalKeuntungan / totalPenjualan) * 100
    : 0;


  // ========================================
  // 14. TAMPILKAN ANGKA DASHBOARD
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
  // 15. TAMPILKAN RINCIAN PRODUK
  // ========================================

  const wadahProduk = document.getElementById("laporan-produk");

  const produkArray = Object.entries(daftarProduk);

  if (produkArray.length === 0) {

    wadahProduk.innerHTML =
      '<p class="keranjang-kosong">Belum ada produk terjual pada periode ini.</p>';

  } else {

    produkArray.sort((a, b) => b[1].jumlah - a[1].jumlah);

    wadahProduk.innerHTML = produkArray.map(([nama, data]) => {

      return `
        <div class="produk-laporan">
          <div>
            <strong>${escapeHTML(nama)}</strong>
            <div>${data.jumlah} barang terjual</div>
          </div>

          <strong>${formatRupiah(data.penjualan)}</strong>
        </div>
      `;

    }).join("");

  }

}


// ==========================================
// 16. TAMPILKAN RIWAYAT TRANSAKSI MASUK
// ==========================================

function renderRiwayatTransaksi() {

  const wadah = document.getElementById("riwayat-transaksi");

  if (semuaTransaksiKaka.length === 0) {

    wadah.innerHTML = `
      <tr>
        <td colspan="4" class="keranjang-kosong">
          Belum ada riwayat transaksi.
        </td>
      </tr>
    `;

    return;
  }


  wadah.innerHTML = semuaTransaksiKaka.map((trx) => {

    const id = escapeHTML(trx.id);

    const total = formatRupiah(trx.total || 0);

    const waktu = formatWaktu(
      trx.waktuSaldoMasuk || trx.waktuBuat
    );

    let statusTeks = trx.status || "Tidak diketahui";
    let statusClass = "status-lain";

    if (statusTeks === "terbayar") {

      statusTeks = "Terbayar";
      statusClass = "status-terbayar";

    } else if (statusTeks === "takterbayar") {

      statusTeks = "Belum dibayar";
      statusClass = "status-pending";

    }

    return `
      <tr>
        <td>${id}</td>
        <td>${total}</td>
        <td>
          <span class="status-riwayat ${statusClass}">
            ${escapeHTML(statusTeks)}
          </span>
        </td>
        <td>${waktu}</td>
      </tr>
    `;

  }).join("");

}
