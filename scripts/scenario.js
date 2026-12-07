// Skenario: pemilih demo memilih kecuali pemilih terakhir, uji penolakan, cetak hasil sementara.
// Pemilih terakhir disisakan untuk voting manual; skrip ini membiarkan voting tetap terbuka.
const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

// ===== KONFIGURASI =====
const RPC_URL = "http://10.64.24.101:8585";
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAddressContractAnda"; // ganti dengan address contract hasil deploy Anda
const ABI_PATH = path.resolve("artifacts", "Voting.json");
const CHOICES = [0, 1, 0, 2, 0]; // pilihan pemilih ke-1, 2, dst (index kandidat)
// =======================

try {
  process.loadEnvFile(".env");
} catch {}
const abi = (() => {
  const j = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
  return Array.isArray(j) ? j : j.abi;
})();

async function attempt(label, fn) {
  try {
    const tx = await fn();
    await tx.wait();
    console.log(`  BERHASIL  ${label}`);
  } catch (e) {
    console.log(
      `  DITOLAK   ${label}\n            -> ${e.reason || e.shortMessage || e.message}`,
    );
  }
}

async function main() {
  const keys = (process.env.DEMO_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (keys.length < 2)
    throw new Error("Butuh minimal 2 DEMO_KEYS: satu untuk simulasi dan satu untuk voting manual.");

  const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
    cacheTimeout: -1,
    staticNetwork: true,
  });
  const voters = keys.map((k) => new ethers.Wallet(k, provider));
  const autoVoters = voters.slice(0, -1);
  const manualVoter = voters.at(-1);
  const voting = new ethers.Contract(CONTRACT_ADDRESS, abi, provider);
  const names = Array.from((await voting.getResults())[0]);

  if (Number(await voting.status()) !== 1)
    throw new Error("Voting belum dibuka. Jalankan seed dulu (AUTO_START).");

  console.log("1) Simulasi pemilih (pemilih terakhir disisakan untuk manual)");
  for (const [i, w] of autoVoters.entries()) {
    const c = CHOICES[i % CHOICES.length];
    await attempt(`Pemilih ${i + 1} -> ${names[c]}`, () =>
      voting.connect(w).vote(c),
    );
  }

  console.log("\n2) Uji penolakan");
  await attempt("Pemilih 1 memilih LAGI", () =>
    voting.connect(autoVoters[0]).vote(0),
  );
  const stranger = ethers.Wallet.createRandom().connect(provider);
  try {
    await voting.connect(stranger).vote.staticCall(0);
    console.log("  (seharusnya ditolak)");
  } catch (e) {
    console.log(
      `  DITOLAK   Orang tak terdaftar memilih\n            -> ${e.reason || e.shortMessage}`,
    );
  }

  console.log(`\n3) Voting manual: Pemilih ${voters.length} (${manualVoter.address})`);
  console.log("   Login sebagai pemilih tersebut di aplikasi, lalu pilih kandidat. Voting tetap terbuka.");

  const nums = Array.from((await voting.getResults())[1]).map(Number);
  const max = Math.max(...nums);
  console.log("\nHasil sementara (sebelum voting manual):");
  names.forEach((n, i) => console.log(`  ${n}: ${nums[i]} suara`));
  const winners = names.filter((_, i) => nums[i] === max && max > 0);
  console.log(
    winners.length === 0
      ? "Tidak ada suara."
      : winners.length > 1
        ? `SERI: ${winners.join(", ")}`
        : `PEMENANG: ${winners[0]}`,
  );
}

main().catch((e) => {
  console.error(e.reason || e.message || e);
  process.exitCode = 1;
});
