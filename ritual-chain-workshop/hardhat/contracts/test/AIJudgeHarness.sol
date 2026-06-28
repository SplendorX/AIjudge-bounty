// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {AIJudge} from "../AIJudge.sol";

contract AIJudgeHarness is AIJudge {
    function mockMarkJudged(uint256 bountyId) external {
        bounties[bountyId].judged = true;
    }
}
