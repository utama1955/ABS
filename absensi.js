// ========================================
// GLOBAL LOCK (ANTI DOUBLE SUBMIT)
// ========================================
let isProcessing = false;
let koordinatGPS = "";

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

// Jalankan deteksi lokasi otomatis saat halaman dibuka
document.addEventListener("DOMContentLoaded", function() {
  ambilLokasiGPS();
});

// ========================================
// SANITASI INPUT
// ========================================
function cleanInput(text) {
  return text
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ========================================
// KOMPRES FOTO & KONVERSI KE BASE64
// ========================================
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
// KIRIM DATA ABSENSI KE GOOGLE APPS SCRIPT
// ========================================
async function kirimAbsensi() {
  if (isProcessing) return;
  isProcessing = true;

  const btn = document.getElementById("btnAbsen");
  const hasil = document.getElementById("hasil");

  btn.disabled = true;
  btn.innerText = "Memproses...";

  try {
    const nama = document.getElementById("nama").value.trim();
    const cabang = document.getElementById("cabang").value.trim();
    const jenisAbsen = document.getElementById("jenisAbsen").value.trim();
    const keterangan = document.getElementById("keterangan").value.trim();
    const fileFoto = document.getElementById("foto").files[0];

    // Validasi wajib
    if (!nama || !cabang || !jenisAbsen) {
      alert("Nama, Cabang, dan Jenis Absensi wajib diisi!");
      return resetButton();
    }

    if (nama.length < 3) {
      alert("Nama minimal 3 karakter");
      return resetButton();
    }

    if (
      (jenisAbsen === "Izin" || jenisAbsen === "Sakit" || jenisAbsen === "Dinas Luar") &&
      keterangan.length < 5
    ) {
      alert("Keterangan wajib diisi minimal 5 karakter untuk Izin, Sakit, atau Dinas Luar");
      return resetButton();
    }

    if (!fileFoto) {
      alert("Foto selfie / bukti kehadiran wajib diambil!");
      return resetButton();
    }

    if (!fileFoto.type || fileFoto.type.indexOf("image/") !== 0) {
      alert("File lampiran harus berupa foto/gambar");
      return resetButton();
    }

    // WAJIBKAN LOKASI GPS AKTIF
    if (!koordinatGPS) {
      hasil.innerHTML = "Mendeteksi lokasi GPS...";
      const lokasiBerhasil = await ambilLokasiGPS();
      if (!lokasiBerhasil || !koordinatGPS) {
        hasil.innerHTML = "";
        alert("Lokasi GPS wajib aktif! Nyalakan GPS HP dan izinkan akses lokasi pada browser, lalu coba kirim lagi.");
        return resetButton();
      }
    }

    // Kompres foto
    hasil.innerHTML = "Mengompres foto...";
    const base64Foto = await compressFotoBase64(fileFoto);

    // Kirim ke Apps Script
    hasil.innerHTML = "Menyimpan absensi ke Google Drive...";

    const formData = new FormData();
    formData.append("nama", cleanInput(nama.toUpperCase()));
    formData.append("cabang", cleanInput(cabang));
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
        <strong>Nama:</strong> ${cleanInput(nama.toUpperCase())}<br>
        <strong>Cabang:</strong> ${cleanInput(cabang)}<br>
        <strong>Status:</strong> ${cleanInput(jenisAbsen)}<br>
        <strong>Waktu:</strong> ${data.waktu}
      `;
      document.getElementById("successModal").style.display = "flex";

      // Reset form & perbarui titik lokasi untuk absensi berikutnya
      document.getElementById("formAbsensi").reset();
      document.getElementById("previewBox").style.display = "none";
      hasil.innerHTML = "";
      ambilLokasiGPS();
    } else {
      hasil.innerHTML = `<span style="color:red;">Gagal menyimpan: ${data.message || "Terjadi kesalahan di server"}</span>`;
    }
  } catch (err) {
    console.error(err);
    hasil.innerHTML = "<span style='color:red;'>Terjadi kesalahan koneksi ke server</span>";
  }

  resetButton();
}

// ========================================
// RESET TOMBOL & TUTUP MODAL
// ========================================
function resetButton() {
  const btn = document.getElementById("btnAbsen");
  btn.disabled = false;
  btn.innerText = "KIRIM ABSENSI";
  isProcessing = false;
}

function closeSuccessModal() {
  document.getElementById("successModal").style.display = "none";
}
