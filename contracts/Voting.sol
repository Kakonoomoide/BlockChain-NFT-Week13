// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// E-voting sederhana: admin mendaftarkan pemilih, membuka dan menutup voting.
/// Setiap pemilih terdaftar hanya boleh memilih satu kali.
contract Voting {
    enum Status { Setup, Open, Closed }

    string public title;
    address public admin;
    Status public status;

    string[] private candidates;
    uint256[] private tally;

    mapping(address => bool) public isRegistered;
    mapping(address => bool) public hasVoted;
    uint256 public registeredCount;
    uint256 public votedCount;

    event VoterRegistered(address indexed voter);
    event VotingStarted();
    event VotingEnded();
    event Voted(address indexed voter);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Hanya admin");
        _;
    }

    constructor(string memory _title, string[] memory _candidates) {
        require(bytes(_title).length > 0, "Judul wajib diisi");
        require(_candidates.length >= 2 && _candidates.length <= 10, "Kandidat 2-10");
        for (uint256 i = 0; i < _candidates.length; i++) {
            require(bytes(_candidates[i]).length > 0, "Nama kandidat kosong");
        }
        title = _title;
        candidates = _candidates;
        tally = new uint256[](_candidates.length);
        admin = msg.sender;
    }

    // ===== Admin =====
    function registerVoters(address[] calldata voters) external onlyAdmin {
        require(status != Status.Closed, "Voting sudah ditutup");
        for (uint256 i = 0; i < voters.length; i++) {
            address v = voters[i];
            require(v != address(0), "Alamat tidak valid");
            if (!isRegistered[v]) {
                isRegistered[v] = true;
                registeredCount++;
                emit VoterRegistered(v);
            }
        }
    }

    function start() external onlyAdmin {
        require(status == Status.Setup, "Voting sudah dimulai");
        require(registeredCount > 0, "Belum ada pemilih terdaftar");
        status = Status.Open;
        emit VotingStarted();
    }

    function end() external onlyAdmin {
        require(status == Status.Open, "Voting tidak sedang dibuka");
        status = Status.Closed;
        emit VotingEnded();
    }

    // ===== Pemilih =====
    function vote(uint256 candidateId) external {
        require(status == Status.Open, "Voting tidak sedang dibuka");
        require(isRegistered[msg.sender], "Anda belum terdaftar sebagai pemilih");
        require(!hasVoted[msg.sender], "Anda sudah memilih");
        require(candidateId < candidates.length, "Kandidat tidak ada");
        hasVoted[msg.sender] = true;
        tally[candidateId]++;
        votedCount++;
        emit Voted(msg.sender);
    }

    // ===== Baca =====
    function getResults() external view returns (string[] memory names, uint256[] memory counts) {
        return (candidates, tally);
    }
}
