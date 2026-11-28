// ========================================
// GLOBAL STATE
// ========================================
let isProcessing = false;
let koordinatGPS = "";
let daftarKaryawan = [];
let hasilFilterKaryawan = [];
let karyawanTerpilih = null;

// Live Camera State
let mediaStream = null;
let currentFacingMode = "user";
let capturedBase64 = "";

// ========================================
// LIVE CAMERA CONTROLLER
// ========================================
function stopCameraStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach(function(track) {
      track.stop();
    });
    mediaStream = null;
  }
}

async function startCamera() {
  const video = document.getElementById("cameraVideo");
  const preview = document.getElementById("previewImg");
  const msg = document.getElementById("cameraMsg");
  const btnCapture = document.getElementById("btnCapture");
  const btnSwitch = document.getElementById("btnSwitchCam");
  const btnRetake = document.getElementById("btnRetake");
  const btnStart = document.getElementById("btnStartCam");

  capturedBase64 = "";
  preview.style.display = "none";
  video.style.display = "none";
  msg.style.display = "block";
  msg.innerText = "Membuka kamera...";

  btnCapture.style.display = "none";
  btnSwitch.style.display = "none";
  btnRetake.style.display = "none";
  btnStart.style.display = "none";

  stopCameraStream();

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg.innerText = "❌ Browser tidak mendukung kamera langsung. Gunakan Chrome atau Safari versi terbaru.";
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: currentFacingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = mediaStream;
    video.style.transform = currentFacingMode === "user" ? "scaleX(-1)" : "scaleX(1)";
    await video.play();

    msg.style.display = "none";
    video.style.display = "block";
    btnCapture.style.display = "inline-block";
    btnSwitch.style.display = "inline-block";
  } catch (err) {
    console.error("Camera error:", err);
    msg.innerText = "❌ Izin kamera ditolak / kamera sedang dipakai aplikasi lain. Izinkan akses kamera lalu klik Aktifkan Kamera.";
    btnStart.style.display = "inline-block";
  }
}

function switchCamera() {
  currentFacingMode = currentFacingMode === "user" ? "environment" : "user";
  startCamera();
}

function capturePhoto() {
  const video = document.getElementById("cameraVideo");
  const preview = document.getElementById("previewImg");
  const btnCapture = document.getElementById("btnCapture");
  const btnSwitch = document.getElementById("btnSwitchCam");
  const btnRetake = document.getElementById("btnRetake");

  if (!mediaStream || video.videoWidth === 0) {
    alert("Kamera belum siap, silakan tunggu sebentar.");
    return;
  }

  const maxSize = 1024;
  let width = video.videoWidth;
  let height = video.videoHeight;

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
  ctx.drawImage(video, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
  capturedBase64 = dataUrl.split(",")[1];

  preview.src = dataUrl;
  preview.style.display = "block";
  video.style.display = "none";

  // Hentikan kamera sementara setelah foto diambil agar hemat baterai
  stopCameraStream();

  btnCapture.style.display = "none";
  btnSwitch.style.display = "none";
  btnRetake.style.display = "inline-block";
}

function retakePhoto() {
  startCamera();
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
  startCamera();
});

// ========================================
// SANITASI & KIRIM DATA ABSENSI
// ========================================
function cleanInput(text) {
  return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function kirimAbsensi() {
  if (isProcessing) return;
  isProcessing = true;

  const btn = document.getElementById("btnAbsen");
  const hasil = document.getElementById("hasil");

  btn.disabled = true;
  btn.innerText = "Memproses...";

  try {
    const jenisAbsen = document.getElementById("jenisAbsen").value.trim();
    const keterangan = document.getElementById("keterangan").value.trim();

    if (!karyawanTerpilih) {
      alert("Silakan ketik dan pilih Nama Karyawan dari daftar yang muncul!");
      return resetButton();
    }

    if (!jenisAbsen) {
      alert("Jenis Absensi wajib dipilih!");
      return resetButton();
    }

    if (
      (jenisAbsen === "Izin" || jenisAbsen === "Sakit" || jenisAbsen === "Dinas Luar") &&
      keterangan.length < 5
    ) {
      alert("Keterangan wajib diisi minimal 5 karakter untuk Izin, Sakit, atau Dinas Luar");
      return resetButton();
    }

    // Wajibkan foto dari kamera langsung
    if (!capturedBase64) {
      alert("Silakan klik tombol 'Ambil Foto' pada kamera terlebih dahulu!");
      return resetButton();
    }

    // Wajibkan GPS aktif
    if (!koordinatGPS) {
      hasil.innerHTML = "Mendeteksi lokasi GPS...";
      const lokasiBerhasil = await ambilLokasiGPS();
      if (!lokasiBerhasil || !koordinatGPS) {
        hasil.innerHTML = "";
        alert("Lokasi GPS wajib aktif! Nyalakan GPS HP dan izinkan akses lokasi pada browser, lalu coba kirim lagi.");
        return resetButton();
      }
    }

    hasil.innerHTML = "Memeriksa data & menyimpan absensi...";

    const formData = new FormData();
    formData.append("nip", karyawanTerpilih.nip);
    formData.append("nama", karyawanTerpilih.nama);
    formData.append("cabang", karyawanTerpilih.cabang);
    formData.append("jenis_absen", cleanInput(jenisAbsen));
    formData.append("keterangan", cleanInput(keterangan || "-"));
    formData.append("lokasi", koordinatGPS);
    formData.append("client_time", new Date().toLocaleString("id-ID"));
    formData.append("foto_base64", capturedBase64);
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

      // Reset form & aktifkan kamera kembali untuk absensi berikutnya
      document.getElementById("formAbsensi").reset();
      karyawanTerpilih = null;
      const clearBtn = document.getElementById("clearNamaBtn");
      if (clearBtn) clearBtn.style.display = "none";
      hasilFilterKaryawan = daftarKaryawan;
      renderKaryawanDropdown(hasilFilterKaryawan);
      hasil.innerHTML = "";
      ambilLokasiGPS();
      startCamera();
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
