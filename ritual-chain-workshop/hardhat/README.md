# Hardhat Contract Workspace

This package contains the `AIJudge` Solidity contract, the Ignition deployment
module, and the commit-reveal test suite.

## Contract flow

1. Create a bounty with a reward, submission deadline, and reveal deadline.
2. Submit a `bytes32` commitment during the submission window.
3. Reveal the answer and salt during the reveal window.
4. Call `judgeAll()` after the reveal deadline so Ritual can batch-judge the
   revealed submissions.
5. Call `finalizeWinner()` to pay exactly one winner.

## Tests

Run the contract suite with:

```bash
npx hardhat test
```

The Solidity tests cover:

- a valid reveal path
- invalid salt and deadline reverts
- `judgeAll()` rejecting when nothing has been revealed
- winner payout after a mocked judge step

The payout test uses a tiny harness contract that marks a bounty as judged so
the local test chain does not need to execute Ritual's LLM precompile.
