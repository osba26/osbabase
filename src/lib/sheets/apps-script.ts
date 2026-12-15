/**
 * Kode Google Apps Script yang ditempel pengguna di spreadsheet-nya.
 *
 * Tiga pintu masuk:
 *   onOpen()        — MENU. Memasang menu "OSBA Sync" di bilah spreadsheet
 *                     supaya pengurus bisa menarik data tanpa membuka editor
 *                     Apps Script.
 *   syncFromOSBA()  — TARIK. Dijalankan dari menu, manual, atau trigger waktu;
 *                     memanggil /api/sheets/<token> lalu menulis tiap tab.
 *   doPost(e)       — PUSH. Dipanggil aplikasi setiap ada CRUD, membawa
 *                     payload yang sama plus `secret` untuk verifikasi.
 *
 * Keduanya menulis lewat satu fungsi `writeTabs_` supaya hasil tarik dan
 * hasil push tidak pernah berbeda bentuk.
 */
export function appsScriptCode(
  endpointUrl: string,
  pushSecret: string,
  kunciAktif = false
): string {
  return `var OSBA_URL = "${endpointUrl}";
var OSBA_SECRET = "${pushSecret}";

/**
 * Workbook ini dikunci password atau tidak. Nilainya ikut tertulis saat kode
 * digenerate, jadi MENYALAKAN atau MEMATIKAN kunci menuntut kode ini disalin
 * ulang. Sekadar MENGGANTI passwordnya tidak perlu — passwordnya tidak ada di
 * sini, hanya diverifikasi di server.
 */
var OSBA_KUNCI_AKTIF = ${kunciAktif};

/** Status terbuka disimpan per dokumen, bukan per pengguna: satu akun Google
 *  dipakai bersama, jadi properti pengguna tidak memisahkan siapa pun. */
function terbuka_() {
  return PropertiesService.getDocumentProperties().getProperty("OSBA_TERBUKA") === "1";
}

function setTerbuka_(nilai) {
  var props = PropertiesService.getDocumentProperties();
  if (nilai) props.setProperty("OSBA_TERBUKA", "1");
  else props.deleteProperty("OSBA_TERBUKA");
}

/** MENU — dijalankan otomatis tiap spreadsheet dibuka. */
function onOpen() {
  var menu = SpreadsheetApp.getUi().createMenu("OSBA Sync");

  if (OSBA_KUNCI_AKTIF) {
    // Setiap kali file dibuka, data dikosongkan lagi. Tanpa ini, isi tab dari
    // sesi sebelumnya masih terbaca oleh siapa pun yang membuka file, dan
    // passwordnya jadi tidak ada gunanya.
    kosongkanTabData_(SpreadsheetApp.getActive());
    setTerbuka_(false);

    menu.addItem("Buka Kunci Data…", "bukaKunci")
      .addSeparator();
  }

  menu.addItem("Tarik data terbaru", "syncFromOSBA")
    .addItem("Tarik periode lain…", "syncPeriodePilihan")
    .addSeparator()
    .addItem("Status sinkronisasi", "tampilkanStatus");

  if (OSBA_KUNCI_AKTIF) menu.addItem("Kunci Sekarang", "kunciSekarang");

  menu.addToUi();
}

/** Minta password, lalu isi tab kalau server menerimanya. */
function bukaKunci() {
  var ui = SpreadsheetApp.getUi();
  var jawab = ui.prompt("Buka Kunci Data", "Masukkan password qism:", ui.ButtonSet.OK_CANCEL);
  if (jawab.getSelectedButton() !== ui.Button.OK) return;

  var res = ambilDenganPassword_(OSBA_URL, jawab.getResponseText());
  if (res.getResponseCode() !== 200) {
    ui.alert("Gagal membuka data. " + pesanGagal_(res));
    return;
  }

  setTerbuka_(true);
  writeTabs_(JSON.parse(res.getContentText()));
  SpreadsheetApp.getActive().toast("Data terbuka. Tekan Kunci Sekarang bila sudah selesai.", "OSBA Sync", 6);
}

/** Kosongkan lagi tanpa menunggu file ditutup. */
function kunciSekarang() {
  kosongkanTabData_(SpreadsheetApp.getActive());
  setTerbuka_(false);
  SpreadsheetApp.getActive().toast("Data dikunci.", "OSBA Sync", 5);
}

/**
 * Kosongkan seluruh tab data, sisakan _sync.
 *
 * Isi tab sengaja DIHAPUS, bukan disembunyikan: tab tersembunyi bisa
 * dimunculkan kembali siapa pun lewat View > Hidden sheets. Aman dihapus
 * karena spreadsheet hanyalah salinan — sumber datanya ada di OSBABASE dan
 * ditarik ulang setiap kali dibuka.
 */
function kosongkanTabData_(ss) {
  ss.getSheets().forEach(function (sheet) {
    if (sheet.getName() === "_sync") return;
    sheet.clear();
  });
}

/** TARIK — jalankan manual sekali untuk otorisasi, lalu boleh dipasang
 *  trigger waktu (ikon jam di kiri > Triggers) sebagai penyegar harian. */
function syncFromOSBA() {
  tarik_(OSBA_URL);
}

/** Endpoint menerima ?bulan=&tahun=; tanpa ini hanya bulan berjalan yang
 *  bisa ditarik, padahal laporan sering perlu menengok bulan lalu. */
function syncPeriodePilihan() {
  var ui = SpreadsheetApp.getUi();
  var jawab = ui.prompt(
    "Tarik periode lain",
    "Isi bulan dan tahun, contoh: 8 2026",
    ui.ButtonSet.OK_CANCEL
  );
  if (jawab.getSelectedButton() !== ui.Button.OK) return;

  var bagian = jawab.getResponseText().trim().split(/\\s+/);
  var bulan = parseInt(bagian[0], 10);
  var tahun = parseInt(bagian[1], 10);
  if (!(bulan >= 1 && bulan <= 12) || !(tahun >= 2000 && tahun <= 2100)) {
    ui.alert("Format salah. Contoh yang benar: 8 2026");
    return;
  }

  tarik_(OSBA_URL + "?bulan=" + bulan + "&tahun=" + tahun);
}

function tampilkanStatus() {
  var ss = SpreadsheetApp.getActive();
  var log = ss.getSheetByName("_sync");
  if (!log) {
    SpreadsheetApp.getUi().alert("Belum pernah sinkron dari OSBABASE.");
    return;
  }
  var nilai = log.getRange(1, 1, 2, 2).getValues();
  SpreadsheetApp.getUi().alert(
    "Periode: " + nilai[0][1] + "\\nDiperbarui: " + nilai[1][1]
  );
}

/** Satu jalur tarik untuk semua pemanggil, lengkap dengan pesan galat yang
 *  terbaca — tanpa ini kegagalan hanya muncul di log editor Apps Script,
 *  tempat yang tidak pernah dibuka pengurus. */
function tarik_(url) {
  var res;
  if (OSBA_KUNCI_AKTIF) {
    // Server menolak tarikan TANPA password untuk workbook yang dikunci
    // (kalau tidak, kuncinya percuma). Dulu jalur ini tetap memakai GET biasa,
    // jadi selalu ditolak — bahkan setelah Buka Kunci — dan pesannya keliru
    // menyalahkan token. Sekarang password diminta dan dikirim seperti Buka Kunci.
    var ui = SpreadsheetApp.getUi();
    var jawab = ui.prompt("Tarik data", "Masukkan password qism:", ui.ButtonSet.OK_CANCEL);
    if (jawab.getSelectedButton() !== ui.Button.OK) return;
    res = ambilDenganPassword_(url, jawab.getResponseText());
  } else {
    res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  }

  if (res.getResponseCode() !== 200) {
    SpreadsheetApp.getUi().alert("Gagal menarik data. " + pesanGagal_(res));
    return;
  }
  if (OSBA_KUNCI_AKTIF) setTerbuka_(true);
  writeTabs_(JSON.parse(res.getContentText()));
  SpreadsheetApp.getActive().toast("Data OSBABASE diperbarui.", "OSBA Sync", 5);
}

function ambilDenganPassword_(url, password) {
  return UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ password: password }),
    muteHttpExceptions: true
  });
}

/** Terjemahkan jawaban gagal server jadi penyebab yang bisa ditindaklanjuti.
 *  Dulu semua kegagalan disebut "token mungkin sudah diganti", termasuk
 *  workbook terkunci dan password salah. */
function pesanGagal_(res) {
  var kode = res.getResponseCode();
  var body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) {}

  if (kode === 403) return "Password salah.";
  if (kode === 401 && body.error === "terkunci") {
    return "Workbook ini dikunci password, tetapi kode Apps Script di file ini versi lama " +
      "yang belum mengenal kunci. Salin ulang kode dari halaman Integrasi Spreadsheet.";
  }
  if (kode === 401) {
    return "Token tidak dikenali: tokennya sudah diganti (Token Baru) atau workbook dinonaktifkan. " +
      "Salin ulang kode dari halaman Integrasi Spreadsheet.";
  }
  return "Server menjawab HTTP " + kode + ". Coba lagi beberapa saat lagi.";
}

/** PUSH — dipanggil aplikasi OSBABASE begitu ada perubahan data.
 *  Wajib di-deploy: Deploy > New deployment > Web app,
 *  "Execute as: Me", "Who has access: Anyone". Salin URL-nya ke kolom
 *  "URL Push" di halaman Integrasi Spreadsheet. */
function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return ContentService.createTextOutput("bad request");
  }

  // Endpoint Web App harus "Anyone" agar bisa dipanggil server, jadi secret
  // inilah satu-satunya pemisah antara aplikasi dan orang lain yang menebak URL.
  if (!body || body.secret !== OSBA_SECRET) {
    return ContentService.createTextOutput("unauthorized");
  }

  // Push instan tidak boleh menembus kunci: kalau tetap ditulis, cukup
  // menunggu ada yang menyimpan data di web dan isi tab muncul kembali tanpa
  // password. Datanya tidak hilang — Buka Kunci menariknya segar dari server.
  if (OSBA_KUNCI_AKTIF && !terbuka_()) {
    return ContentService.createTextOutput("locked");
  }

  // Dua push yang datang hampir bersamaan (mis. simpan cepat dua kali)
  // tidak boleh saling menimpa di tengah penulisan tab.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return ContentService.createTextOutput("busy");
  }
  try {
    writeTabs_(body.data);
    return ContentService.createTextOutput("ok");
  } catch (err) {
    return ContentService.createTextOutput("error: " + err);
  } finally {
    lock.releaseLock();
  }
}

/** Tulis tiap kunci payload sebagai satu tab. Ditulis sekali dengan
 *  setValues() (bukan appendRow per baris) supaya ratusan baris tidak
 *  memakan kuota waktu eksekusi Apps Script. */
/**
 * Nama tab versi lama (huruf kecil, campur Inggris) -> nama barunya.
 *
 * Tab lama DIGANTI NAMA, bukan dibiarkan lalu dibuatkan tab baru. Kalau tab
 * baru sekadar ditambahkan, tab lama akan tertinggal berisi data periode
 * terakhir sebelum pindah nama — dua tab dengan angka berbeda untuk hal yang
 * sama, dan pengurus tidak tahu mana yang berlaku. Mengganti nama juga
 * mempertahankan lebar kolom, filter, dan format yang sudah diatur.
 */
var GANTI_NAMA_TAB = {
  keuangan: "Keuangan",
  santri: "Santri",
  pelanggaran_kelas: "Pelanggaran Kelas",
  pelanggaran_anggota: "Pelanggaran Anggota",
  program: "Program Kerja",
  inventaris: "Inventaris",
  anggota: "Anggota Divisi",
  kinerja: "Kinerja Anggota"
};

function migrasiNamaTab_(ss) {
  Object.keys(GANTI_NAMA_TAB).forEach(function (lama) {
    var sheetLama = ss.getSheetByName(lama);
    if (!sheetLama) return;

    var baru = GANTI_NAMA_TAB[lama];
    if (ss.getSheetByName(baru)) {
      // Tab baru sudah ada (mis. migrasi pernah jalan lalu tab lama dibuat
      // ulang oleh versi kode lama): yang baru yang berlaku, buang yang lama.
      ss.deleteSheet(sheetLama);
      return;
    }
    sheetLama.setName(baru);
  });
}

function writeTabs_(payload) {
  var ss = SpreadsheetApp.getActive();

  // Dijalankan SEBELUM menulis: nama lama seperti "keuangan" hanya berbeda
  // huruf besar-kecil dari "Keuangan", dan Sheets menolak dua tab yang
  // namanya bentrok — jadi migrasi harus selesai dulu.
  migrasiNamaTab_(ss);

  Object.keys(payload).forEach(function (key) {
    if (key === "period" || !Array.isArray(payload[key])) return;
    var rows = payload[key];

    var sheet = ss.getSheetByName(key);
    if (!sheet) sheet = ss.insertSheet(key);
    sheet.clear();
    if (rows.length === 0) return;

    var headers = Object.keys(rows[0]);
    var table = [headers];
    rows.forEach(function (row) {
      table.push(headers.map(function (h) {
        var v = row[h];
        if (v === null || v === undefined) return "";
        return typeof v === "object" ? JSON.stringify(v) : v;
      }));
    });

    sheet.getRange(1, 1, table.length, headers.length).setValues(table);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  });

  if (payload.period) {
    var log = ss.getSheetByName("_sync") || ss.insertSheet("_sync");
    log.clear();
    log.getRange(1, 1, 2, 2).setValues([
      ["Periode", payload.period.month + "/" + payload.period.year],
      ["Diperbarui", new Date()],
    ]);
  }
}`;
}
