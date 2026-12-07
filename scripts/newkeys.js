// Bikin wallet demo baru: node scripts/newkeys.js [jumlah]
const { ethers } = require("ethers");
const n = Number(process.argv[2] || 5);
const wallets = Array.from({ length: n }, () => ethers.Wallet.createRandom());
wallets.forEach((w, i) => console.log(`Pemilih ${i + 1}: ${w.address}`));
console.log(
  "\nTempel ke .env (wallet DEV saja, jangan dipakai di tempat lain):",
);
console.log("DEMO_KEYS=" + wallets.map((w) => w.privateKey).join(","));
