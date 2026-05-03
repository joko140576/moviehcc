/**
 * ============================================================
 *  HCC BEST MOVIE — Google Apps Script Backend
 *  Simpan file ini di Google Apps Script (script.google.com)
 * ============================================================
 *
 *  SETUP INSTRUCTIONS:
 *  1. Buka script.google.com → New Project
 *  2. Copy-paste seluruh kode ini
 *  3. Ganti SPREADSHEET_ID dan DRIVE_FOLDER_ID di bawah
 *  4. Klik "Deploy" → "New Deployment" → "Web App"
 *     - Execute as: Me
 *     - Who has access: Anyone
 *  5. Salin URL Web App → paste ke GAS_URL di index.html & admin.html
 *  6. Jalankan fungsi setupSheet() sekali untuk inisialisasi
 * ============================================================
 */

// ========== KONFIGURASI ==========
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID_HERE';  // Ganti dengan ID Google Spreadsheet Anda
const SHEET_NAME = 'movies';
const DRIVE_FOLDER_ID = 'YOUR_DRIVE_FOLDER_ID_HERE'; // Folder Google Drive untuk menyimpan gambar
// =================================

/**
 * Inisialisasi: Buat sheet dengan header yang benar
 * Jalankan fungsi ini SEKALI saat pertama kali setup
 */
function setupSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  
  // Cek apakah header sudah ada
  const firstCell = sheet.getRange('A1').getValue();
  if (firstCell !== 'id') {
    sheet.getRange(1, 1, 1, 8).setValues([[
      'id', 'title', 'genre', 'imageUrl', 'review', 'videoUrl', 'rank', 'createdAt'
    ]]);
    // Format header
    sheet.getRange(1, 1, 1, 8)
      .setBackground('#1C1C28')
      .setFontColor('#C9A84C')
      .setFontWeight('bold');
    // Freeze header row
    sheet.setFrozenRows(1);
    // Set column widths
    sheet.setColumnWidth(1, 120);  // id
    sheet.setColumnWidth(2, 180);  // title
    sheet.setColumnWidth(3, 150);  // genre
    sheet.setColumnWidth(4, 300);  // imageUrl
    sheet.setColumnWidth(5, 400);  // review
    sheet.setColumnWidth(6, 300);  // videoUrl
    sheet.setColumnWidth(7, 80);   // rank
    sheet.setColumnWidth(8, 150);  // createdAt
  }
  
  Logger.log('Setup selesai! Sheet "' + SHEET_NAME + '" siap digunakan.');
  return 'OK';
}

/**
 * Handle GET requests
 */
function doGet(e) {
  const action = e.parameter.action || 'getMovies';
  
  let result;
  try {
    if (action === 'getMovies') {
      result = getMovies();
    } else if (action === 'getMovie') {
      result = getMovie(e.parameter.id);
    } else {
      result = { success: false, error: 'Unknown action: ' + action };
    }
  } catch(err) {
    result = { success: false, error: err.toString() };
  }
  
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Handle POST requests
 */
function doPost(e) {
  let result;
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    
    if (action === 'addMovie') {
      result = addMovie(body.movie);
    } else if (action === 'updateMovie') {
      result = updateMovie(body.movie);
    } else if (action === 'deleteMovie') {
      result = deleteMovie(body.id);
    } else if (action === 'reorderMovies') {
      result = reorderMovies(body.order);
    } else {
      result = { success: false, error: 'Unknown action: ' + action };
    }
  } catch(err) {
    result = { success: false, error: err.toString() };
  }
  
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Ambil semua film, diurutkan by rank
 */
function getMovies() {
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  
  if (data.length <= 1) {
    return { success: true, movies: [], total: 0 };
  }
  
  const headers = data[0];
  const movies = data.slice(1).map(row => {
    const movie = {};
    headers.forEach((h, i) => { movie[h] = row[i]; });
    return movie;
  }).filter(m => m.id && m.title); // Hanya baris yang valid
  
  // Sort by rank (ascending), then by createdAt
  movies.sort((a, b) => {
    if (a.rank && b.rank) return Number(a.rank) - Number(b.rank);
    if (a.rank) return -1;
    if (b.rank) return 1;
    return 0;
  });
  
  return { success: true, movies: movies, total: movies.length };
}

/**
 * Ambil satu film by ID
 */
function getMovie(id) {
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] == id) {
      const movie = {};
      headers.forEach((h, j) => { movie[h] = data[i][j]; });
      return { success: true, movie: movie };
    }
  }
  
  return { success: false, error: 'Film tidak ditemukan.' };
}

/**
 * Tambah film baru
 */
function addMovie(movie) {
  if (!movie.title || !movie.review) {
    return { success: false, error: 'Judul dan resensi wajib diisi.' };
  }
  
  const sheet = getSheet();
  const id = movie.id || Utilities.getUuid();
  const now = new Date().toISOString();
  const rank = movie.rank || getNextRank();
  
  sheet.appendRow([
    id,
    movie.title || '',
    movie.genre || '',
    movie.imageUrl || '',
    movie.review || '',
    movie.videoUrl || '',
    rank,
    now
  ]);
  
  // Log ke Drive (opsional)
  logToDrive_('ADD', { id, title: movie.title, timestamp: now });
  
  return { success: true, id: id, message: 'Film berhasil ditambahkan.' };
}

/**
 * Update film yang sudah ada
 */
function updateMovie(movie) {
  if (!movie.id) return { success: false, error: 'ID film tidak ditemukan.' };
  
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] == movie.id) {
      // Update row
      const rowNum = i + 1;
      sheet.getRange(rowNum, 1, 1, 8).setValues([[
        movie.id,
        movie.title || data[i][1],
        movie.genre || data[i][2],
        movie.imageUrl !== undefined ? movie.imageUrl : data[i][3],
        movie.review || data[i][4],
        movie.videoUrl !== undefined ? movie.videoUrl : data[i][5],
        movie.rank || data[i][6],
        data[i][7] // preserve createdAt
      ]]);
      
      logToDrive_('UPDATE', { id: movie.id, title: movie.title, timestamp: new Date().toISOString() });
      return { success: true, message: 'Film berhasil diperbarui.' };
    }
  }
  
  return { success: false, error: 'Film tidak ditemukan.' };
}

/**
 * Hapus film
 */
function deleteMovie(id) {
  if (!id) return { success: false, error: 'ID tidak valid.' };
  
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] == id) {
      const title = data[i][1];
      sheet.deleteRow(i + 1);
      logToDrive_('DELETE', { id: id, title: title, timestamp: new Date().toISOString() });
      return { success: true, message: 'Film "' + title + '" berhasil dihapus.' };
    }
  }
  
  return { success: false, error: 'Film tidak ditemukan.' };
}

/**
 * Reorder movies (update semua rank sekaligus)
 * body.order = [{id: '...', rank: 1}, ...]
 */
function reorderMovies(order) {
  if (!order || !Array.isArray(order)) {
    return { success: false, error: 'Format order tidak valid.' };
  }
  
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  
  order.forEach(item => {
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == item.id) {
        sheet.getRange(i + 1, 7).setValue(item.rank);
        break;
      }
    }
  });
  
  return { success: true, message: 'Urutan berhasil diperbarui.' };
}

// ===== HELPERS =====

function getSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    // Auto-create jika belum ada
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, 8).setValues([[
      'id', 'title', 'genre', 'imageUrl', 'review', 'videoUrl', 'rank', 'createdAt'
    ]]);
  }
  return sheet;
}

function getNextRank() {
  const sheet = getSheet();
  const data = sheet.getDataRange().getValues();
  let maxRank = 0;
  for (let i = 1; i < data.length; i++) {
    const r = Number(data[i][6]);
    if (r > maxRank) maxRank = r;
  }
  return maxRank + 1;
}

/**
 * Log aktivitas ke Google Drive (opsional — buat audit trail)
 */
function logToDrive_(action, data) {
  try {
    if (!DRIVE_FOLDER_ID || DRIVE_FOLDER_ID === 'YOUR_DRIVE_FOLDER_ID_HERE') return;
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const logFile = getOrCreateLogFile_(folder);
    const entry = new Date().toISOString() + ' | ' + action + ' | ' + JSON.stringify(data) + '\n';
    const content = logFile.getBlob().getDataAsString() + entry;
    logFile.setContent(content);
  } catch(e) {
    // Jangan gagalkan operasi utama karena log error
    Logger.log('Log error: ' + e.toString());
  }
}

function getOrCreateLogFile_(folder) {
  const fileName = 'hcc_activity_log.txt';
  const files = folder.getFilesByName(fileName);
  if (files.hasNext()) return files.next();
  return folder.createFile(fileName, '=== HCC Movie Activity Log ===\n', MimeType.PLAIN_TEXT);
}

// ===== TEST FUNCTIONS =====
// Jalankan fungsi ini dari editor GAS untuk test

function testGetMovies() {
  const result = getMovies();
  Logger.log(JSON.stringify(result));
}

function testAddSampleMovie() {
  const result = addMovie({
    title: 'Inception',
    genre: 'Sci-Fi / Thriller',
    imageUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=560&fit=crop',
    review: 'Sebuah mahakarya sinematik dari Christopher Nolan yang mempertanyakan batas antara mimpi dan realita.',
    videoUrl: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
    rank: 1
  });
  Logger.log(JSON.stringify(result));
}

function testAddSampleData() {
  const sampleMovies = [
    { title:'Inception', genre:'Sci-Fi / Thriller', imageUrl:'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=560&fit=crop', review:'Sebuah mahakarya sinematik dari Christopher Nolan yang mempertanyakan batas antara mimpi dan realita. Film ini menghadirkan konsep multi-layer dream yang belum pernah ada sebelumnya.', videoUrl:'https://www.youtube.com/watch?v=YoHD9XEInc0', rank:1 },
    { title:'The Dark Knight', genre:'Action / Drama', imageUrl:'https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=400&h=560&fit=crop', review:'Heath Ledger menghadirkan penampilan Joker yang tak tertandingi dalam sejarah sinema superhero. Nolan berhasil mengangkat film komik menjadi drama kejahatan yang dalam.', videoUrl:'https://www.youtube.com/watch?v=EXeTwQWrcwY', rank:2 },
    { title:'Interstellar', genre:'Sci-Fi / Adventure', imageUrl:'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400&h=560&fit=crop', review:'Perjalanan luar angkasa yang sekaligus menjadi perjalanan batin seorang ayah. Nolan berhasil menggabungkan fisika relativitas dengan emosi keluarga yang menguras air mata.', videoUrl:'https://www.youtube.com/watch?v=zSWdZVtXT7E', rank:3 },
    { title:'Parasite', genre:'Drama / Thriller', imageUrl:'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&h=560&fit=crop', review:'Film Korea pertama yang memenangkan Palme d\'Or dan Oscar Best Picture. Satire kelas sosial yang tajam dengan ketegangan yang mencekik.', videoUrl:'https://www.youtube.com/watch?v=5xH0HfJHsaY', rank:4 },
    { title:'Everything Everywhere All at Once', genre:'Sci-Fi / Comedy', imageUrl:'https://images.unsplash.com/photo-1515634928627-2a4e0dae3ddf?w=400&h=560&fit=crop', review:'Film paling orisinal dekade ini. Petualangan multiverse yang kacau namun penuh hati. Michelle Yeoh meraih Oscar dengan sangat layak.', videoUrl:'https://www.youtube.com/watch?v=wxN1T1uxQ2g', rank:5 },
    { title:'The Shawshank Redemption', genre:'Drama', imageUrl:'https://images.unsplash.com/photo-1524712245354-2c4e5e7121c0?w=400&h=560&fit=crop', review:'Kisah persahabatan di balik jeruji besi Shawshank adalah salah satu narasi paling menggerakkan dalam sejarah bioskop.', videoUrl:'https://www.youtube.com/watch?v=6hB3S9bIaco', rank:6 },
    { title:'Oppenheimer', genre:'Historical / Drama', imageUrl:'https://images.unsplash.com/photo-1633613286848-e6f43bbafb8d?w=400&h=560&fit=crop', review:'Epik tiga jam yang membakar. Kisah bapak bom atom dengan thriller intelektual dan renungan moral tentang sains dan perang.', videoUrl:'https://www.youtube.com/watch?v=uYPbbksJxIg', rank:7 },
    { title:'La La Land', genre:'Romance / Musical', imageUrl:'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=400&h=560&fit=crop', review:'Damien Chazelle merayakan mimpi, cinta, dan harga yang harus dibayar dengan gaya musical yang memukau.', videoUrl:'https://www.youtube.com/watch?v=0pdqf4P9MB8', rank:8 },
    { title:'Dune: Part Two', genre:'Sci-Fi / Epic', imageUrl:'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=560&fit=crop', review:'Denis Villeneuve menyempurnakan visi epiknya. Sinematografi Greig Fraser menciptakan dunia Arrakis yang terasa nyata dan brutal.', videoUrl:'https://www.youtube.com/watch?v=Way9Dexny3w', rank:9 },
  ];
  
  sampleMovies.forEach(m => addMovie(m));
  Logger.log('9 film sample berhasil ditambahkan!');
}
