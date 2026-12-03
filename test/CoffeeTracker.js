const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

// Step type ids (contracts/StepTypes.sol).
const Step = { Harvest: 1, Drying: 2, Roasting: 5, Certification: 8, OwnershipTransfer: 100, Split: 101, SplitFrom: 102 };
const { hexlify, toUtf8Bytes, solidityPacked } = ethers;
const raw = (text) => hexlify(toUtf8Bytes(text));

describe("CoffeeRegistry + CoffeeBatch", function () {
  async function deployFixture() {
    const [farmer, processor, roaster, buyer, stranger] = await ethers.getSigners();
    const registry = await (await ethers.getContractFactory("CoffeeRegistry")).deploy();
    await registry.createBatch(10, raw("harvest"));
    const batch = await ethers.getContractAt("CoffeeBatch", await registry.batchAt(0));
    return { registry, batch, farmer, processor, roaster, buyer, stranger };
  }

  const historyTypes = async (batch) => (await batch.getSteps()).map((s) => s.step.stepType);

  describe("creation", function () {
    it("creates independent batches, indexed by owner", async function () {
      const { registry, batch, farmer, processor } = await loadFixture(deployFixture);
      await expect(registry.connect(processor).createBatch(2, "0x"))
        .to.emit(registry, "BatchCreated").withArgs(1, anyValue, processor.address);

      const second = await registry.batchAt(1);
      expect(await registry.batchCount()).to.equal(2);
      expect(await registry.getBatches(0, 10)).to.deep.equal([batch.target, second]);
      expect(await registry.getBatches(5, 10)).to.deep.equal([]);
      expect(await registry.getBatchesByOwner(farmer.address)).to.deep.equal([batch.target]);
      expect(await registry.getBatchesByOwner(processor.address)).to.deep.equal([second]);
      expect(await registry.isBatch(second)).to.equal(true);
    });

    it("stores the harvest data as the first step", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      expect(await batch.producer()).to.equal(farmer.address);
      expect(await batch.owner()).to.equal(farmer.address);
      expect(await batch.parent()).to.equal(ethers.ZeroAddress);
      expect(await batch.sacks()).to.equal(10);

      const [first] = await batch.getSteps();
      expect(first.step.stepType).to.equal(Step.Harvest);
      expect(first.step.actor).to.equal(farmer.address);
      expect(first.step.data).to.equal(raw("harvest"));
      expect(first.approvedBy).to.equal(farmer.address);
    });

    it("rejects batches with zero sacks", async function () {
      const { registry, batch } = await loadFixture(deployFixture);
      await expect(registry.createBatch(0, "0x")).to.be.revertedWithCustomError(batch, "InvalidSacks").withArgs(0);
    });

    it("cannot be initialized again, and the implementation cannot be initialized", async function () {
      const { registry, batch, stranger } = await loadFixture(deployFixture);
      const args = [0, stranger.address, stranger.address, 1, ethers.ZeroAddress, 1, "0x"];
      await expect(batch.initialize(...args)).to.be.revertedWithCustomError(batch, "InvalidInitialization");
      const implementation = await ethers.getContractAt("CoffeeBatch", await registry.batchImplementation());
      await expect(implementation.initialize(...args)).to.be.revertedWithCustomError(batch, "InvalidInitialization");
    });

    it("only accepts calls from its own batches", async function () {
      const { registry, stranger } = await loadFixture(deployFixture);
      await expect(registry.onBatchOwnershipTransferred(stranger.address, stranger.address))
        .to.be.revertedWithCustomError(registry, "NotABatch");
      await expect(registry.createSplitBatch(stranger.address, stranger.address, 1))
        .to.be.revertedWithCustomError(registry, "NotABatch");
    });
  });

  describe("steps", function () {
    it("accepts user step types 1..8 only", async function () {
      const { batch } = await loadFixture(deployFixture);
      for (const type of [0, 9, Step.OwnershipTransfer, Step.Split, Step.SplitFrom]) {
        await expect(batch.submitStep(type, "0x")).to.be.revertedWithCustomError(batch, "InvalidStepType").withArgs(type);
      }
      await batch.submitStep(Step.Certification, "0x");
      expect(await historyTypes(batch)).to.deep.equal([Step.Harvest, Step.Certification]);
    });

    it("lets the owner record steps at once, in any order", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      await expect(batch.submitStep(Step.Roasting, raw("dark")))
        .to.emit(batch, "StepRecorded").withArgs(Step.Roasting, farmer.address, farmer.address, raw("dark"));
      await batch.submitStep(Step.Drying, "0x");
      expect(await historyTypes(batch)).to.deep.equal([Step.Harvest, Step.Roasting, Step.Drying]);
      expect(await batch.pendingCount()).to.equal(0);
    });

    it("stores data byte for byte", async function () {
      const { batch, processor } = await loadFixture(deployFixture);
      const binary = "0x00ff0102deadbeef" + "ab".repeat(100);
      await expect(batch.connect(processor).submitStep(Step.Drying, binary))
        .to.emit(batch, "StepProposed").withArgs(1, processor.address, Step.Drying, binary);
      expect((await batch.getPendingStep(1)).data).to.equal(binary);
      await batch.confirmStep(1);
      expect((await batch.getSteps())[1].step.data).to.equal(binary);
    });
  });

  describe("proposals", function () {
    it("keeps a proposal pending until the owner confirms it", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Step.Drying, raw("sun"));
      expect(await batch.stepCount()).to.equal(1);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([1]);

      await expect(batch.confirmStep(1)).to.emit(batch, "StepConfirmed").withArgs(1, farmer.address);
      const [, step] = await batch.getSteps();
      expect(step.step.actor).to.equal(processor.address);
      expect(step.approvedBy).to.equal(farmer.address);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([]);
      await expect(batch.getPendingStep(1)).to.be.revertedWithCustomError(batch, "PendingStepNotFound");
    });

    it("only lets the owner confirm or reject, and the proposer cancel", async function () {
      const { batch, farmer, processor, stranger } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Step.Drying, raw("a"));
      await batch.connect(processor).submitStep(Step.Drying, raw("b"));

      await expect(batch.connect(processor).confirmStep(1)).to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.connect(stranger).rejectStep(1, "0x")).to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.connect(stranger).cancelStep(2)).to.be.revertedWithCustomError(batch, "NotProposer");

      await expect(batch.rejectStep(1, raw("wrong")))
        .to.emit(batch, "StepRejected").withArgs(1, farmer.address, raw("wrong"));
      await expect(batch.connect(processor).cancelStep(2))
        .to.emit(batch, "StepCancelled").withArgs(2, processor.address);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([]);
      expect(await batch.stepCount()).to.equal(1);
    });
  });

  describe("ownership", function () {
    it("records the transfer in the history and updates the registry", async function () {
      const { registry, batch, farmer, processor, buyer } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Step.Drying, "0x");

      await expect(batch.connect(buyer).transferOwnership(buyer.address)).to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.transferOwnership(ethers.ZeroAddress)).to.be.revertedWithCustomError(batch, "InvalidOwner");

      const tx = batch.transferOwnership(buyer.address);
      await expect(tx).to.emit(batch, "OwnershipTransferred").withArgs(farmer.address, buyer.address);
      await expect(tx).to.emit(registry, "BatchOwnershipTransferred").withArgs(batch.target, farmer.address, buyer.address);

      const transfer = (await batch.getSteps())[1];
      expect(transfer.step.stepType).to.equal(Step.OwnershipTransfer);
      expect(transfer.step.data).to.equal(solidityPacked(["address", "address"], [farmer.address, buyer.address]).toLowerCase());
      expect(transfer.approvedBy).to.equal(farmer.address);

      await expect(batch.confirmStep(1)).to.be.revertedWithCustomError(batch, "NotOwner");
      await batch.connect(buyer).confirmStep(1);
      expect((await batch.getSteps())[2].approvedBy).to.equal(buyer.address);
      expect(await batch.producer()).to.equal(farmer.address);
      expect(await registry.getBatchesByOwner(farmer.address)).to.deep.equal([]);
      expect(await registry.getBatchesByOwner(buyer.address)).to.deep.equal([batch.target]);
    });
  });

  describe("split", function () {
    it("moves sacks into a new independent batch and records it on both sides", async function () {
      const { registry, batch, farmer, processor } = await loadFixture(deployFixture);
      await expect(batch.split(4)).to.emit(registry, "BatchCreated").withArgs(1, anyValue, farmer.address);
      const child = await ethers.getContractAt("CoffeeBatch", await registry.batchAt(1));

      expect(await batch.sacks()).to.equal(6);
      expect(await child.sacks()).to.equal(4);
      expect(await child.parent()).to.equal(batch.target);
      expect(await child.owner()).to.equal(farmer.address);
      expect(await child.producer()).to.equal(farmer.address);
      expect(await registry.getBatchesByOwner(farmer.address)).to.deep.equal([batch.target, child.target]);

      const packed = (address) => solidityPacked(["address", "uint32"], [address, 4]).toLowerCase();
      const parentStep = (await batch.getSteps())[1];
      expect(parentStep.step.stepType).to.equal(Step.Split);
      expect(parentStep.step.data).to.equal(packed(child.target));
      const [childStep] = await child.getSteps();
      expect(childStep.step.stepType).to.equal(Step.SplitFrom);
      expect(childStep.step.data).to.equal(packed(batch.target));

      // The new batch has its own history and proposals.
      await child.connect(processor).submitStep(Step.Roasting, "0x");
      await child.confirmStep(1);
      expect(await child.stepCount()).to.equal(2);
      expect(await batch.stepCount()).to.equal(2);
    });

    it("must leave sacks on both batches and is owner only", async function () {
      const { batch, processor } = await loadFixture(deployFixture);
      await expect(batch.split(0)).to.be.revertedWithCustomError(batch, "InvalidSacks").withArgs(0);
      await expect(batch.split(10)).to.be.revertedWithCustomError(batch, "InvalidSacks").withArgs(10);
      await expect(batch.connect(processor).split(1)).to.be.revertedWithCustomError(batch, "NotOwner");
    });
  });
});
