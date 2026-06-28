# Ritual Chain Workshop

This repo implements the Ritual AI Bounty Judge homework with the required
commit-reveal track and a scaffold for the advanced Ritual-native private
bundle flow.

## What it builds

- A Hardhat contract, `AIJudge`, that supports:
  - bounty creation with a reward, submission deadline, and reveal deadline
  - commitment submission with `bytes32` hashes
  - answer reveal with `answer + salt`
  - batch judging of only revealed submissions through Ritual's LLM precompile
  - owner finalization of exactly one winner
- A Next.js frontend that lets a user:
  - create a bounty
  - submit a commitment during the submission window
  - reveal the answer later with the same salt
  - batch judge the revealed answers
  - finalize the winner after the AI review
- A private-bundle helper and review parser that can surface the advanced
  Ritual-native `revealedAnswersRef` + `revealedAnswersHash` metadata.

## Lifecycle

1. The bounty owner creates a bounty with a reward, submission deadline, and
   reveal deadline.
2. Participants submit only a commitment hash during the submission phase.
3. The answer stays hidden until the reveal phase.
4. During the reveal phase, the participant reveals the answer and salt.
5. The contract verifies the reveal against the original commitment.
6. After the reveal deadline, the owner calls `judgeAll()` and Ritual AI ranks
   the revealed answers together.
7. The owner chooses a winner index and `finalizeWinner()` pays the reward.

## Architecture note

- Commit-reveal keeps answers hidden while submissions are open, but revealed
  answers become public on-chain before judging.
- A Ritual-native encrypted-submission design keeps plaintext answers hidden
  off-chain or inside a TEE until the judging step completes, then publishes a
  hash or reference to the revealed bundle.
- The advanced path is documented in
  [docs/advanced-ritual-native.md](docs/advanced-ritual-native.md) and the app
  can display the private bundle metadata if a Ritual-native run produces it.

## Layout

- `/hardhat` - Solidity contract, deployment module, and tests
- `/web` - Next.js frontend for creating, submitting, judging, and finalizing
