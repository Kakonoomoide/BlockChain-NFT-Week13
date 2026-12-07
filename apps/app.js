const express = require("express");
const { ethers } = require("ethers");
const fs = require("node:fs");
const path = require("node:path");

// ===== KONFIGURASI (edit bagian ini saja) =====
const PORT = 3000;
const RPC_URL = "http://10.64.24.101:8585";
const CHAIN_ID = 1912;
const CONTRACT_ADDRESS = "0xGantiDenganAddressContractAnda"; // ganti dengan address contract hasil deploy Anda
const ABI_PATH = path.resolve("artifacts", "Voting.json");
// ==============================================

try {
  process.loadEnvFile(".env");
} catch {}
if (!ethers.isAddress(CONTRACT_ADDRESS))
  throw new Error("CONTRACT_ADDRESS belum diisi di app.js");
if (!process.env.PRIVATE_KEY)
  throw new Error("PRIVATE_KEY belum diisi di .env");

const json = JSON.parse(fs.readFileSync(ABI_PATH, "utf8"));
const abi = Array.isArray(json) ? json : json.abi;
const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, {
  cacheTimeout: -1,
  staticNetwork: true,
});

// Wallet 0 = admin, sisanya = pemilih (DEMO_KEYS). Tiap browser login sebagai salah satunya.
const keys = [
  process.env.PRIVATE_KEY,
  ...(process.env.DEMO_KEYS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
];
const users = keys.map((k, i) => ({
  idx: i,
  label: i === 0 ? "Admin" : `Pemilih ${i}`,
  wallet: new ethers.Wallet(k, provider),
}));
users.forEach((u) => {
  u.address = u.wallet.address;
});

const voting = new ethers.Contract(CONTRACT_ADDRESS, abi, provider);
const as = (u) => voting.connect(u.wallet);
const short = (a) => `${a.slice(0, 6)}...${a.slice(-4)}`;
const errText = (e) => e.reason || e.shortMessage || e.message;
const STATUS = ["Persiapan", "Dibuka", "Ditutup"];

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: false }));

const readCookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((c) => c.trim().split("="))
      .filter((p) => p[0]),
  );

app.use(async (req, res, next) => {
  const idx = Number(readCookies(req).uid);
  req.user = Number.isInteger(idx) && users[idx] ? users[idx] : null;
  Object.assign(res.locals, {
    me: req.user,
    balance: null,
    short,
    ok: req.query.ok || null,
    err: req.query.err || null,
  });
  if (req.user && req.path !== "/login") {
    try {
      res.locals.balance = ethers.formatEther(
        await provider.getBalance(req.user.address),
      );
    } catch {
      /* abaikan */
    }
  }
  next();
});
const requireLogin = (req, res, next) =>
  req.user ? next() : res.redirect("/login");

const act =
  (fn, back = () => "/") =>
  async (req, res) => {
    try {
      const msg = await fn(req);
      res.redirect(`${back(req)}?ok=${encodeURIComponent(msg)}`);
    } catch (e) {
      res.redirect(`${back(req)}?err=${encodeURIComponent(errText(e))}`);
    }
  };

// Ambil seluruh keadaan voting (hasil, status, partisipasi)
async function loadState() {
  const [title, status, registered, voted, res] = await Promise.all([
    voting.title(),
    voting.status(),
    voting.registeredCount(),
    voting.votedCount(),
    voting.getResults(),
  ]);
  const names = Array.from(res[0]);
  const counts = Array.from(res[1]).map(Number);
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  const rows = names.map((name, id) => ({
    id,
    name,
    votes: counts[id],
    pct: total ? ((counts[id] * 100) / total).toFixed(1) : "0.0",
    leading: max > 0 && counts[id] === max,
  }));
  return {
    title,
    statusIdx: Number(status),
    status: STATUS[Number(status)],
    registered: Number(registered),
    voted: Number(voted),
    total,
    rows,
    winners: rows.filter((r) => r.leading).map((r) => r.name),
  };
}

// ----- Login (simulasi) -----
app.get("/login", (req, res) => res.render("login", { users }));
app.post("/login", (req, res) => {
  const i = Number(req.body.uid);
  if (!users[i])
    return res.redirect(
      "/login?err=" + encodeURIComponent("Pengguna tidak valid"),
    );
  res.cookie("uid", String(i), { httpOnly: true, sameSite: "lax" });
  res.redirect("/");
});
app.get("/logout", (req, res) => {
  res.clearCookie("uid");
  res.redirect("/login");
});

// ----- Halaman memilih -----
app.get("/", requireLogin, async (req, res) => {
  try {
    const state = await loadState();
    const [registered, voted] = await Promise.all([
      voting.isRegistered(req.user.address),
      voting.hasVoted(req.user.address),
    ]);
    res.render("index", { state, voter: { registered, voted } });
  } catch (e) {
    res.status(500).send("Gagal membaca contract: " + errText(e));
  }
});

app.post(
  "/vote",
  requireLogin,
  act(async (req) => {
    const tx = await as(req.user).vote(Number(req.body.id));
    await tx.wait();
    return "Suara Anda berhasil dicatat. Terima kasih!";
  }),
);

// ----- Dashboard hasil (auto-refresh) -----
app.get("/results", requireLogin, async (req, res) => {
  try {
    const state = await loadState();
    const voters = await Promise.all(
      users
        .filter((u) => u.idx > 0)
        .map(async (u) => ({
          label: u.label,
          address: u.address,
          registered: await voting.isRegistered(u.address),
          voted: await voting.hasVoted(u.address),
        })),
    );
    res.render("results", { state, voters });
  } catch (e) {
    res.status(500).send("Gagal membaca contract: " + errText(e));
  }
});

// ----- Admin (peran ditegakkan contract) -----
app.get("/admin", requireLogin, async (req, res) => {
  try {
    res.render("admin", {
      state: await loadState(),
      admin: await voting.admin(),
      voterList: users.filter((u) => u.idx > 0),
    });
  } catch (e) {
    res.status(500).send(errText(e));
  }
});
app.post(
  "/admin/register-all",
  requireLogin,
  act(
    async (req) => {
      const list = users.filter((u) => u.idx > 0).map((u) => u.address);
      const tx = await as(req.user).registerVoters(list);
      await tx.wait();
      return `${list.length} pemilih demo didaftarkan`;
    },
    () => "/admin",
  ),
);
app.post(
  "/admin/register",
  requireLogin,
  act(
    async (req) => {
      if (!ethers.isAddress(req.body.address))
        throw new Error("Alamat tidak valid");
      const tx = await as(req.user).registerVoters([req.body.address]);
      await tx.wait();
      return `${req.body.address} didaftarkan`;
    },
    () => "/admin",
  ),
);
app.post(
  "/admin/start",
  requireLogin,
  act(
    async (req) => {
      const tx = await as(req.user).start();
      await tx.wait();
      return "Voting DIBUKA";
    },
    () => "/admin",
  ),
);
app.post(
  "/admin/end",
  requireLogin,
  act(
    async (req) => {
      const tx = await as(req.user).end();
      await tx.wait();
      return "Voting DITUTUP";
    },
    () => "/admin",
  ),
);

app.listen(PORT, () => console.log(`dApp jalan di http://localhost:${PORT}`));
