import chaiPkg from "chai";
const { expect } = chaiPkg;
import hre from "hardhat";
const { ethers } = hre;
import helpersPkg from "@nomicfoundation/hardhat-network-helpers";
const { time } = helpersPkg;

describe("BatteryChain", function () {
  let contract;
  let admin, manufacturer, distributor, dealer, other;

  const SERIAL = "BAT-TEST-001";
  const MODEL = "EV-LFP-72V";
  const MANUFACTURER_NAME = "TechBatt Industries";
  const WARRANTY_DAYS = 365;

  const Role = { NONE: 0, MANUFACTURER: 1, DISTRIBUTOR: 2, DEALER: 3 };

  beforeEach(async () => {
    [admin, manufacturer, distributor, dealer, other] = await ethers.getSigners();
    const BatteryChain = await ethers.getContractFactory("BatteryChain");
    contract = await BatteryChain.deploy();
    await contract.waitForDeployment();

    await contract.connect(admin).grantRole(manufacturer.address, Role.MANUFACTURER);
    await contract.connect(admin).grantRole(distributor.address, Role.DISTRIBUTOR);
    await contract.connect(admin).grantRole(dealer.address, Role.DEALER);
  });

  describe("Role Management", function () {
    it("should set deployer as admin", async () => {
      expect(await contract.admin()).to.equal(admin.address);
    });

    it("should grant roles correctly", async () => {
      expect(await contract.getRole(manufacturer.address)).to.equal(Role.MANUFACTURER);
      expect(await contract.getRole(distributor.address)).to.equal(Role.DISTRIBUTOR);
      expect(await contract.getRole(dealer.address)).to.equal(Role.DEALER);
    });

    it("should revoke roles", async () => {
      await contract.connect(admin).revokeRole(manufacturer.address);
      expect(await contract.getRole(manufacturer.address)).to.equal(Role.NONE);
    });

    it("should reject role grants from non-admin", async () => {
      await expect(
        contract.connect(other).grantRole(other.address, Role.MANUFACTURER)
      ).to.be.revertedWith("BatteryChain: caller is not admin");
    });

    it("should emit RoleGranted event", async () => {
      await expect(contract.connect(admin).grantRole(other.address, Role.DEALER))
        .to.emit(contract, "RoleGranted")
        .withArgs(other.address, Role.DEALER);
    });
  });

  describe("Battery Registration", function () {
    it("should register a battery", async () => {
      const now = Math.floor(Date.now() / 1000);
      await contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS);

      const b = await contract.getBattery(SERIAL);
      expect(b.exists).to.be.true;
      expect(b.serialNumber).to.equal(SERIAL);
      expect(b.model).to.equal(MODEL);
      expect(b.currentStage).to.equal(0);
      expect(b.currentCustodian).to.equal(manufacturer.address);
    });

    it("should emit BatteryRegistered event", async () => {
      const now = Math.floor(Date.now() / 1000);
      await expect(
        contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS)
      ).to.emit(contract, "BatteryRegistered");
    });

    it("should prevent duplicate registration", async () => {
      const now = Math.floor(Date.now() / 1000);
      await contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS);
      await expect(
        contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS)
      ).to.be.revertedWith("BatteryChain: battery already registered");
    });

    it("should reject registration from non-manufacturer", async () => {
      const now = Math.floor(Date.now() / 1000);
      await expect(
        contract.connect(other).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS)
      ).to.be.revertedWith("BatteryChain: insufficient role");
    });
  });

  describe("Full Supply Chain Flow", function () {
    let now;

    beforeEach(async () => {
      now = Math.floor(Date.now() / 1000);
      await contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS);
    });

    it("should complete full journey: manufacturer → distributor → dealer → sold", async () => {
      await contract.connect(manufacturer).transferToDistributor(SERIAL, distributor.address);
      let b = await contract.getBattery(SERIAL);
      expect(b.currentStage).to.equal(1);

      await contract.connect(distributor).confirmDistributorReceipt(SERIAL);
      b = await contract.getBattery(SERIAL);
      expect(b.currentStage).to.equal(2);

      await contract.connect(distributor).transferToDealer(SERIAL, dealer.address);
      b = await contract.getBattery(SERIAL);
      expect(b.currentStage).to.equal(3);

      await contract.connect(dealer).confirmDealerReceipt(SERIAL);
      b = await contract.getBattery(SERIAL);
      expect(b.currentStage).to.equal(4);

      const saleDate = Math.floor(Date.now() / 1000);
      await contract.connect(dealer).recordCustomerSale(SERIAL, "Rahul Kumar", saleDate);
      b = await contract.getBattery(SERIAL);
      expect(b.currentStage).to.equal(5);
      expect(b.warrantyActive).to.be.true;
      expect(b.customerName).to.equal("Rahul Kumar");
    });

    it("should record complete transfer history", async () => {
      await contract.connect(manufacturer).transferToDistributor(SERIAL, distributor.address);
      await contract.connect(distributor).confirmDistributorReceipt(SERIAL);
      await contract.connect(distributor).transferToDealer(SERIAL, dealer.address);
      await contract.connect(dealer).confirmDealerReceipt(SERIAL);

      const history = await contract.getBatteryHistory(SERIAL);
      expect(history.froms.length).to.equal(4);
    });

    it("should prevent invalid stage transitions", async () => {
      await expect(
        contract.connect(distributor).confirmDistributorReceipt(SERIAL)
      ).to.be.revertedWith("BatteryChain: not awaiting distributor receipt");
    });
  });

  describe("Warranty", function () {
    it("should activate warranty on sale", async () => {
      const now = Math.floor(Date.now() / 1000);
      await contract.connect(manufacturer).registerBattery(SERIAL, MODEL, MANUFACTURER_NAME, now, WARRANTY_DAYS);
      await contract.connect(manufacturer).transferToDistributor(SERIAL, distributor.address);
      await contract.connect(distributor).confirmDistributorReceipt(SERIAL);
      await contract.connect(distributor).transferToDealer(SERIAL, dealer.address);
      await contract.connect(dealer).confirmDealerReceipt(SERIAL);

      await contract.connect(dealer).recordCustomerSale(SERIAL, "Test Customer", now);

      const w = await contract.checkWarranty(SERIAL);
      expect(w.active).to.be.true;
      expect(w.expiry).to.equal(BigInt(now) + BigInt(WARRANTY_DAYS) * 86400n);
    });
  });

  describe("Public Verification", function () {
    it("should return false for non-existent battery", async () => {
      const b = await contract.getBattery("FAKE-SERIAL");
      expect(b.exists).to.be.false;
    });
  });
});
