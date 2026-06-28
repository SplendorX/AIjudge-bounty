# Ritual-Native Private Submission Flow

This note describes the advanced homework track from the PDF: keep answers
hidden until AI judging is complete, then publish a committed bundle of the
revealed answers.

## Core Idea

The required commit-reveal flow is good for fairness, but it still exposes the
plaintext answer once a participant reveals on-chain. The Ritual-native version
pushes that plaintext into a private execution path:

1. The participant prepares the answer locally.
2. The answer is encrypted for the Ritual TEE executor or private-input flow.
3. The chain stores only an encrypted reference or ciphertext hash.
4. The TEE decrypts the submissions privately when `judgeAll()` runs.
5. The TEE sends one batch prompt to the Ritual LLM.
6. After judging, the private bundle is published off-chain and committed on
   chain with `revealedAnswersRef` and `revealedAnswersHash`.
7. The bounty owner still chooses whether to finalize the payout.

## What Is Public And What Stays Hidden

- Public:
  - bounty title, rubric, deadlines, reward
  - encrypted submission references or hashes
  - the AI review result
  - the final winner index chosen by the owner
- Hidden until the private judging step:
  - plaintext submissions
  - the exact reveal bundle before it is committed
- Hidden forever unless the owner or TEE publishes it:
  - raw encryption material and any private transport credentials

## Data Placement

- On-chain:
  - bounty metadata
  - submission references or hashes
  - the AI review bytes
  - the final bundle commitment hash
- Off-chain:
  - encrypted submission payloads
  - the revealed answers bundle
  - any storage reference such as IPFS, Arweave, or signed object storage URLs

## Flow Diagram

```mermaid
flowchart LR
  A[Participant writes answer locally] --> B[Encrypt for Ritual TEE executor]
  B --> C[Store encrypted ref or hash on chain]
  C --> D[Owner triggers judgeAll after deadlines]
  D --> E[TEE decrypts submissions privately]
  E --> F[One batch Ritual LLM request]
  F --> G[AI review bytes stored on chain]
  E --> H[Publish revealedAnswersRef + revealedAnswersHash]
  H --> I[Owner finalizes winner]
```

## Bundle Commitment

The suggested commit for the final reveal bundle is:

```text
revealedAnswersHash = keccak256(canonical bundle JSON)
revealedAnswersRef  = storage-ref://... or ipfs://...
```

The helper in `web/src/lib/privateBundle.ts` canonicalizes the bundle and
produces the hash. The AI review parser in `web/src/lib/aiReview.ts` and the UI
panel in `web/src/components/AIReviewDisplay.tsx` understand the optional
`revealedAnswersRef` and `revealedAnswersHash` fields.

## Why This Matters

- Participants cannot copy answers from the public chain during submission.
- The AI still judges the whole set together, not one submission at a time.
- The owner keeps human control over the final payout.
- The advanced path uses Ritual for more than just calling an LLM because the
  private execution step can see data that never becomes public until the end.

## Scope Note

This repository keeps the required commit-reveal track as the default working
implementation. The advanced Ritual-native path is scaffolded with the private
bundle helper, parser support, and documentation so it can be connected to a
real TEE/private-input pipeline later.
