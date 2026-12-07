// ==========================================
// 1. IMPORT FIREBASE
// ==========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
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
// 3. REFERENSI COLLECTION
// ==========================================

const menuRef = collection(db, "menu_kaka");


// ==========================================
// 4. ELEMENT HTML
// ==========================================

const formMenu = document.getElementById("form-crud-menu");

const inputId = document.getElementById("crud-menu-id");
const inputNama = document.getElementById("crud-nama");
const inputHargaModal = document.getElementById("crud-harga-modal");
const inputHarga = document.getElementById("crud-harga");
const inputStok = document.getElementById("crud-stok");

const inputGambar = document.getElementById("crud-gambar-file");
const inputGambarLama = document.getElementById("crud-gambar-lama");

const previewContainer = document.getElementById("preview-container");
const previewGambar = document.getElementById("crud-preview");

const daftarMenu = document.getElementById("daftar-crud-menu");
const btnSimpan = document.getElementById("btn-simpan-crud");
const btnBersihkan = document.getElementById("btn-batal-edit");


// ==========================================
// 5. STATE
// ==========================================

let daftarMenuData = [];
let gambarBaru = "";


// ==========================================
// 6. FORMAT RUPIAH
// ==========================================

function formatRupiah(angka) {

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(angka || 0));

}


// ==========================================
// 7. ESCAPE HTML
// ==========================================

function escapeHTML(teks) {

  return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[karakter]);

}


// ==========================================
// 8. KOMPRES GAMBAR
// ==========================================

function kompresGambar(file) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      const img = new Image();

      img.onload = () => {

        const canvas = document.createElement("canvas");

        const batas = 400;

        let lebar = img.width;
        let tinggi = img.height;

        if (lebar > tinggi && lebar > batas) {

          tinggi = tinggi * (batas / lebar);
          lebar = batas;

        } else if (tinggi > batas) {

          lebar = lebar * (batas / tinggi);
          tinggi = batas;

        }

        canvas.width = lebar;
        canvas.height = tinggi;

        const ctx = canvas.getContext("2d");

        ctx.drawImage(img, 0, 0, lebar, tinggi);

        resolve(canvas.toDataURL("image/jpeg", 0.7));

      };

      img.onerror = () => reject(
        new Error("Gambar tidak dapat dibaca.")
      );

      img.src = reader.result;

    };

    reader.onerror = () => reject(
      new Error("File gagal dibaca.")
    );

    reader.readAsDataURL(file);

  });

}


// ==========================================
// 9. PILIH GAMBAR DAN PREVIEW
// ==========================================

inputGambar.addEventListener("change", async () => {

  const file = inputGambar.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {

    alert("File harus berupa gambar!");
    inputGambar.value = "";
    return;

  }

  if (file.size > 5 * 1024 * 1024) {

    alert("Ukuran gambar maksimal 5 MB!");
    inputGambar.value = "";
    return;

  }

  try {

    gambarBaru = await kompresGambar(file);

    previewGambar.src = gambarBaru;
    previewContainer.classList.remove("hidden");

  } catch (error) {

    alert(error.message);
    gambarBaru = "";

  }

});


// ==========================================
// 10. SIMPAN DAN UPDATE PRODUK
// ==========================================

formMenu.addEventListener("submit", async (event) => {

  event.preventDefault();

  const id = inputId.value;
  const nama = inputNama.value.trim();

  const hargaModal = Number(inputHargaModal.value);
  const harga = Number(inputHarga.value);
  const stok = Number(inputStok.value);

  const gambar = gambarBaru || inputGambarLama.value;

  if (!nama) {
    alert("Nama produk wajib diisi!");
    return;
  }

  if (
    !Number.isSafeInteger(hargaModal) ||
    hargaModal < 0
  ) {
    alert("Harga modal tidak valid!");
    return;
  }

  if (
    !Number.isSafeInteger(harga) ||
    harga <= 0
  ) {
    alert("Harga jual tidak valid!");
    return;
  }

  if (
    !Number.isSafeInteger(stok) ||
    stok < 0
  ) {
    alert("Stok tidak valid!");
    return;
  }

  if (harga < hargaModal) {

    const lanjut = confirm(
      "Harga jual lebih rendah daripada harga modal. Tetap simpan?"
    );

    if (!lanjut) return;

  }

  if (!gambar) {
    alert("Silakan pilih gambar produk!");
    return;
  }

  btnSimpan.disabled = true;

  try {

    const dataProduk = {

      nama: nama,
      hargaModal: hargaModal,
      harga: harga,
      stok: stok,
      gambar: gambar,
      diperbarui: Date.now()

    };

    if (id) {

      await updateDoc(doc(db, "menu_kaka", id), dataProduk);

      alert("Produk berhasil diperbarui!");

    } else {

      await addDoc(menuRef, {

        ...dataProduk,
        waktuDibuat: Date.now()

      });

      alert("Produk berhasil ditambahkan!");

    }

    resetForm();

  } catch (error) {

    console.error("Kesalahan:", error);

    alert("Gagal menyimpan produk: " + error.message);

  } finally {

    btnSimpan.disabled = false;

  }

});


// ==========================================
// 11. PANTAU DATA PRODUK
// ==========================================

onSnapshot(menuRef, (snapshot) => {

  daftarMenuData = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  daftarMenuData.sort((a, b) =>
    (b.waktuDibuat || 0) - (a.waktuDibuat || 0)
  );

  renderMenu();

}, (error) => {

  console.error(error);

  daftarMenu.innerHTML =
    "<p>Gagal memuat data produk.</p>";

});


// ==========================================
// 12. RENDER DATA PRODUK
// ==========================================

function renderMenu() {

  if (daftarMenuData.length === 0) {

    daftarMenu.innerHTML =
      '<p class="keranjang-kosong">Belum ada produk.</p>';

    return;

  }

  daftarMenu.innerHTML = daftarMenuData.map(menu => {

    const gambar = menu.gambar
      ? `<img src="${escapeHTML(menu.gambar)}" class="menu-image" alt="${escapeHTML(menu.nama)}">`
      : "";

    return `

      <div class="data-card">

        <div>
          ${gambar}

          <h3>${escapeHTML(menu.nama)}</h3>

          <p>Harga modal: ${formatRupiah(menu.hargaModal)}</p>
          <p>Harga jual: ${formatRupiah(menu.harga)}</p>
          <p>Stok: ${Number(menu.stok ?? 0)}</p>
        </div>

        <div>
          <button
            type="button"
            class="btn-primary"
            data-action="edit"
            data-id="${escapeHTML(menu.id)}">
            Edit
          </button>

          <button
            type="button"
            class="btn-reset"
            data-action="hapus"
            data-id="${escapeHTML(menu.id)}">
            Hapus
          </button>
        </div>

      </div>

    `;

  }).join("");

}


// ==========================================
// 13. TOMBOL EDIT DAN HAPUS
// ==========================================

daftarMenu.addEventListener("click", async (event) => {

  const tombol = event.target.closest("button[data-action]");

  if (!tombol) return;

  const id = tombol.dataset.id;
  const aksi = tombol.dataset.action;

  const menu = daftarMenuData.find(item => item.id === id);

  if (!menu) return;

  if (aksi === "edit") {

    inputId.value = menu.id;
    inputNama.value = menu.nama || "";

    inputHargaModal.value = menu.hargaModal ?? "";
    inputHarga.value = menu.harga ?? "";
    inputStok.value = menu.stok ?? "";

    inputGambarLama.value = menu.gambar || "";

    gambarBaru = "";
    inputGambar.value = "";

    if (menu.gambar) {

      previewGambar.src = menu.gambar;
      previewContainer.classList.remove("hidden");

    } else {

      previewContainer.classList.add("hidden");

    }

    btnSimpan.textContent = "Update Produk";

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

  }

  if (aksi === "hapus") {

    const yakin = confirm(
      `Yakin ingin menghapus produk "${menu.nama}"?`
    );

    if (!yakin) return;

    try {

      await deleteDoc(doc(db, "menu_kaka", id));

      alert("Produk berhasil dihapus!");

      if (inputId.value === id) {
        resetForm();
      }

    } catch (error) {

      console.error(error);

      alert("Gagal menghapus produk: " + error.message);

    }

  }

});


// ==========================================
// 14. RESET FORM
// ==========================================

function resetForm() {

  formMenu.reset();

  inputId.value = "";
  inputGambarLama.value = "";

  gambarBaru = "";

  previewGambar.src = "";
  previewContainer.classList.add("hidden");

  btnSimpan.textContent = "Simpan Produk";

}

btnBersihkan.addEventListener("click", resetForm);