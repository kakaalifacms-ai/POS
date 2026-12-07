
// ==========================================
// 1. IMPORT FIREBASE
// ==========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  doc,
  updateDoc,
  deleteDoc
} from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";



 // ==========================================
 // 2. FIREBASE CONFIG - MILIK KAKA
 // ==========================================

const firebaseConfig = {
  apiKey: "AIzaSyC_1XwbW-9zcNkRJXIQr4N1GgAyzQr6O2g",
  authDomain: "uasgenap2026-549f7.firebaseapp.com",
  projectId: "uasgenap2026-549f7",
  storageBucket: "uasgenap2026-549f7.firebasestorage.app",
  messagingSenderId: "560108074909",
  appId: "1:560108074909:web:50c7719780334c88bee174",
  measurementId: "G-E2WG6980GN"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);


// ==========================================
// 3. REFERENSI FIRESTORE
// ==========================================

const transaksiRef = collection(db, "transaksi");

const biayaUsahaRef = collection(
  db,
  "biaya_usaha_kaka"
);

let semuaTransaksiKaka = [];
let semuaBiayaUsaha = [];

let biayaSedangDiedit = null;


// ==========================================
// 4. FORMAT RUPIAH
// ==========================================

function formatRupiah(angka) {

  return "Rp" + Number(angka || 0).toLocaleString("id-ID");

}


// ==========================================
// 5. FORMAT TIMESTAMP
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
// 7. AMBIL TRANSAKSI DARI FIREBASE
// ==========================================

onSnapshot(transaksiRef, (snapshot) => {

  semuaTransaksiKaka = [];

  snapshot.forEach((dokumen) => {

    const data = dokumen.data();

    if (data.pemilikKasir === "kaka") {

      semuaTransaksiKaka.push({

        id: dokumen.id,
        ...data

      });

    }

  });


  // Urutkan transaksi terbaru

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

  document.getElementById("laporan-produk").textContent =
    "Gagal memuat laporan.";

  document.getElementById("riwayat-transaksi").innerHTML =
    '<tr><td colspan="5">Gagal memuat riwayat transaksi.</td></tr>';

});


// ==========================================
// 8. FILTER PERIODE
// ==========================================

document.getElementById("filter-periode").addEventListener("change", () => {

  renderLaporan();

});


// ==========================================
// 9. AMBIL TRANSAKSI BERHASIL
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
// 10. FILTER DATA LAPORAN
// ==========================================

function filterTransaksiLaporan() {

  const filter = document.getElementById("filter-periode").value;

  const sekarang = new Date();

  return ambilTransaksiBerhasil().filter((trx) => {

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

}


// ==========================================
// 11. DASHBOARD PENJUALAN
// ==========================================

function renderLaporan() {

  const transaksiTerpilih = filterTransaksiLaporan();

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
    // HITUNG KEUNTUNGAN PRODUK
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
          modal: 0,
          keuntungan: 0

        };

      }


      daftarProduk[nama].jumlah += jumlah;

      daftarProduk[nama].penjualan += harga * jumlah;

      daftarProduk[nama].modal += hargaModal * jumlah;

      daftarProduk[nama].keuntungan +=
        (harga - hargaModal) * jumlah;

    });

  });


  // ======================================
  // HITUNG MARGIN KEUNTUNGAN
  // ======================================

  const margin = totalPenjualan > 0

    ? (totalKeuntungan / totalPenjualan) * 100

    : 0;


  // ======================================
  // TAMPILKAN DASHBOARD
  // ======================================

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


  // ======================================
  // RINCIAN PRODUK TERJUAL
  // ======================================

  const wadahProduk = document.getElementById("laporan-produk");

  const produkArray = Object.entries(daftarProduk);


  if (produkArray.length === 0) {

    wadahProduk.innerHTML =
      '<p class="keranjang-kosong">Belum ada produk terjual pada periode ini.</p>';

    return;

  }


  produkArray.sort((a, b) => b[1].jumlah - a[1].jumlah);


  wadahProduk.innerHTML = produkArray.map(([nama, data]) => {

    return `

      <div class="produk-laporan">

        <div>

          <strong>${escapeHTML(nama)}</strong>

          <div>${data.jumlah} barang terjual</div>

          <small>Modal: ${formatRupiah(data.modal)}</small>

        </div>

        <div>

          <strong>${formatRupiah(data.penjualan)}</strong>

          <div style="color:#16a34a;">

            Untung: ${formatRupiah(data.keuntungan)}

          </div>

        </div>

      </div>

    `;

  }).join("");

}


// ==========================================
// 12. RIWAYAT TRANSAKSI MASUK
// ==========================================

function renderRiwayatTransaksi() {

  const wadah = document.getElementById("riwayat-transaksi");


  if (semuaTransaksiKaka.length === 0) {

    wadah.innerHTML = `

      <tr>

        <td colspan="5">Belum ada riwayat transaksi.</td>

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

        <td>${escapeHTML(waktu)}</td>

        <td>

          <button

            type="button"

            class="btn-hapus-biaya"

            data-hapus-transaksi="${id}">

            🗑️ Hapus

          </button>

        </td>

      </tr>

    `;

  }).join("");

}


// ==========================================
// 13. REFERENSI FORM BIAYA USAHA
// ==========================================

const formBiaya = document.getElementById("form-biaya-usaha");

const inputKategori = document.getElementById("biaya-kategori");

const inputNama = document.getElementById("biaya-nama");

const inputJumlah = document.getElementById("biaya-jumlah");

const inputTotal = document.getElementById("biaya-total");

const btnSimpanBiaya = document.getElementById("btn-simpan-biaya");

const btnBatalEdit = document.getElementById("btn-batal-edit-biaya");

const daftarBiaya = document.getElementById("daftar-biaya-usaha");


// ==========================================
// 14. AMBIL DATA BIAYA USAHA
// ==========================================

onSnapshot(biayaUsahaRef, (snapshot) => {

  semuaBiayaUsaha = [];

  snapshot.forEach((dokumen) => {

    semuaBiayaUsaha.push({

      id: dokumen.id,
      ...dokumen.data()

    });

  });


  renderBiayaUsaha();

}, (error) => {

  console.error("Gagal mengambil biaya usaha:", error);

  daftarBiaya.innerHTML =
    '<tr><td colspan="5">Gagal memuat data biaya.</td></tr>';

});


// ==========================================
// 15. TAMPILKAN BIAYA USAHA
// ==========================================

function renderBiayaUsaha() {

  let totalBahan = 0;

  let totalPerlengkapan = 0;


  semuaBiayaUsaha.forEach((data) => {

    const biaya = Number(data.biaya || 0);


    if (data.kategori === "Bahan baku") {

      totalBahan += biaya;

    }


    if (data.kategori === "Perlengkapan") {

      totalPerlengkapan += biaya;

    }

  });


  document.getElementById("total-modal-bahan").textContent =
    formatRupiah(totalBahan);

  document.getElementById("total-modal-perlengkapan").textContent =
    formatRupiah(totalPerlengkapan);

  document.getElementById("total-biaya-usaha").textContent =
    formatRupiah(totalBahan + totalPerlengkapan);


  if (semuaBiayaUsaha.length === 0) {

    daftarBiaya.innerHTML = `

      <tr>

        <td colspan="5">Belum ada data biaya usaha.</td>

      </tr>

    `;

    return;

  }


  daftarBiaya.innerHTML = semuaBiayaUsaha.map((data) => {

    return `

      <tr>

        <td>${escapeHTML(data.kategori)}</td>

        <td>${escapeHTML(data.nama)}</td>

        <td>

          ${Number(data.jumlahHasil || 0).toLocaleString("id-ID")}

        </td>

        <td>${formatRupiah(data.biaya)}</td>

        <td>

          <div class="aksi-biaya">

            <button

              type="button"

              class="btn-edit-biaya"

              data-edit-biaya="${escapeHTML(data.id)}">

              Edit

            </button>


            <button

              type="button"

              class="btn-hapus-biaya"

              data-hapus-biaya="${escapeHTML(data.id)}">

              Hapus

            </button>

          </div>

        </td>

      </tr>

    `;

  }).join("");

}


// ==========================================
// 16. SIMPAN DAN EDIT BIAYA
// ==========================================

formBiaya.addEventListener("submit", async (event) => {

  event.preventDefault();


  const kategori = inputKategori.value;

  const nama = inputNama.value.trim();

  const jumlahHasil = Number(inputJumlah.value);

  const biaya = Number(inputTotal.value);


  if (

    !nama ||

    !Number.isFinite(jumlahHasil) ||

    !Number.isFinite(biaya) ||

    jumlahHasil < 0 ||

    biaya < 0

  ) {

    alert("Periksa kembali data biaya usaha.");

    return;

  }


  btnSimpanBiaya.disabled = true;


  try {

    const dataBiaya = {

      kategori,

      nama,

      jumlahHasil,

      biaya,

      waktu: Date.now()

    };


    if (biayaSedangDiedit) {

      await updateDoc(

        doc(db, "biaya_usaha_kaka", biayaSedangDiedit),

        dataBiaya

      );

      alert("Data biaya berhasil diperbarui!");


    } else {

      await addDoc(biayaUsahaRef, dataBiaya);

      alert("Biaya usaha berhasil disimpan!");

    }


    formBiaya.reset();

    biayaSedangDiedit = null;

    btnSimpanBiaya.textContent = "+ Simpan Biaya";

    btnBatalEdit.hidden = true;


  } catch (error) {

    console.error("Gagal menyimpan biaya:", error);

    alert("Gagal menyimpan data. Periksa koneksi dan aturan Firebase.");

  } finally {

    btnSimpanBiaya.disabled = false;

  }

});


// ==========================================
// 17. EDIT DAN HAPUS BIAYA USAHA
// ==========================================

daftarBiaya.addEventListener("click", async (event) => {

  const tombolEdit = event.target.closest("[data-edit-biaya]");

  const tombolHapus = event.target.closest("[data-hapus-biaya]");


  // ========================================
  // EDIT DATA
  // ========================================

  if (tombolEdit) {

    const id = tombolEdit.dataset.editBiaya;

    const data = semuaBiayaUsaha.find((item) => item.id === id);

    if (!data) return;


    biayaSedangDiedit = id;

    inputKategori.value = data.kategori;

    inputNama.value = data.nama;

    inputJumlah.value = data.jumlahHasil;

    inputTotal.value = data.biaya;


    btnSimpanBiaya.textContent = "Simpan Perubahan";

    btnBatalEdit.hidden = false;


    formBiaya.scrollIntoView({

      behavior: "smooth",

      block: "center"

    });

  }


  // ========================================
  // HAPUS DATA BIAYA
  // ========================================

  if (tombolHapus) {

    const id = tombolHapus.dataset.hapusBiaya;

    const yakin = confirm("Yakin ingin menghapus biaya ini?");

    if (!yakin) return;


    try {

      await deleteDoc(

        doc(db, "biaya_usaha_kaka", id)

      );


      if (biayaSedangDiedit === id) {

        formBiaya.reset();

        biayaSedangDiedit = null;

        btnSimpanBiaya.textContent = "+ Simpan Biaya";

        btnBatalEdit.hidden = true;

      }


      alert("Data biaya berhasil dihapus!");


    } catch (error) {

      console.error("Gagal menghapus biaya:", error);

      alert("Gagal menghapus data biaya.");

    }

  }

});


// ==========================================
// 18. BATAL EDIT BIAYA
// ==========================================

btnBatalEdit.addEventListener("click", () => {

  formBiaya.reset();

  biayaSedangDiedit = null;

  btnSimpanBiaya.textContent = "+ Simpan Biaya";

  btnBatalEdit.hidden = true;

});


// ==========================================
// 19. HAPUS RIWAYAT TRANSAKSI
// ==========================================

const wadahRiwayat = document.getElementById("riwayat-transaksi");


wadahRiwayat.addEventListener("click", async (event) => {

  const tombol = event.target.closest("[data-hapus-transaksi]");

  if (!tombol) return;


  const id = tombol.dataset.hapusTransaksi;


  const yakin = confirm(

    "Yakin ingin menghapus transaksi ini dari Firebase?\n\nID: " + id

  );

  if (!yakin) return;


  tombol.disabled = true;


  try {

    await deleteDoc(

      doc(db, "transaksi", id)

    );


    alert("Transaksi berhasil dihapus!");


  } catch (error) {

    console.error("Gagal menghapus transaksi:", error);

    alert("Gagal menghapus transaksi. Periksa koneksi dan aturan Firebase.");

    tombol.disabled = false;

  }

});
