// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

/// @title Plexus registry
/// @notice Keeps the SHA-256 fingerprint of files, with who registered them and when.
/// @dev Anyone can register, and several people can register the same fingerprint.
///      If only the first one counted, somebody watching the network could copy a
///      pending fingerprint and take its place. Records are kept oldest first.
contract PlexusRegistry {
    struct Record {
        bytes32 docHash;
        address issuer;
        uint48 time;
        uint48 blockNumber;
        string note;
    }

    /// @notice Longest public note, in bytes.
    uint256 public constant MAX_NOTE = 120;

    Record[] private records;
    mapping(bytes32 => uint256[]) private idsOf;
    mapping(bytes32 => mapping(address => bool)) public hasRegistered;

    event DocumentRegistered(bytes32 indexed docHash, address indexed issuer, uint256 indexed id, string note);

    error EmptyFingerprint();
    error AlreadyRegistered();
    error NoteTooLong();

    /// @param docHash SHA-256 of the file.
    /// @param note Optional. It is public and can never be removed.
    function register(bytes32 docHash, string calldata note) external returns (uint256 id) {
        if (docHash == bytes32(0)) revert EmptyFingerprint();
        if (bytes(note).length > MAX_NOTE) revert NoteTooLong();
        if (hasRegistered[docHash][msg.sender]) revert AlreadyRegistered();

        hasRegistered[docHash][msg.sender] = true;
        id = records.length;
        records.push(Record(docHash, msg.sender, uint48(block.timestamp), uint48(block.number), note));
        idsOf[docHash].push(id);
        emit DocumentRegistered(docHash, msg.sender, id, note);
    }

    function total() external view returns (uint256) {
        return records.length;
    }

    /// @notice How many people registered this fingerprint.
    function countOf(bytes32 docHash) external view returns (uint256) {
        return idsOf[docHash].length;
    }

    /// @notice Records of one fingerprint, oldest first. Empty if it was never registered.
    function recordsOf(bytes32 docHash, uint256 from, uint256 count) external view returns (Record[] memory page) {
        uint256[] storage ids = idsOf[docHash];
        page = new Record[](_size(ids.length, from, count));
        for (uint256 i = 0; i < page.length; i++) page[i] = records[ids[from + i]];
    }

    /// @notice All records, newest first.
    function latest(uint256 from, uint256 count) external view returns (Record[] memory page) {
        page = new Record[](_size(records.length, from, count));
        for (uint256 i = 0; i < page.length; i++) page[i] = records[records.length - 1 - from - i];
    }

    function _size(uint256 length, uint256 from, uint256 count) private pure returns (uint256) {
        if (from >= length) return 0;
        uint256 left = length - from;
        return count < left ? count : left;
    }
}
