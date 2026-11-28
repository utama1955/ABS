// ========================================
// GLOBAL STATE
// ========================================
let isProcessing = false;
let koordinatGPS = "";
let daftarKaryawan = [];
let hasilFilterKaryawan = [];
let karyawanTerpilih = null;

// ========================================
// HELPER VALIDASI TAMPILAN (WAJIB ISI)
// ========================================
function tampilkanErrorField(elId, errId, pesan) {
  const el = document.getElementById(elId);
  const errEl = document.getElementById(errId);
  if (el) {
    el.classList.add("input-error");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (typeof el.focus === "function") el.focus();
  }
  if (errEl) {
    if (pesan) errEl.innerText = pesan;
    errEl.style.display = "block";
  }
}

function hapusErrorField(elId, errId) {
  const el = document.getElementById(elId);
  const errEl = document.getElementById(errId);
  if (el) el.classList.remove("input-error");
  if (errEl) errEl.style.display = "none";
}

function resetSemuaError() {
  hapusErrorField("nama", "errNama");
  hapusErrorField("jenisAbsen", "errJenis");
  hapusErrorField("keterangan", "errKeterangan");
  hapusErrorField("foto", "errFoto");
  hapusErrorField("gpsBox", "errLokasi");
}

// ========================================
// MUAT DAFTAR KARYAWAN (NAMA, NIP, CABANG)
// ========================================
async function muatDataKaryawan() {
  const inputNama = document.getElementById("nama");
  if (inputNama) {
    inputNama.placeholder = "Memuat daftar karyawan...";
  }

  try {
    const response = await fetch(API_URL);
    const data = await response.json();

    if (data && Array.isArray(data.karyawan)) {
      daftarKaryawan = data.karyawan;
      hasilFilterKaryawan = daftarKaryawan;
      renderKaryawanDropdown(hasilFilterKaryawan);
      if (inputNama) {
        inputNama.placeholder = "Ketik nama karyawan (misal: Baha)";
      }
    } else if (inputNama) {
      inputNama.placeholder = "Gagal memuat daftar karyawan";
    }
  } catch (err) {
    console.error("Gagal memuat DataKaryawan:", err);
    if (inputNama) {
      inputNama.placeholder = "Gagal memuat daftar, refresh halaman";
    }
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderKaryawanDropdown(list) {
  const dropdown = document.getElementById("namaDropdown");
  if (!dropdown) return;

  if (!list || list.length === 0) {
    dropdown.innerHTML = `<div class="dropdown-option" style="color:#888; cursor:default;">Nama tidak ditemukan</div>`;
    return;
  }

  dropdown.innerHTML = list.map(function(item, index) {
    return `
      <div class="dropdown-option" onclick="pilihKaryawan(${index})">
        <strong>${escapeHtml(item.nama)}</strong>
        <span class="option-sub">NIP: ${escapeHtml(item.nip || "-")} &bull; Cabang: ${escapeHtml(item.cabang || "-")}</span>
      </div>
    `;
  }).join("");
}

function bukaKaryawanDropdown() {
  document.querySelectorAll(".dropdown-list").forEach(function(list) {
    if (list.id !== "namaDropdown") list.classList.remove("open");
  });
  const dropdown = document.getElementById("namaDropdown");
  if (dropdown) {
    filterKaryawanDropdown();
    dropdown.classList.add("open");
  }
}

function onKetikNama() {
  karyawanTerpilih = null;
  document.getElementById("nip").value = "";
  document.getElementById("cabang").value = "";

  const val = document.getElementById("nama").value;
  const clearBtn = document.getElementById("clearNamaBtn");
  if (clearBtn) {
    clearBtn.style.display = val.length > 0 ? "block" : "none";
  }

  filterKaryawanDropdown();
}

function filterKaryawanDropdown() {
  const kataKunci = (document.getElementById("nama").value || "").trim().toLowerCase();
  const dropdown = document.getElementById("namaDropdown");
  if (!dropdown) return;

  hasilFilterKaryawan = daftarKaryawan.filter(function(item) {
    return (
      item.nama.toLowerCase().includes(kataKunci) ||
      item.nip.toLowerCase().includes(kataKunci)
    );
  });

  renderKaryawanDropdown(hasilFilterKaryawan);
  dropdown.classList.add("open");
}

function pilihKaryawan(index) {
  const item = hasilFilterKaryawan[index];
  if (!item) return;

  karyawanTerpilih = item;
  document.getElementById("nama").value = item.nama;
  document.getElementById("nip").value = item.nip;
  document.getElementById("cabang").value = item.cabang;

  hapusErrorField("nama", "errNama");

  const clearBtn = document.getElementById("clearNamaBtn");
  if (clearBtn) {
    clearBtn.style.display = "block";
  }

  document.getElementById("namaDropdown").classList.remove("open");
}

function resetPilihanKaryawan() {
  karyawanTerpilih = null;
  document.getElementById("nama").value = "";
  document.getElementById("nip").value = "";
  document.getElementById("cabang").value = "";

  const clearBtn = document.getElementById("clearNamaBtn");
  if (clearBtn) {
    clearBtn.style.display = "none";
  }

  hasilFilterKaryawan = daftarKaryawan;
  renderKaryawanDropdown(hasilFilterKaryawan);
  document.getElementById("nama").focus();
  document.getElementById("namaDropdown").classList.add("open");
}

// ========================================
// DETEKSI LOKASI GPS (WAJIB AKTIF)
// ========================================
function ambilLokasiGPS() {
  const gpsEl = document.getElementById("gpsStatus");
  if (gpsEl) {
    gpsEl.style.color = "#555";
    gpsEl.innerHTML = "📍 Mendeteksi lokasi GPS...";
  }

  return new Promise(function(resolve) {
    if (!("geolocation" in navigator)) {
      koordinatGPS = "";
      if (gpsEl) {
        gpsEl.style.color = "#e74c3c";
        gpsEl.innerHTML = "❌ Browser tidak mendukung GPS";
      }
      resolve(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      function(pos) {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        koordinatGPS = `https://maps.google.com/?q=${lat},${lng}`;
        if (gpsEl) {
          gpsEl.style.color = "#27ae60";
          gpsEl.innerHTML = `📍 Lokasi terkunci (${lat}, ${lng})`;
        }
        hapusErrorField("gpsBox", "errLokasi");
        resolve(true);
      },
      function(err) {
        koordinatGPS = "";
        let pesan = "❌ Lokasi GPS tidak aktif / izin ditolak";
        if (err && err.code === 1) {
          pesan = "❌ Izin lokasi ditolak! Aktifkan izin lokasi di browser";
        } else if (err && err.code === 2) {
          pesan = "❌ GPS HP mati! Nyalakan Lokasi lalu klik Cek Ulang";
        } else if (err && err.code === 3) {
          pesan = "❌ Waktu deteksi GPS habis, klik Cek Ulang";
        }
        if (gpsEl) {
          gpsEl.style.color = "#e74c3c";
          gpsEl.innerHTML = pesan;
        }
        resolve(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

document.addEventListener("DOMContentLoaded", function() {
  muatDataKaryawan();
  ambilLokasiGPS();
});

// ========================================
// SANITASI & KOMPRES FOTO
// ========================================
function cleanInput(text) {
  return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function compressFotoBase64(file) {
  return new Promise(function(resolve, reject) {
    const reader = new FileReader();

    reader.onload = function(event) {
      const img = new Image();

      img.onload = function() {
        const maxSize = 1024;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        const base64Clean = dataUrl.split(",")[1];
        resolve(base64Clean);
      };

      img.onerror = function() {
        reject(new Error("Format foto tidak bisa diproses"));
      };

      img.src = event.target.result;
    };

    reader.onerror = function() {
      reject(new Error("Foto tidak bisa dibaca"));
    };

    reader.readAsDataURL(file);
  });
}

// ========================================
// KIRIM DATA ABSENSI (VALIDASI WAJIB NAMA, FOTO & LOKASI)
// ========================================
async function kirimAbsensi() {
  if (isProcessing) return;
  isProcessing = true;

  const btn = document.getElementById("btnAbsen");
  const hasil = document.getElementById("hasil");

  btn.disabled = true;
  btn.innerText = "Memproses...";
  resetSemuaError();

  try {
    const jenisAbsen = document.getElementById("jenisAbsen").value.trim();
    const keterangan = document.getElementById("keterangan").value.trim();
    const fileFoto = document.getElementById("foto").files[0];

    // 1. WAJIB ISI NAMA KARYAWAN
    if (!karyawanTerpilih) {
      tampilkanErrorField("nama", "errNama", "Wajib pilih Nama Karyawan dari daftar yang muncul!");
      alert("Nama Karyawan wajib diisi dan dipilih dari daftar!");
      return resetButton();
    }

    // 2. WAJIB PILIH JENIS ABSENSI
    if (!jenisAbsen) {
      tampilkanErrorField("jenisAbsen", "errJenis", "Jenis Absensi wajib dipilih!");
      alert("Jenis Absensi wajib dipilih!");
      return resetButton();
    }

    // 3. WAJIB KETERANGAN UNTUK IZIN / SAKIT / DINAS LUAR
    if (
      (jenisAbsen === "Izin" || jenisAbsen === "Sakit" || jenisAbsen === "Dinas Luar") &&
      keterangan.length < 5
    ) {
      tampilkanErrorField("keterangan", "errKeterangan", "Keterangan wajib diisi minimal 5 karakter!");
      alert("Keterangan wajib diisi minimal 5 karakter untuk Izin, Sakit, atau Dinas Luar!");
      return resetButton();
    }

    // 4. WAJIB ISI FOTO SELFIE
    if (!fileFoto) {
      tampilkanErrorField("foto", "errFoto", "Foto selfie / bukti kehadiran wajib diisi!");
      alert("Foto wajib diisi! Silakan ambil atau pilih foto terlebih dahulu.");
      return resetButton();
    }

    if (!fileFoto.type || fileFoto.type.indexOf("image/") !== 0) {
      tampilkanErrorField("foto", "errFoto", "File lampiran harus berupa foto/gambar!");
      alert("File lampiran harus berupa foto/gambar!");
      return resetButton();
    }

    // 5. WAJIB AKTIFKAN LOKASI GPS
    if (!koordinatGPS) {
      hasil.innerHTML = "Mendeteksi lokasi GPS...";
      const lokasiBerhasil = await ambilLokasiGPS();
      if (!lokasiBerhasil || !koordinatGPS) {
        hasil.innerHTML = "";
        tampilkanErrorField("gpsBox", "errLokasi", "Lokasi GPS wajib aktif! Nyalakan GPS HP lalu klik Cek Ulang.");
        alert("Lokasi GPS wajib aktif! Nyalakan GPS HP dan izinkan akses lokasi pada browser, lalu coba kirim lagi.");
        return resetButton();
      }
    }

    // Kompres foto
    hasil.innerHTML = "Mengompres foto...";
    const base64Foto = await compressFotoBase64(fileFoto);

    // Kirim ke Apps Script
    hasil.innerHTML = "Memeriksa data & menyimpan absensi...";

    const formData = new FormData();
    formData.append("nip", karyawanTerpilih.nip);
    formData.append("nama", karyawanTerpilih.nama);
    formData.append("cabang", karyawanTerpilih.cabang);
    formData.append("jenis_absen", cleanInput(jenisAbsen));
    formData.append("keterangan", cleanInput(keterangan || "-"));
    formData.append("lokasi", koordinatGPS);
    formData.append("client_time", new Date().toLocaleString("id-ID"));
    formData.append("foto_base64", base64Foto);
    formData.append("foto_type", "image/jpeg");

    const response = await fetch(API_URL, {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (data.success) {
      document.getElementById("modalDetail").innerHTML = `
        <strong>Nama:</strong> ${escapeHtml(data.nama || karyawanTerpilih.nama)}<br>
        <strong>NIP:</strong> ${escapeHtml(data.nip || karyawanTerpilih.nip)}<br>
        <strong>Cabang:</strong> ${escapeHtml(data.cabang || karyawanTerpilih.cabang)}<br>
        <strong>Status:</strong> ${cleanInput(jenisAbsen)}<br>
        <strong>Waktu:</strong> ${data.waktu}
      `;
      document.getElementById("successModal").style.display = "flex";

      // Reset form & state pilihan
      document.getElementById("formAbsensi").reset();
      karyawanTerpilih = null;
      const clearBtn = document.getElementById("clearNamaBtn");
      if (clearBtn) clearBtn.style.display = "none";
      document.getElementById("previewBox").style.display = "none";
      hasilFilterKaryawan = daftarKaryawan;
      renderKaryawanDropdown(hasilFilterKaryawan);
      hasil.innerHTML = "";
      ambilLokasiGPS();
    } else {
      hasil.innerHTML = `<span style="color:red;">${escapeHtml(data.message || "Gagal menyimpan absensi")}</span>`;
    }
  } catch (err) {
    console.error(err);
    hasil.innerHTML = "<span style='color:red;'>Terjadi kesalahan koneksi ke server</span>";
  }

  resetButton();
}

function resetButton() {
  const btn = document.getElementById("btnAbsen");
  btn.disabled = false;
  btn.innerText = "KIRIM ABSENSI";
  isProcessing = false;
}

function closeSuccessModal() {
  document.getElementById("successModal").style.display = "none";
}
