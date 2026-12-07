const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

// ===== KONFIGURASI (edit bagian ini saja) =====
const RPC_URL = "http://10.64.24.101:8585"; // server: 'http://10.64.24.101:8585'
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAddressContractAnda"; // ganti dengan address contract hasil deploy Anda
const ABI_PATH = path.resolve("artifacts", "Voting.json");

const FUND_PER_WALLET = "0.5"; // saldo native tiap pemilih (buat gas)
const AUTO_START = true; // langsung buka voting setelah pemilih didaftarkan
// ==============================================

try {
  process.loadEnvFile(".env");
} catch {}
const abi = (() => {
  const j = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
  return Array.isArray(j) ? j : j.abi;
})();

async function main() {
  if (!ethers.isAddress(CONTRACT_ADDRESS))
    throw new Error("CONTRACT_ADDRESS belum diisi di seed.js");
  if (!process.env.PRIVATE_KEY)
    throw new Error("PRIVATE_KEY belum diisi di .env");
  const keys = (process.env.DEMO_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (keys.length < 3)
    throw new Error(
      "Butuh minimal 3 DEMO_KEYS. Jalankan: node scripts/newkeys.js 5",
    );

  const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
    cacheTimeout: -1,
    staticNetwork: true,
  });
  if ((await provider.getCode(CONTRACT_ADDRESS)) === "0x")
    throw new Error(`Tidak ada contract di ${CONTRACT_ADDRESS}`);

  const admin = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const voting = new ethers.Contract(CONTRACT_ADDRESS, abi, admin);
  const voters = keys.map((k) => new ethers.Wallet(k).address);

  console.log("Admin:", admin.address);
  for (const [i, addr] of voters.entries()) {
    const tx = await admin.sendTransaction({
      to: addr,
      value: ethers.parseEther(FUND_PER_WALLET),
    });
    await tx.wait();
    console.log(
      `+ Pemilih ${i + 1} (${addr}) diberi ${FUND_PER_WALLET} native`,
    );
  }

  let tx = await voting.registerVoters(voters);
  await tx.wait();
  console.log(`+ ${voters.length} pemilih didaftarkan`);

  if (AUTO_START && Number(await voting.status()) === 0) {
    tx = await voting.start();
    await tx.wait();
    console.log("+ Voting DIBUKA");
  }
}

main().catch((e) => {
  console.error(e.reason || e.message || e);
  process.exitCode = 1;
});
