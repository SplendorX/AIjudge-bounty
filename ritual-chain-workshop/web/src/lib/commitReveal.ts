import { bytesToHex, encodePacked, keccak256, type Address } from "viem";

export type CommitRevealDraft = {
  answer: string;
  salt: `0x${string}`;
};

export function buildCommitment({
  answer,
  salt,
  submitter,
  bountyId,
}: {
  answer: string;
  salt: `0x${string}`;
  submitter: Address;
  bountyId: bigint;
}): `0x${string}` {
  return keccak256(
    encodePacked(
      ["string", "bytes32", "address", "uint256"],
      [answer, salt, submitter, bountyId],
    ),
  );
}

export function generateSalt(): `0x${string}` {
  const bytes = new Uint8Array(32);
  if (typeof globalThis.crypto?.getRandomValues !== "function") {
    throw new Error("Secure random generation is unavailable.");
  }
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes) as `0x${string}`;
}

export function commitRevealDraftKey(bountyId: bigint, submitter: Address): string {
  return `ritual-bounty-draft:${bountyId.toString()}:${submitter.toLowerCase()}`;
}

export function loadCommitRevealDraft(
  bountyId: bigint,
  submitter: Address,
): CommitRevealDraft | null {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(commitRevealDraftKey(bountyId, submitter));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<CommitRevealDraft>;
    if (typeof parsed.answer !== "string" || typeof parsed.salt !== "string") return null;
    if (!/^0x[0-9a-fA-F]{64}$/.test(parsed.salt)) return null;
    return { answer: parsed.answer, salt: parsed.salt as `0x${string}` };
  } catch {
    return null;
  }
}

export function saveCommitRevealDraft(
  bountyId: bigint,
  submitter: Address,
  draft: CommitRevealDraft,
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    commitRevealDraftKey(bountyId, submitter),
    JSON.stringify(draft),
  );
}

export function clearCommitRevealDraft(bountyId: bigint, submitter: Address): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(commitRevealDraftKey(bountyId, submitter));
}
