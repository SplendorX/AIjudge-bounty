// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AIJudgeHarness} from "./test/AIJudgeHarness.sol";

contract AIJudgeTest is Test {
    AIJudgeHarness private judge;
    address private owner;
    address private alice;
    address private bob;

    function setUp() public {
        judge = new AIJudgeHarness();
        owner = makeAddr("owner");
        alice = makeAddr("alice");
        bob = makeAddr("bob");
        vm.deal(owner, 10 ether);
    }

    function _createBounty()
        internal
        returns (uint256 bountyId, uint256 submissionDeadline, uint256 revealDeadline)
    {
        submissionDeadline = block.timestamp + 1 days;
        revealDeadline = block.timestamp + 2 days;

        vm.prank(owner);
        bountyId = judge.createBounty{value: 1 ether}(
            "Commit-reveal bounty",
            "Reward the clearest answer.",
            submissionDeadline,
            revealDeadline
        );
    }

    function _commit(
        address participant,
        uint256 bountyId,
        string memory answer,
        bytes32 salt
    ) internal returns (bytes32 commitment) {
        commitment = keccak256(
            abi.encodePacked(answer, salt, participant, bountyId)
        );

        vm.prank(participant);
        judge.submitCommitment(bountyId, commitment);
    }

    function testRevealAcceptsMatchingCommitment() public {
        (uint256 bountyId, uint256 submissionDeadline, ) = _createBounty();
        string memory answer = "Keep the answer hidden until reveal.";
        bytes32 salt = keccak256("salt-1");
        bytes32 commitment = _commit(alice, bountyId, answer, salt);

        vm.warp(submissionDeadline + 1);

        vm.prank(alice);
        judge.revealAnswer(bountyId, answer, salt);

        (address submitter, bytes32 storedCommitment, bool revealed, string memory storedAnswer) = judge.getSubmission(
            bountyId,
            0
        );

        assertEq(submitter, alice);
        assertEq(storedCommitment, commitment);
        assertTrue(revealed);
        assertEq(storedAnswer, answer);
    }

    function testRevealRejectsWrongSalt() public {
        (uint256 bountyId, uint256 submissionDeadline, ) = _createBounty();
        string memory answer = "The right answer.";
        bytes32 salt = keccak256("salt-2");
        _commit(alice, bountyId, answer, salt);

        vm.warp(submissionDeadline + 1);

        vm.prank(alice);
        vm.expectRevert(bytes("invalid reveal"));
        judge.revealAnswer(bountyId, answer, keccak256("wrong-salt"));
    }

    function testCommitmentRejectedAfterSubmissionDeadline() public {
        (uint256 bountyId, uint256 submissionDeadline, ) = _createBounty();
        vm.warp(submissionDeadline + 1);

        vm.prank(alice);
        vm.expectRevert(bytes("submissions closed"));
        judge.submitCommitment(bountyId, bytes32(uint256(1)));
    }

    function testRevealRejectedAfterRevealDeadline() public {
        (uint256 bountyId, , uint256 revealDeadline) = _createBounty();
        string memory answer = "Late answers are not allowed.";
        bytes32 salt = keccak256("salt-3");
        _commit(alice, bountyId, answer, salt);

        vm.warp(revealDeadline + 1);

        vm.prank(alice);
        vm.expectRevert(bytes("reveal window closed"));
        judge.revealAnswer(bountyId, answer, salt);
    }

    function testJudgeAllRequiresRevealedSubmission() public {
        (uint256 bountyId, , uint256 revealDeadline) = _createBounty();
        string memory answer = "Hidden answer.";
        bytes32 salt = keccak256("salt-4");
        _commit(alice, bountyId, answer, salt);

        vm.warp(revealDeadline + 1);

        vm.prank(owner);
        vm.expectRevert(bytes("no revealed submissions"));
        judge.judgeAll(bountyId, hex"1234");
    }

    function testFinalizeWinnerPaysRevealedSubmission() public {
        (uint256 bountyId, uint256 submissionDeadline, uint256 revealDeadline) = _createBounty();
        string memory answer = "The payout goes to this answer.";
        bytes32 salt = keccak256("salt-5");
        _commit(alice, bountyId, answer, salt);

        vm.warp(submissionDeadline + 1);

        vm.prank(alice);
        judge.revealAnswer(bountyId, answer, salt);

        vm.warp(revealDeadline + 1);
        judge.mockMarkJudged(bountyId);

        assertEq(alice.balance, 0);

        vm.prank(owner);
        judge.finalizeWinner(bountyId, 0);

        assertEq(alice.balance, 1 ether);
    }
}
