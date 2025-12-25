import { expect } from "chai";
import { ethers } from "hardhat";
import { time, loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { Election, VoterRegistry, ZKVerifier, ElectionFactory } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("VoteSecure Contracts", function () {
  // Fixtures for consistent test state
  async function deployContractsFixture() {
    const [owner, admin, voter1, voter2, voter3] = await ethers.getSigners();

    // Deploy ZKVerifier
    const ZKVerifier = await ethers.getContractFactory("ZKVerifier");
    const zkVerifier = await ZKVerifier.deploy();

    // Deploy VoterRegistry
    const VoterRegistry = await ethers.getContractFactory("VoterRegistry");
    const voterRegistry = await VoterRegistry.deploy();

    // Deploy ElectionFactory
    const ElectionFactory = await ethers.getContractFactory("ElectionFactory");
    const electionFactory = await ElectionFactory.deploy(
      await zkVerifier.getAddress(),
      await voterRegistry.getAddress()
    );

    // Add factory as registrar
    await voterRegistry.addRegistrar(await electionFactory.getAddress());

    return { zkVerifier, voterRegistry, electionFactory, owner, admin, voter1, voter2, voter3 };
  }

  async function deployElectionFixture() {
    const base = await deployContractsFixture();

    const currentTime = await time.latest();
    const registrationDeadline = currentTime + 3600; // 1 hour from now
    const startTime = currentTime + 7200; // 2 hours from now
    const endTime = currentTime + 86400; // 24 hours from now

    // Create an election
    const tx = await base.electionFactory.createElection(
      "Test Election 2024",
      startTime,
      endTime,
      registrationDeadline
    );

    const receipt = await tx.wait();
    const event = receipt?.logs.find(
      (log) => log.fragment?.name === "ElectionCreated"
    );
    const electionAddress = event?.args?.[1];

    const election = await ethers.getContractAt("Election", electionAddress);

    return { ...base, election, startTime, endTime, registrationDeadline };
  }

  describe("ZKVerifier", function () {
    it("Should deploy and not be initialized", async function () {
      const { zkVerifier } = await loadFixture(deployContractsFixture);
      expect(await zkVerifier.isInitialized()).to.be.false;
    });

    it("Should fail verification when not initialized", async function () {
      const { zkVerifier } = await loadFixture(deployContractsFixture);
      const proof: [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint] = [0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n];
      const signals: [bigint, bigint, bigint, bigint] = [0n, 0n, 0n, 0n];

      await expect(
        zkVerifier.verifyProof(proof, signals)
      ).to.be.revertedWithCustomError(zkVerifier, "NotInitialized");
    });
  });

  describe("VoterRegistry", function () {
    it("Should deploy with owner as authorized registrar", async function () {
      const { voterRegistry, owner } = await loadFixture(deployContractsFixture);
      expect(await voterRegistry.authorizedRegistrars(owner.address)).to.be.true;
    });

    it("Should register a voter commitment", async function () {
      const { voterRegistry } = await loadFixture(deployContractsFixture);
      const commitment = ethers.keccak256(ethers.toUtf8Bytes("voter1"));
      const electionId = 1n;

      await voterRegistry.registerVoter(commitment, electionId);

      const storedCommitment = await voterRegistry.getCommitment(commitment);
      expect(storedCommitment.commitment).to.equal(commitment);
      expect(storedCommitment.isRevoked).to.be.false;
    });

    it("Should not allow duplicate registration", async function () {
      const { voterRegistry } = await loadFixture(deployContractsFixture);
      const commitment = ethers.keccak256(ethers.toUtf8Bytes("voter1"));
      const electionId = 1n;

      await voterRegistry.registerVoter(commitment, electionId);

      await expect(
        voterRegistry.registerVoter(commitment, electionId)
      ).to.be.revertedWithCustomError(voterRegistry, "AlreadyRegistered");
    });

    it("Should batch register voters", async function () {
      const { voterRegistry } = await loadFixture(deployContractsFixture);
      const commitments = [
        ethers.keccak256(ethers.toUtf8Bytes("voter1")),
        ethers.keccak256(ethers.toUtf8Bytes("voter2")),
        ethers.keccak256(ethers.toUtf8Bytes("voter3")),
      ];
      const electionId = 1n;

      await voterRegistry.batchRegisterVoters(commitments, electionId);

      expect(await voterRegistry.getCommitmentCount(electionId)).to.equal(3n);
    });

    it("Should update merkle root", async function () {
      const { voterRegistry } = await loadFixture(deployContractsFixture);
      const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("merkle-root"));
      const electionId = 1n;

      await voterRegistry.updateMerkleRoot(electionId, merkleRoot);

      expect(await voterRegistry.electionMerkleRoots(electionId)).to.equal(merkleRoot);
    });
  });

  describe("ElectionFactory", function () {
    it("Should deploy with correct references", async function () {
      const { electionFactory, zkVerifier, voterRegistry } = await loadFixture(
        deployContractsFixture
      );
      expect(await electionFactory.zkVerifier()).to.equal(
        await zkVerifier.getAddress()
      );
      expect(await electionFactory.voterRegistry()).to.equal(
        await voterRegistry.getAddress()
      );
    });

    it("Should create a new election", async function () {
      const { electionFactory } = await loadFixture(deployContractsFixture);
      const currentTime = await time.latest();

      const tx = await electionFactory.createElection(
        "Test Election",
        currentTime + 7200,
        currentTime + 86400,
        currentTime + 3600
      );

      await expect(tx).to.emit(electionFactory, "ElectionCreated");
      expect(await electionFactory.getElectionCount()).to.equal(1n);
    });

    it("Should reject invalid time configuration", async function () {
      const { electionFactory } = await loadFixture(deployContractsFixture);
      const currentTime = await time.latest();

      // Start time in the past
      await expect(
        electionFactory.createElection(
          "Test Election",
          currentTime - 100,
          currentTime + 86400,
          currentTime - 200
        )
      ).to.be.revertedWithCustomError(electionFactory, "InvalidTimeConfiguration");

      // End time before start time
      await expect(
        electionFactory.createElection(
          "Test Election",
          currentTime + 7200,
          currentTime + 3600,
          currentTime + 1800
        )
      ).to.be.revertedWithCustomError(electionFactory, "InvalidTimeConfiguration");
    });

    it("Should track deployed elections", async function () {
      const { electionFactory } = await loadFixture(deployContractsFixture);
      const currentTime = await time.latest();

      await electionFactory.createElection(
        "Election 1",
        currentTime + 7200,
        currentTime + 86400,
        currentTime + 3600
      );

      await electionFactory.createElection(
        "Election 2",
        currentTime + 7200,
        currentTime + 86400,
        currentTime + 3600
      );

      const elections = await electionFactory.getDeployedElections();
      expect(elections.length).to.equal(2);
    });
  });

  describe("Election", function () {
    it("Should be created with correct configuration", async function () {
      const { election, startTime, endTime } = await loadFixture(deployElectionFixture);

      const config = await election.config();
      expect(config.title).to.equal("Test Election 2024");
      expect(config.startTime).to.equal(startTime);
      expect(config.endTime).to.equal(endTime);
      expect(config.resultsRevealed).to.be.false;
    });

    it("Should allow admin to add candidates", async function () {
      const { election, owner } = await loadFixture(deployElectionFixture);

      await election.addCandidate("Candidate 1", "First candidate");
      await election.addCandidate("Candidate 2", "Second candidate");

      expect(await election.candidateCount()).to.equal(2n);

      const candidate1 = await election.candidates(1n);
      expect(candidate1.name).to.equal("Candidate 1");
      expect(candidate1.isActive).to.be.true;
    });

    it("Should not allow adding candidates after start", async function () {
      const { election, startTime } = await loadFixture(deployElectionFixture);

      await election.addCandidate("Candidate 1", "Description");

      // Move time past start
      await time.increaseTo(startTime + 1);

      await expect(
        election.addCandidate("Candidate 2", "Description")
      ).to.be.revertedWithCustomError(election, "CannotModifyAfterStart");
    });

    it("Should update merkle root before start", async function () {
      const { election } = await loadFixture(deployElectionFixture);
      const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("root"));

      await election.updateMerkleRoot(merkleRoot);

      const config = await election.config();
      expect(config.merkleRoot).to.equal(merkleRoot);
    });

    it("Should report correct voting status", async function () {
      const { election, startTime, endTime, registrationDeadline } =
        await loadFixture(deployElectionFixture);

      // Before registration deadline
      expect(await election.getStatus()).to.equal("REGISTRATION_OPEN");

      // After registration deadline but before start
      await time.increaseTo(registrationDeadline + 1);
      expect(await election.getStatus()).to.equal("REGISTRATION_CLOSED");

      // During voting
      await time.increaseTo(startTime + 1);
      expect(await election.getStatus()).to.equal("VOTING_ACTIVE");
      expect(await election.isVotingOpen()).to.be.true;

      // After voting ends
      await time.increaseTo(endTime + 1);
      expect(await election.getStatus()).to.equal("VOTING_ENDED");
      expect(await election.isVotingOpen()).to.be.false;
    });

    it("Should reveal results after election ends", async function () {
      const { election, endTime } = await loadFixture(deployElectionFixture);

      // Add candidates
      await election.addCandidate("Candidate 1", "Description");
      await election.addCandidate("Candidate 2", "Description");

      // Cannot reveal before end
      await expect(election.revealResults()).to.be.revertedWithCustomError(
        election,
        "ElectionNotEnded"
      );

      // Move past end time
      await time.increaseTo(endTime + 1);

      await expect(election.revealResults()).to.emit(election, "ResultsRevealed");

      const config = await election.config();
      expect(config.resultsRevealed).to.be.true;
    });

    it("Should get results after reveal", async function () {
      const { election, endTime } = await loadFixture(deployElectionFixture);

      await election.addCandidate("Candidate 1", "Description");
      await election.addCandidate("Candidate 2", "Description");

      // Cannot get results before reveal
      await expect(election.getResults()).to.be.revertedWithCustomError(
        election,
        "ResultsNotRevealed"
      );

      await time.increaseTo(endTime + 1);
      await election.revealResults();

      const results = await election.getResults();
      expect(results.length).to.equal(2);
    });

    it("Should pause and unpause", async function () {
      const { election } = await loadFixture(deployElectionFixture);

      await election.pause();
      expect(await election.paused()).to.be.true;

      await election.unpause();
      expect(await election.paused()).to.be.false;
    });
  });
});
