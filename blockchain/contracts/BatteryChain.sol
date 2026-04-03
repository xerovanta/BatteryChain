// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BatteryChain
 * @notice EV Battery Supply Chain Provenance System
 * @dev Custodial wallet model — backend signs all transactions on behalf of users
 */
contract BatteryChain {

    // ─────────────────────────────────────────────────────────────
    //  Enums & Structs
    // ─────────────────────────────────────────────────────────────

    enum Role { NONE, MANUFACTURER, DISTRIBUTOR, DEALER }

    enum Stage {
        MANUFACTURED,        // 0
        TRANSFERRED_TO_DIST, // 1
        AT_DISTRIBUTOR,      // 2
        TRANSFERRED_TO_DEALER,// 3
        AT_DEALER,           // 4
        SOLD                 // 5
    }

    struct TransferRecord {
        address from;
        address to;
        Stage   stage;
        uint256 timestamp;
        string  notes;
    }

    struct Battery {
        string  serialNumber;
        string  model;
        string  manufacturerName;
        uint256 manufactureDate;
        uint256 warrantyDays;
        Stage   currentStage;
        address currentCustodian;
        bool    warrantyActive;
        uint256 warrantyExpiry;   // unix timestamp
        string  customerName;
        uint256 saleDate;
        bool    exists;
    }

    // ─────────────────────────────────────────────────────────────
    //  Storage
    // ─────────────────────────────────────────────────────────────

    address public admin;

    mapping(address => Role) public roles;
    mapping(string => Battery) private batteries;
    mapping(string => TransferRecord[]) private batteryHistory;

    // ─────────────────────────────────────────────────────────────
    //  Events
    // ─────────────────────────────────────────────────────────────

    event RoleGranted(address indexed wallet, Role role);
    event RoleRevoked(address indexed wallet);

    event BatteryRegistered(
        string indexed serialNumber,
        string model,
        string manufacturerName,
        address indexed manufacturer,
        uint256 manufactureDate
    );

    event TransferInitiated(
        string indexed serialNumber,
        address indexed from,
        address indexed to,
        Stage stage
    );

    event ReceiptConfirmed(
        string indexed serialNumber,
        address indexed confirmedBy,
        Stage stage
    );

    event CustomerSaleRecorded(
        string indexed serialNumber,
        string customerName,
        uint256 saleDate,
        address indexed dealer
    );

    event WarrantyActivated(
        string indexed serialNumber,
        uint256 warrantyExpiry
    );

    // ─────────────────────────────────────────────────────────────
    //  Modifiers
    // ─────────────────────────────────────────────────────────────

    modifier onlyAdmin() {
        require(msg.sender == admin, "BatteryChain: caller is not admin");
        _;
    }

    modifier onlyRole(Role required) {
        require(roles[msg.sender] == required, "BatteryChain: insufficient role");
        _;
    }

    modifier batteryExists(string memory serial) {
        require(batteries[serial].exists, "BatteryChain: battery not found");
        _;
    }

    // ─────────────────────────────────────────────────────────────
    //  Constructor
    // ─────────────────────────────────────────────────────────────

    constructor() {
        admin = msg.sender;
    }

    // ─────────────────────────────────────────────────────────────
    //  Admin Functions
    // ─────────────────────────────────────────────────────────────

    /// @notice Grant a role to a wallet address (called when admin approves a user)
    function grantRole(address wallet, Role role) external onlyAdmin {
        require(wallet != address(0), "BatteryChain: zero address");
        require(role != Role.NONE, "BatteryChain: cannot grant NONE role");
        roles[wallet] = role;
        emit RoleGranted(wallet, role);
    }

    /// @notice Revoke a role from a wallet address
    function revokeRole(address wallet) external onlyAdmin {
        roles[wallet] = Role.NONE;
        emit RoleRevoked(wallet);
    }

    // ─────────────────────────────────────────────────────────────
    //  Manufacturer Functions
    // ─────────────────────────────────────────────────────────────

    /// @notice Register a new battery on-chain
    function registerBattery(
        string memory serial,
        string memory model,
        string memory manufacturerName,
        uint256 manufactureDate,
        uint256 warrantyDays
    ) external onlyRole(Role.MANUFACTURER) {
        require(!batteries[serial].exists, "BatteryChain: battery already registered");
        require(bytes(serial).length > 0, "BatteryChain: empty serial");

        batteries[serial] = Battery({
            serialNumber: serial,
            model: model,
            manufacturerName: manufacturerName,
            manufactureDate: manufactureDate,
            warrantyDays: warrantyDays,
            currentStage: Stage.MANUFACTURED,
            currentCustodian: msg.sender,
            warrantyActive: false,
            warrantyExpiry: 0,
            customerName: "",
            saleDate: 0,
            exists: true
        });

        batteryHistory[serial].push(TransferRecord({
            from: address(0),
            to: msg.sender,
            stage: Stage.MANUFACTURED,
            timestamp: block.timestamp,
            notes: "Battery registered by manufacturer"
        }));

        emit BatteryRegistered(serial, model, manufacturerName, msg.sender, manufactureDate);
    }

    /// @notice Initiate transfer from manufacturer to distributor
    function transferToDistributor(
        string memory serial,
        address distributorWallet
    ) external onlyRole(Role.MANUFACTURER) batteryExists(serial) {
        Battery storage b = batteries[serial];
        require(b.currentStage == Stage.MANUFACTURED, "BatteryChain: invalid stage");
        require(b.currentCustodian == msg.sender, "BatteryChain: not current custodian");
        require(roles[distributorWallet] == Role.DISTRIBUTOR, "BatteryChain: target is not a distributor");

        b.currentStage = Stage.TRANSFERRED_TO_DIST;
        b.currentCustodian = distributorWallet;

        batteryHistory[serial].push(TransferRecord({
            from: msg.sender,
            to: distributorWallet,
            stage: Stage.TRANSFERRED_TO_DIST,
            timestamp: block.timestamp,
            notes: "Transferred to distributor"
        }));

        emit TransferInitiated(serial, msg.sender, distributorWallet, Stage.TRANSFERRED_TO_DIST);
    }

    // ─────────────────────────────────────────────────────────────
    //  Distributor Functions
    // ─────────────────────────────────────────────────────────────

    /// @notice Distributor confirms receipt from manufacturer
    function confirmDistributorReceipt(string memory serial)
        external
        onlyRole(Role.DISTRIBUTOR)
        batteryExists(serial)
    {
        Battery storage b = batteries[serial];
        require(b.currentStage == Stage.TRANSFERRED_TO_DIST, "BatteryChain: not awaiting distributor receipt");
        require(b.currentCustodian == msg.sender, "BatteryChain: battery not assigned to you");

        b.currentStage = Stage.AT_DISTRIBUTOR;

        batteryHistory[serial].push(TransferRecord({
            from: b.currentCustodian,
            to: msg.sender,
            stage: Stage.AT_DISTRIBUTOR,
            timestamp: block.timestamp,
            notes: "Receipt confirmed by distributor"
        }));

        emit ReceiptConfirmed(serial, msg.sender, Stage.AT_DISTRIBUTOR);
    }

    /// @notice Distributor initiates transfer to dealer
    function transferToDealer(
        string memory serial,
        address dealerWallet
    ) external onlyRole(Role.DISTRIBUTOR) batteryExists(serial) {
        Battery storage b = batteries[serial];
        require(b.currentStage == Stage.AT_DISTRIBUTOR, "BatteryChain: invalid stage");
        require(b.currentCustodian == msg.sender, "BatteryChain: not current custodian");
        require(roles[dealerWallet] == Role.DEALER, "BatteryChain: target is not a dealer");

        b.currentStage = Stage.TRANSFERRED_TO_DEALER;
        b.currentCustodian = dealerWallet;

        batteryHistory[serial].push(TransferRecord({
            from: msg.sender,
            to: dealerWallet,
            stage: Stage.TRANSFERRED_TO_DEALER,
            timestamp: block.timestamp,
            notes: "Transferred to dealer"
        }));

        emit TransferInitiated(serial, msg.sender, dealerWallet, Stage.TRANSFERRED_TO_DEALER);
    }

    // ─────────────────────────────────────────────────────────────
    //  Dealer Functions
    // ─────────────────────────────────────────────────────────────

    /// @notice Dealer confirms receipt from distributor
    function confirmDealerReceipt(string memory serial)
        external
        onlyRole(Role.DEALER)
        batteryExists(serial)
    {
        Battery storage b = batteries[serial];
        require(b.currentStage == Stage.TRANSFERRED_TO_DEALER, "BatteryChain: not awaiting dealer receipt");
        require(b.currentCustodian == msg.sender, "BatteryChain: battery not assigned to you");

        b.currentStage = Stage.AT_DEALER;

        batteryHistory[serial].push(TransferRecord({
            from: b.currentCustodian,
            to: msg.sender,
            stage: Stage.AT_DEALER,
            timestamp: block.timestamp,
            notes: "Receipt confirmed by dealer"
        }));

        emit ReceiptConfirmed(serial, msg.sender, Stage.AT_DEALER);
    }

    /// @notice Record customer sale and activate warranty
    function recordCustomerSale(
        string memory serial,
        string memory customerName,
        uint256 saleDate
    ) external onlyRole(Role.DEALER) batteryExists(serial) {
        Battery storage b = batteries[serial];
        require(b.currentStage == Stage.AT_DEALER, "BatteryChain: battery not at dealer");
        require(b.currentCustodian == msg.sender, "BatteryChain: not your battery");
        require(!b.warrantyActive, "BatteryChain: warranty already activated");

        uint256 warrantyExpiry = saleDate + (b.warrantyDays * 1 days);

        b.currentStage = Stage.SOLD;
        b.customerName = customerName;
        b.saleDate = saleDate;
        b.warrantyActive = true;
        b.warrantyExpiry = warrantyExpiry;

        batteryHistory[serial].push(TransferRecord({
            from: msg.sender,
            to: address(0),
            stage: Stage.SOLD,
            timestamp: block.timestamp,
            notes: string(abi.encodePacked("Sold to customer: ", customerName))
        }));

        emit CustomerSaleRecorded(serial, customerName, saleDate, msg.sender);
        emit WarrantyActivated(serial, warrantyExpiry);
    }

    // ─────────────────────────────────────────────────────────────
    //  Public Read Functions
    // ─────────────────────────────────────────────────────────────

    /// @notice Get full battery data
    function getBattery(string memory serial)
        external
        view
        returns (
            string memory serialNumber,
            string memory model,
            string memory manufacturerName,
            uint256 manufactureDate,
            uint256 warrantyDays,
            uint8 currentStage,
            address currentCustodian,
            bool warrantyActive,
            uint256 warrantyExpiry,
            string memory customerName,
            uint256 saleDate,
            bool exists
        )
    {
        Battery storage b = batteries[serial];
        return (
            b.serialNumber,
            b.model,
            b.manufacturerName,
            b.manufactureDate,
            b.warrantyDays,
            uint8(b.currentStage),
            b.currentCustodian,
            b.warrantyActive,
            b.warrantyExpiry,
            b.customerName,
            b.saleDate,
            b.exists
        );
    }

    /// @notice Get full transfer history for a battery
    function getBatteryHistory(string memory serial)
        external
        view
        returns (
            address[] memory froms,
            address[] memory tos,
            uint8[]   memory stages,
            uint256[] memory timestamps,
            string[]  memory notes
        )
    {
        TransferRecord[] storage history = batteryHistory[serial];
        uint256 len = history.length;

        froms      = new address[](len);
        tos        = new address[](len);
        stages     = new uint8[](len);
        timestamps = new uint256[](len);
        notes      = new string[](len);

        for (uint256 i = 0; i < len; i++) {
            froms[i]      = history[i].from;
            tos[i]        = history[i].to;
            stages[i]     = uint8(history[i].stage);
            timestamps[i] = history[i].timestamp;
            notes[i]      = history[i].notes;
        }
    }

    /// @notice Check warranty status
    function checkWarranty(string memory serial)
        external
        view
        returns (bool active, uint256 expiry)
    {
        Battery storage b = batteries[serial];
        if (!b.exists || !b.warrantyActive) return (false, 0);
        bool stillActive = block.timestamp <= b.warrantyExpiry;
        return (stillActive, b.warrantyExpiry);
    }

    /// @notice Get role of a wallet
    function getRole(address wallet) external view returns (uint8) {
        return uint8(roles[wallet]);
    }
}
