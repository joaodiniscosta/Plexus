// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract PlexusRegistry {
    address public owner;

    struct DocumentRecord {
        uint256 timestamp;
        address issuer;
        string metadata; // Stores original filename or brief description
    }

    // Mapping from the document hash (bytes32) to its registry record
    mapping(bytes32 => DocumentRecord) private registry;

    event DocumentRegistered(bytes32 indexed docHash, address issuer, string metadata);

    // Modifier to restrict access to the contract owner
    modifier onlyOwner() {
        require(msg.sender == owner, "Caller is not the authorized owner");
        _;
    }

    // Constructor sets the deployer as the initial owner
    constructor() {
        owner = msg.sender;
    }

    // Registers a new document hash. Reverts if already registered or called by non-owner.
    function registerDocument(bytes32 docHash, string memory metadata) public onlyOwner {
        require(registry[docHash].timestamp == 0, "Document already registered");

        registry[docHash] = DocumentRecord({
            timestamp: block.timestamp,
            issuer: msg.sender,
            metadata: metadata
        });

        emit DocumentRegistered(docHash, msg.sender, metadata);
    }

    // Retrieves document audit data. Reverts if the document does not exist.
    function verifyDocument(bytes32 docHash) public view returns (uint256, address, string memory) {
        require(registry[docHash].timestamp != 0, "Document not found in registry");
        DocumentRecord memory doc = registry[docHash];
        return (doc.timestamp, doc.issuer, doc.metadata);
    }
}