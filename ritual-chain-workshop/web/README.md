# AI Bounty Judge

A workshop frontend for the Ritual Chain `AIJudge` contract.

> Submit a commitment during the submission window, reveal the answer later,
> and let Ritual AI rank the revealed submissions. The bounty owner finalizes
> the winner.

Built with **Next.js (App Router) · TypeScript · Tailwind CSS · wagmi · viem**.

---

## Product flow

1. A bounty owner creates a bounty with a title, rubric, reward, submission
   deadline, and reveal deadline.
2. Participants submit only a commitment hash before the submission deadline.
3. The answer stays hidden until the reveal window opens.
4. During the reveal window, the participant reveals the answer and salt.
5. After the reveal deadline, the owner clicks **Judge Revealed Submissions**.
6. The frontend gathers only the revealed submissions, builds one Ritual LLM
   request, encodes it as `llmInput`, and calls `judgeAll(bountyId, llmInput)`.
7. The contract stores/emits the AI review.
8. The owner reads the AI review and clicks **Finalize Winner** with the chosen
   `winnerIndex`.
9. The contract pays the winner.

> AI review is advisory. The owner finalizes the winner. Only revealed
> submissions are judged together after the reveal deadline.

### Advanced Ritual-native path

The homework also asks for a private submission design where the plaintext
answers stay hidden inside a TEE-backed workflow until judging finishes. This
repo now includes a scaffold for that path:

- `src/lib/privateBundle.ts` hashes a canonical revealed-answers bundle.
- `src/lib/aiReview.ts` parses optional `revealedAnswersRef` and
  `revealedAnswersHash` fields.
- `src/components/AIReviewDisplay.tsx` shows the private bundle metadata when
  the Ritual-native flow returns it.

The full explanation and flow diagram live in
[../docs/advanced-ritual-native.md](../docs/advanced-ritual-native.md).

---

## Configure

Copy the example env file and fill in your deployment:

```bash
cp .env.example .env.local
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | Deployed `AIJudge` address. The UI shows a banner until this is set. |
| `NEXT_PUBLIC_RITUAL_RPC_URL` | Ritual Chain JSON-RPC endpoint. |
| `NEXT_PUBLIC_RITUAL_CHAIN_ID` | Numeric chain id (default `1979`). |
| `NEXT_PUBLIC_RITUAL_EXECUTOR_ADDRESS` | LLM executor / precompile-callback address used when encoding `judgeAll` input. Defaults to the LLM precompile `0x...0802`. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Optional. Enables the WalletConnect connector. Injected/MetaMask work without it. |

All values are read in `src/config/contract.ts` and `src/config/wagmi.ts`.

---

## Run

```bash
pnpm install
pnpm dev
```

Build / start:

```bash
pnpm build
pnpm start
```

---

## Key pieces

- `src/components/SubmitAnswer.tsx` - commit and reveal flow for participants
- `src/components/JudgeAll.tsx` - batch judges only the revealed submissions
- `src/components/SubmissionsList.tsx` - shows commitments immediately and plaintext only after reveal
- `src/lib/commitReveal.ts` - commitment hashing and local draft storage
- `src/lib/privateBundle.ts` - canonical bundle hashing for the advanced Ritual-native flow
- `src/lib/ritualLlm.ts` - batch judge prompt encoder

---

## Architecture note

- Commit-reveal keeps answers hidden during submission, but plaintext appears
  once a participant reveals on-chain.
- A Ritual-native encrypted-submissions design would keep plaintext off-chain
  or inside a TEE until judging is complete, then publish a hash or reference
  to the revealed bundle.
- This frontend targets the required commit-reveal track. The advanced privacy
  track can be implemented later without changing the basic bounty lifecycle.
