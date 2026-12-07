# Praktikum 13: E-Voting di Blockchain

Voting sederhana: pilih kandidat dengan satu klik, satu pemilih satu suara, dashboard hasil
dengan pemenang. Aturan ditegakkan contract, bukan tampilan web.

## Peran dan aturan
- **Admin** (deployer): mendaftarkan pemilih, membuka dan menutup voting.
- **Pemilih terdaftar**: memilih sekali saat voting Dibuka.
- Ditolak contract: belum terdaftar, memilih dua kali, memilih saat belum dibuka/sudah ditutup, non-admin mengatur voting.

## Isi
`contracts/Voting.sol`, `deploy/01_deploy.js`, `scripts/{newkeys,seed,scenario}.js`, `app.js`, `views/`.
`cmu.config.js` tidak disertakan: salin ke project hasil `cmu create`, hapus contract/deploy contoh lain.
Judul dan daftar kandidat diubah di bagian atas `deploy/01_deploy.js`.

## Langkah
```bash
npm install
node scripts/newkeys.js 5        # tempel DEMO_KEYS ke .env (PRIVATE_KEY = wallet deployer)
cmu wallet use main && cmu compile && cmu deploy
```
Isi `CONTRACT_ADDRESS` (+ samakan `RPC_URL`, `CHAIN_ID`) di `app.js`, `scripts/seed.js`, `scripts/scenario.js`, lalu:
```bash
node scripts/seed.js        # saldo gas, daftarkan pemilih, buka voting
node app.js                 # http://localhost:3000
node scripts/scenario.js    # (opsional) simulasi pemilih kecuali pemilih terakhir; voting tetap terbuka
```
Pemilih terakhir di `DEMO_KEYS` disisakan untuk voting manual. Dengan 5 key, 4 memilih otomatis dan Pemilih 5 memilih lewat aplikasi. Untuk 5 suara otomatis plus 1 manual, siapkan 6 key.

## Praktik dua browser
Chrome + Edge, atau Chrome biasa + Incognito (cookie terpisah).
1. Browser 1: login **Pemilih 1**, klik kandidat. Coba klik lagi: ditolak.
2. Browser 2: login **Pemilih 2**, buka **Dashboard** (refresh otomatis), lalu pilih. Perhatikan angka berubah.
3. Login **Admin**: tutup voting. Dashboard menampilkan pemenang.
4. Uji penolakan: pemilih memilih setelah ditutup; non-admin membuka /admin lalu menutup voting.

## Bahan diskusi
- Apa yang dijamin blockchain (suara tidak bisa diubah, hitungan transparan) dan apa yang tidak (kerahasiaan pilihan)?
- Siapa yang menjamin "satu orang satu suara"? Di sini admin yang mendaftarkan, jadi admin masih titik kepercayaan.
- Teknologi terkini yang bisa menutup celah: zero-knowledge proof (voting rahasia), identitas terdesentralisasi (DID), layer 2 untuk biaya gas.

## Keterbatasan
- Belum diuji di jaringan CointMU (dibuat tanpa akses node).
- Login hanya memilih identitas lewat cookie (simulasi), wallet dipegang server (custodial). Jalankan di localhost/jaringan lab.
- Suara tidak rahasia: data transaksi on-chain publik, pilihan bisa ditelusuri oleh yang paham.
- Bukan sistem pemilu sungguhan. `.env` jangan di-commit atau dibagikan.
