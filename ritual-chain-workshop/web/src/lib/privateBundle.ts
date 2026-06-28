import { keccak256, stringToBytes, type Address } from "viem";

/**
 * Optional advanced-track metadata for an encrypted submission stored outside
 * the public chain until the TEE-based judging step completes.
 */
export type PrivateSubmission = {
  submitter: Address;
  encryptedRef: string;
  encryptedHash: `0x${string}`;
};

/**
 * Canonical bundle of revealed answers. The advanced Ritual flow can hash this
 * bundle, publish the ref + hash, and keep the plaintext off-chain until the
 * judge result is ready.
 */
export type RevealedAnswersBundle = {
  bountyId: bigint;
  title: string;
  rubric: string;
  submissions: Array<{
    index: number;
    submitter: Address;
    answer: string;
  }>;
};

function canonicalizeBundle(bundle: RevealedAnswersBundle): string {
  const payload = {
    bountyId: bundle.bountyId.toString(),
    title: bundle.title,
    rubric: bundle.rubric,
    submissions: [...bundle.submissions]
      .sort((a, b) => a.index - b.index)
      .map((submission) => ({
        index: submission.index,
        submitter: submission.submitter,
        answer: submission.answer,
      })),
  };

  return JSON.stringify(payload);
}

/**
 * Hash the revealed answers bundle deterministically so the final on-chain
 * record can commit to the exact off-chain artifact that the TEE produced.
 */
export function hashRevealedAnswersBundle(bundle: RevealedAnswersBundle): `0x${string}` {
  return keccak256(stringToBytes(canonicalizeBundle(bundle)));
}

/**
 * Build a storage-style reference that can point to the revealed bundle in
 * IPFS, Arweave, S3, or any other off-chain data store.
 */
export function buildRevealedAnswersRef(hash: `0x${string}`): string {
  return `storage-ref://${hash.slice(2)}`;
}
