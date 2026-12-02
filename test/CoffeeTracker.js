const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

const Stage = {
  Cereja: 0,
  Tratado: 1,
  Seco: 2,
  SecoTratado: 3,
  Torrado: 4,
  EmPo: 5,
  Empacotado: 6,
  Avaliado: 7,
  Transport: 8,
};
const raw = (text) => ethers.utils.toUtf8Bytes(text);
const hex = (text) => ethers.utils.hexlify(raw(text));

describe("CoffeeRegistry + CoffeeBatch", function () {
  async function deployFixture() {
    const [farmer, processor, roaster, buyer, stranger] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CoffeeRegistry");
    const registry = await Registry.deploy();
    await registry.deployed();

    await registry.connect(farmer).createBatch(1, "Origin A", "Storage A", raw("Lot A"));
    const batch = await ethers.getContractAt("CoffeeBatch", await registry.batchAt(0));

    return { registry, batch, farmer, processor, roaster, buyer, stranger };
  }

  async function proposeAndConfirm(batch, owner, performer, stage, details = "0x") {
    await batch.connect(performer).submitStep(stage, details);
    return batch.connect(owner).confirmStep(await batch.pendingCount());
  }

  describe("registry", function () {
    it("creates independent batches and indexes them by owner", async function () {
      const { registry, batch, farmer, processor } = await loadFixture(deployFixture);
      const tx = registry.connect(processor).createBatch(2, "Origin B", "Storage B", raw("Lot B"));
      await expect(tx).to.emit(registry, "BatchCreated").withArgs(1, anyValue, processor.address);

      const second = await ethers.getContractAt("CoffeeBatch", await registry.batchAt(1));
      const { events } = await (await tx).wait();
      expect(events.find((event) => event.event === "BatchCreated").args.batch).to.equal(second.address);
      expect(second.address).to.not.equal(batch.address);
      expect(await registry.batchCount()).to.equal(2);
      expect(await registry.getBatches(0, 10)).to.deep.equal([batch.address, second.address]);
      expect(await registry.getBatches(5, 10)).to.deep.equal([]);
      expect(await registry.getBatchesByOwner(farmer.address)).to.deep.equal([batch.address]);
      expect(await registry.getBatchesByOwner(processor.address)).to.deep.equal([second.address]);
      expect(await registry.isBatch(second.address)).to.equal(true);
      expect(await second.currentStage()).to.equal(Stage.Cereja);
      expect(await second.currentLocation()).to.equal("Storage B");
    });

    it("only accepts ownership notifications from its batches", async function () {
      const { registry, stranger } = await loadFixture(deployFixture);
      await expect(registry.connect(stranger).onBatchOwnershipTransferred(stranger.address, stranger.address))
        .to.be.revertedWithCustomError(registry, "NotABatch")
        .withArgs(stranger.address);
    });
  });

  describe("batch setup", function () {
    it("starts at Cereja and records the initial location and details", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      expect(await batch.producer()).to.equal(farmer.address);
      expect(await batch.owner()).to.equal(farmer.address);
      expect(await batch.currentStage()).to.equal(Stage.Cereja);
      expect(await batch.sacks()).to.equal(1);
      expect(await batch.origin()).to.equal("Origin A");
      expect(await batch.storageLocation()).to.equal("Storage A");
      expect(await batch.currentLocation()).to.equal("Storage A");

      const [first] = await batch.getSteps();
      expect(first.step.stepTypeId).to.equal(Stage.Cereja);
      expect(first.step.actor).to.equal(farmer.address);
      expect(first.step.details).to.equal(hex("Lot A"));
      expect(first.approvedBy).to.equal(farmer.address);
    });

    it("cannot be initialized again, and the implementation cannot be initialized", async function () {
      const { registry, batch, stranger } = await loadFixture(deployFixture);
      await expect(batch.connect(stranger).initialize(0, stranger.address, [1, "Origin", "Storage"], "0x"))
        .to.be.revertedWith(/already initialized/);

      const implementation = await ethers.getContractAt("CoffeeBatch", await registry.batchImplementation());
      await expect(
        implementation.initialize(0, stranger.address, [1, "Origin", "Storage"], "0x")
      ).to.be.revertedWith(/already initialized/);
    });
  });

  describe("stage progression", function () {
    it("requires exactly the next stage and changes state only when applied", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      await expect(batch.connect(processor).submitStep(Stage.Seco, "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidStageTransition")
        .withArgs(Stage.Cereja, Stage.Seco);
      await expect(batch.connect(processor).submitStep(Stage.Cereja, "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidStageTransition")
        .withArgs(Stage.Cereja, Stage.Cereja);
      await expect(batch.connect(processor).submitStep(Stage.Transport, "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidStage")
        .withArgs(Stage.Transport);

      await batch.connect(processor).submitStep(Stage.Tratado, raw("treated"));
      expect(await batch.currentStage()).to.equal(Stage.Cereja);
      await batch.connect(farmer).confirmStep(1);
      expect(await batch.currentStage()).to.equal(Stage.Tratado);

      await batch.connect(farmer).submitStep(Stage.Seco, "0x");
      expect(await batch.currentStage()).to.equal(Stage.Seco);
    });

    it("allows the full CoffeeStage sequence and stops at Avaliado", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      for (const stage of [
        Stage.Tratado,
        Stage.Seco,
        Stage.SecoTratado,
        Stage.Torrado,
        Stage.EmPo,
        Stage.Empacotado,
        Stage.Avaliado,
      ]) {
        await batch.connect(farmer).submitStep(stage, "0x");
        expect(await batch.currentStage()).to.equal(stage);
      }

      await expect(batch.connect(farmer).submitStep(Stage.Avaliado, "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidStageTransition")
        .withArgs(Stage.Avaliado, Stage.Avaliado);
    });

    it("revalidates pending stage proposals when the owner confirms them", async function () {
      const { batch, farmer, processor, roaster } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Stage.Tratado, "0x");
      await batch.connect(roaster).submitStep(Stage.Tratado, "0x");
      await batch.connect(farmer).confirmStep(1);

      await expect(batch.connect(farmer).confirmStep(2))
        .to.be.revertedWithCustomError(batch, "InvalidStageTransition")
        .withArgs(Stage.Tratado, Stage.Tratado);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([2]);
      await batch.connect(farmer).rejectStep(2, "0x");
    });

    it("records the stage and performer for each confirmed proposal", async function () {
      const { batch, farmer, processor, roaster } = await loadFixture(deployFixture);
      await proposeAndConfirm(batch, farmer, processor, Stage.Tratado);
      await proposeAndConfirm(batch, farmer, processor, Stage.Seco);
      await proposeAndConfirm(batch, farmer, roaster, Stage.SecoTratado);

      const steps = await batch.getSteps();
      expect(await batch.stepCount()).to.equal(4);
      expect(steps.map((step) => step.step.stepTypeId)).to.deep.equal([
        Stage.Cereja,
        Stage.Tratado,
        Stage.Seco,
        Stage.SecoTratado,
      ]);
      expect(steps.map((step) => step.step.actor)).to.deep.equal([
        farmer.address,
        processor.address,
        processor.address,
        roaster.address,
      ]);
      expect(steps.every((step) => step.approvedBy === farmer.address)).to.equal(true);
    });
  });

  describe("generic details and proposals", function () {
    it("stores arbitrary details byte for byte", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      const binary = "0x00ff0102deadbeef" + "ab".repeat(100);

      await expect(batch.connect(processor).submitStep(Stage.Tratado, binary))
        .to.emit(batch, "StepProposed")
        .withArgs(1, processor.address, Stage.Tratado, "", "", binary);
      expect((await batch.getPendingStep(1)).details).to.equal(binary);

      await expect(batch.connect(farmer).confirmStep(1))
        .to.emit(batch, "StepRecorded")
        .withArgs(Stage.Tratado, processor.address, farmer.address, "", "", binary);
      expect((await batch.getSteps())[1].step.details).to.equal(binary);
    });

    it("accepts empty details", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      await batch.connect(farmer).submitStep(Stage.Tratado, "0x");
      expect((await batch.getSteps())[1].step.details).to.equal("0x");
    });

    it("keeps a proposal pending until the owner confirms it", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Stage.Tratado, raw("sun"));

      expect(await batch.stepCount()).to.equal(1);
      expect((await batch.getPendingStep(1)).actor).to.equal(processor.address);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([1]);

      await expect(batch.connect(farmer).confirmStep(1))
        .to.emit(batch, "StepConfirmed")
        .withArgs(1, farmer.address);
      expect(await batch.stepCount()).to.equal(2);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([]);
      await expect(batch.getPendingStep(1)).to.be.revertedWithCustomError(batch, "PendingStepNotFound");
    });

    it("lets owners record stages directly", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      await expect(batch.connect(farmer).submitStep(Stage.Tratado, "0x"))
        .to.emit(batch, "StepRecorded")
        .withArgs(Stage.Tratado, farmer.address, farmer.address, "", "", "0x");
      expect(await batch.currentStage()).to.equal(Stage.Tratado);
      expect(await batch.pendingCount()).to.equal(0);
    });

    it("only lets the owner confirm or reject, and the proposer cancel", async function () {
      const { batch, farmer, processor, stranger } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Stage.Tratado, raw("a"));
      await batch.connect(processor).submitStep(Stage.Tratado, raw("b"));

      await expect(batch.connect(processor).confirmStep(1))
        .to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.connect(stranger).rejectStep(1, "0x"))
        .to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.connect(stranger).cancelStep(2))
        .to.be.revertedWithCustomError(batch, "NotProposer");

      await expect(batch.connect(farmer).rejectStep(1, raw("wrong stage")))
        .to.emit(batch, "StepRejected")
        .withArgs(1, farmer.address, hex("wrong stage"));
      await expect(batch.connect(processor).cancelStep(2))
        .to.emit(batch, "StepCancelled")
        .withArgs(2, processor.address);
      expect((await batch.getPendingSteps()).ids).to.deep.equal([]);
    });
  });

  describe("transport", function () {
    it("changes location without changing the coffee stage", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      await batch.connect(processor).submitTransport("Warehouse B", raw("truck"));

      expect(await batch.currentStage()).to.equal(Stage.Cereja);
      expect(await batch.currentLocation()).to.equal("Storage A");
      const proposal = await batch.getPendingStep(1);
      expect(proposal.stepTypeId).to.equal(Stage.Transport);
      expect(proposal.sourceLocation).to.equal("Storage A");
      expect(proposal.destination).to.equal("Warehouse B");
      expect(proposal.details).to.equal(hex("truck"));

      await expect(batch.connect(farmer).confirmStep(1))
        .to.emit(batch, "StepRecorded")
        .withArgs(Stage.Transport, processor.address, farmer.address, "Storage A", "Warehouse B", hex("truck"));
      expect(await batch.currentStage()).to.equal(Stage.Cereja);
      expect(await batch.currentLocation()).to.equal("Warehouse B");
    });

    it("lets the owner record transport directly", async function () {
      const { batch, farmer } = await loadFixture(deployFixture);
      await batch.connect(farmer).submitTransport("Warehouse B", "0x");
      expect(await batch.currentLocation()).to.equal("Warehouse B");
      expect(await batch.currentStage()).to.equal(Stage.Cereja);
      expect(await batch.pendingCount()).to.equal(0);
    });

    it("rejects empty or unchanged destinations", async function () {
      const { batch, processor } = await loadFixture(deployFixture);
      await expect(batch.connect(processor).submitTransport("", "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidTransportDestination");
      await expect(batch.connect(processor).submitTransport("Storage A", "0x"))
        .to.be.revertedWithCustomError(batch, "InvalidTransportDestination");
    });

    it("revalidates the source location before confirming a transport", async function () {
      const { batch, farmer, processor } = await loadFixture(deployFixture);
      await batch.connect(processor).submitTransport("Warehouse B", "0x");
      await batch.connect(farmer).submitTransport("Warehouse C", "0x");

      await expect(batch.connect(farmer).confirmStep(1))
        .to.be.revertedWithCustomError(batch, "StaleTransport")
        .withArgs("Storage A", "Warehouse C");
      expect((await batch.getPendingSteps()).ids).to.deep.equal([1]);
    });
  });

  describe("ownership", function () {
    it("updates registry indexes and lets the new owner confirm proposals", async function () {
      const { registry, batch, farmer, processor, buyer } = await loadFixture(deployFixture);
      await batch.connect(processor).submitStep(Stage.Tratado, "0x");

      await expect(batch.connect(buyer).transferOwnership(buyer.address))
        .to.be.revertedWithCustomError(batch, "NotOwner");
      await expect(batch.connect(farmer).transferOwnership(ethers.constants.AddressZero))
        .to.be.revertedWithCustomError(batch, "InvalidOwner");

      const tx = batch.connect(farmer).transferOwnership(buyer.address);
      await expect(tx).to.emit(batch, "OwnershipTransferred").withArgs(farmer.address, buyer.address);
      await expect(tx).to.emit(registry, "BatchOwnershipTransferred")
        .withArgs(batch.address, farmer.address, buyer.address);

      await expect(batch.connect(farmer).confirmStep(1))
        .to.be.revertedWithCustomError(batch, "NotOwner");
      await batch.connect(buyer).confirmStep(1);

      expect(await batch.owner()).to.equal(buyer.address);
      expect(await batch.producer()).to.equal(farmer.address);
      expect(await registry.getBatchesByOwner(farmer.address)).to.deep.equal([]);
      expect(await registry.getBatchesByOwner(buyer.address)).to.deep.equal([batch.address]);
      expect((await batch.getSteps())[1].approvedBy).to.equal(buyer.address);
    });
  });
});
