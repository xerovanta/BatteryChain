# BatteryChain v2 — EV Battery Supply Chain Provenance System

> A production-ready blockchain platform where end users **never touch crypto or wallets**

---

## 🏗️ Architecture

```
[Users: email/password login]
        ↓
[React Frontend] ←—HTTP API—→ [Node.js + Express Backend]
                                    ↓                    ↓
                            [PostgreSQL]          [walletService.js]
                            (users, cache)         (AES-encrypted keys)
                                                         ↓
                                               [Ethereum / Hardhat]
                                               (BatteryChain.sol)
```

**Key design decision**: ethers.js is ONLY in the backend. The frontend makes regular HTTP API calls — no MetaMask, no crypto.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Git

### Step 1 — Set up the blockchain

```bash
cd blockchain/
npm install
# Start local Hardhat node
npx hardhat node
```

In another terminal:
```bash
cd blockchain/
npx hardhat run scripts/deploy.js --network localhost
# ✅ Saves contract address to deployment.json and backend/config/deployment.json
```

### Step 2 — Set up the backend

```bash
cd backend/
npm install
# Copy and configure env
copy .env.example .env
# Edit .env: set DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD

# Create PostgreSQL database
psql -U postgres -c "CREATE DATABASE batterychain_v2;"

# Run migrations
node database/migrate.js

# Seed demo data (optional)
node database/seed.js

# Start backend
npm run dev
# 🚀 Running at http://localhost:5000
```

### Step 3 — Set up the frontend

```bash
cd frontend/
npm install
npm run dev
# 🌐 Running at http://localhost:5173
```

---

## 📋 Demo Credentials

| Role         | Email                              | Password   |
|:-------------|:-----------------------------------|:-----------|
| Admin        | admin@batterychain.com             | Admin@123  |
| Manufacturer | manufacturer@batterychain.com      | Demo@123   |
| Distributor  | distributor@batterychain.com       | Demo@123   |
| Dealer       | dealer@batterychain.com            | Demo@123   |

---

## 🎯 10-Step Demo for Presentation

1. **Admin** logs in → goes to User Approvals → approves manufacturer, distributor, dealer
   - Approval auto-generates an Ethereum wallet for each user
   - Blockchain role is automatically granted to each wallet

2. **Manufacturer** logs in → Register Battery:
   - Serial: `BAT-DEMO-001`, Model: `EV-LFP-72V-100Ah`, Warranty: 365 days
   - Backend signs the blockchain transaction — user sees a loading spinner

3. **Manufacturer** clicks Transfer → selects distributor → initiates transfer on blockchain

4. **Distributor** logs in → Inbox → confirms receipt (blockchain TX auto-signed by backend)

5. **Distributor** → Inventory → transfers to dealer

6. **Dealer** logs in → Inbox → confirms receipt

7. **Dealer** → Inventory → Record Sale:
   - Customer: Rahul Kumar, Phone: 9876543210
   - Warranty activates on blockchain → QR code generated

8. Open **http://localhost:5173/verify/BAT-DEMO-001** on a phone or another browser
   - See: green GENUINE banner, full supply chain timeline with tx hashes, warranty status

9. Try **http://localhost:5173/verify/FAKE-BATTERY-999**
   - See: dramatic red WARNING — not found on blockchain

10. Admin dashboard → suspicious activity → show analytics

---

## 📁 Project Structure

```
BatteryChain v2/
├── blockchain/                    # Hardhat + Solidity
│   ├── contracts/BatteryChain.sol # Smart contract
│   ├── scripts/deploy.js          # Deployment
│   ├── scripts/grantRoles.js      # Manual role grants
│   ├── test/BatteryChain.test.js  # Test suite
│   └── hardhat.config.js
├── backend/                       # Node.js + Express
│   ├── config/env.js              # Config (reads .env)
│   ├── database/
│   │   ├── pool.js                # PostgreSQL pool
│   │   ├── migrations/001_init.sql
│   │   ├── migrate.js             # Run migrations
│   │   └── seed.js                # Demo data
│   ├── services/
│   │   ├── walletService.js       # ⭐ Custodial wallets (AES encrypted)
│   │   ├── blockchainService.js   # Contract calls
│   │   └── syncService.js         # Event indexing worker
│   ├── controllers/               # All API controllers
│   ├── middleware/                # Auth + RBAC
│   ├── routes/index.js            # All routes
│   ├── app.js
│   └── server.js
└── frontend/                      # React + Vite + Tailwind
    ├── src/
    │   ├── context/AuthContext.jsx
    │   ├── services/api.js         # HTTP only, NO ethers.js
    │   ├── components/             # Sidebar, TxStatus, QRDisplay, Skeleton
    │   └── pages/                  # 7 portal pages
    └── vite.config.js
```

---

## 🔒 Security Notes

- Private keys encrypted with AES-256-CBC before database storage
- Admin key comes from Hardhat Account 0 (change for production!)
- JWT access tokens expire in 15 minutes, refresh tokens in 7 days
- Refresh tokens stored as SHA-256 hashes in database
- No wallet addresses or private keys ever sent to frontend

---

## 🌐 Deploy to Sepolia Testnet

```bash
# In blockchain/.env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
ADMIN_PRIVATE_KEY=0xyour_real_private_key

cd blockchain/
npx hardhat run scripts/deploy.js --network sepolia
```

Update `backend/.env`:
```
BLOCKCHAIN_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
BATTERYCHAIN_CONTRACT_ADDRESS=0x...  (from deployment output)
```
