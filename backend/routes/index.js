const express = require("express");
const router = express.Router();

const { authenticate } = require("../middleware/authMiddleware");
const { requireRole } = require("../middleware/rbacMiddleware");

const authController = require("../controllers/authController");
const adminController = require("../controllers/adminController");
const manufacturerController = require("../controllers/manufacturerController");
const distributorController = require("../controllers/distributorController");
const dealerController = require("../controllers/dealerController");
const verifyController = require("../controllers/verifyController");

// ─── Auth Routes ─────────────────────────────────────────────────────────────
router.post("/auth/register", authController.register);
router.post("/auth/login", authController.login);
router.post("/auth/logout", authController.logout);
router.post("/auth/refresh", authController.refreshToken);
router.get("/auth/me", authenticate, authController.getMe);

// ─── Public Verification ─────────────────────────────────────────────────────
router.get("/verify/qr/:qrCode", verifyController.verifyByQR);
router.get("/verify/:serial", verifyController.verifyBattery);

// ─── Manufacturer Routes ──────────────────────────────────────────────────────
router.post("/manufacturer/battery", authenticate, requireRole("manufacturer"), manufacturerController.registerBattery);
router.get("/manufacturer/batteries", authenticate, requireRole("manufacturer"), manufacturerController.getBatteries);
router.post("/manufacturer/transfer/:serial", authenticate, requireRole("manufacturer"), manufacturerController.transferToDistributor);
router.get("/manufacturer/distributors", authenticate, requireRole("manufacturer"), manufacturerController.getDistributors);

// ─── Distributor Routes ───────────────────────────────────────────────────────
router.get("/distributor/inbox", authenticate, requireRole("distributor"), distributorController.getInbox);
router.post("/distributor/confirm/:serial", authenticate, requireRole("distributor"), distributorController.confirmReceipt);
router.get("/distributor/inventory", authenticate, requireRole("distributor"), distributorController.getInventory);
router.post("/distributor/transfer/:serial", authenticate, requireRole("distributor"), distributorController.transferToDealer);
router.get("/distributor/dealers", authenticate, requireRole("distributor"), distributorController.getDealers);

// ─── Dealer Routes ────────────────────────────────────────────────────────────
router.get("/dealer/inbox", authenticate, requireRole("dealer"), dealerController.getInbox);
router.post("/dealer/confirm/:serial", authenticate, requireRole("dealer"), dealerController.confirmReceipt);
router.get("/dealer/inventory", authenticate, requireRole("dealer"), dealerController.getInventory);
router.post("/dealer/sell/:serial", authenticate, requireRole("dealer"), dealerController.recordSale);
router.get("/dealer/sold", authenticate, requireRole("dealer"), dealerController.getSold);

// ─── Admin Routes ─────────────────────────────────────────────────────────────
router.get("/admin/users", authenticate, requireRole("admin"), adminController.getUsers);
router.post("/admin/approve/:userId", authenticate, requireRole("admin"), adminController.approveUser);
router.post("/admin/reject/:userId", authenticate, requireRole("admin"), adminController.rejectUser);
router.get("/admin/stats", authenticate, requireRole("admin"), adminController.getStats);
router.get("/admin/suspicious", authenticate, requireRole("admin"), adminController.getSuspicious);
router.get("/admin/pending-count", authenticate, requireRole("admin"), adminController.getPendingCount);

module.exports = router;
