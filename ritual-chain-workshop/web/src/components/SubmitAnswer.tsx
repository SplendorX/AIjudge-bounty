"use client";

import { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import aiJudgeAbi from "@/abi/AIJudge";
import { contractAddress } from "@/config/contract";
import { ritualChain } from "@/config/wagmi";
import { buildCommitment, generateSalt, loadCommitRevealDraft, saveCommitRevealDraft } from "@/lib/commitReveal";
import { canCommit, canReveal, getBountyStatus, type Bounty } from "@/lib/bounty";
import { shortenHex } from "@/lib/format";
import { useNow } from "@/hooks/useNow";
import { useWriteTx } from "@/hooks/useWriteTx";
import {
  Card,
  CardHeader,
  CardBody,
  Field,
  Input,
  Textarea,
  Button,
  TxStatus,
  Notice,
  Badge,
} from "@/components/ui";

const explorerBase = ritualChain.blockExplorers?.default.url;
const SALT_PATTERN = /^0x[0-9a-fA-F]{64}$/;

export function SubmitAnswer({
  bountyId,
  bounty,
  onSubmitted,
}: {
  bountyId: bigint;
  bounty: Bounty;
  onSubmitted: () => void;
}) {
  const { address, isConnected } = useAccount();
  const now = useNow();
  const phase = getBountyStatus(bounty, now / 1000);

  const [answer, setAnswer] = useState("");
  const [salt, setSalt] = useState<`0x${string}`>("0x" as `0x${string}`);
  const [saltError, setSaltError] = useState<string | null>(null);

  const tx = useWriteTx(() => {
    onSubmitted();
  });

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      if (!address) {
        setAnswer("");
        setSalt("0x" as `0x${string}`);
        setSaltError(null);
        return;
      }

      const stored = loadCommitRevealDraft(bountyId, address);
      if (stored) {
        setAnswer(stored.answer);
        setSalt(stored.salt);
        setSaltError(null);
        return;
      }

      try {
        setSalt(generateSalt());
        setSaltError(null);
      } catch {
        setSalt("0x" as `0x${string}`);
        setSaltError("Could not generate a secure salt in this browser.");
      }
      setAnswer("");
    });

    return () => {
      cancelled = true;
    };
  }, [address, bountyId]);

  const trimmedAnswer = answer.trim();
  const commitment = useMemo(() => {
    if (!address || !trimmedAnswer || !SALT_PATTERN.test(salt)) return null;
    return buildCommitment({
      answer: trimmedAnswer,
      salt,
      submitter: address,
      bountyId,
    });
  }, [address, bountyId, salt, trimmedAnswer]);

  const isSubmissionOpen = canCommit(bounty, now / 1000);
  const isRevealOpen = canReveal(bounty, now / 1000);

  if (!isSubmissionOpen && !isRevealOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!address || !commitment || !SALT_PATTERN.test(salt) || !trimmedAnswer || !contractAddress) {
      return;
    }

    saveCommitRevealDraft(bountyId, address, {
      answer: trimmedAnswer,
      salt,
    });

    try {
      if (phase === "submission") {
        await tx.run({
          address: contractAddress,
          abi: aiJudgeAbi,
          functionName: "submitCommitment",
          args: [bountyId, commitment],
          chainId: ritualChain.id,
        });
      } else if (phase === "reveal") {
        await tx.run({
          address: contractAddress,
          abi: aiJudgeAbi,
          functionName: "revealAnswer",
          args: [bountyId, trimmedAnswer, salt],
          chainId: ritualChain.id,
        });
      }
    } catch {
      /* surfaced via tx.state */
    }
  }

  const title =
    phase === "submission" ? "Submit a commitment" : "Reveal your answer";
  const subtitle =
    phase === "submission"
      ? "Commit now. The answer stays hidden until the reveal window opens."
      : "Reveal with the same answer and salt you committed earlier.";

  return (
    <Card>
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={<Badge tone={phase === "submission" ? "green" : "amber"}>{phase}</Badge>}
      />
      <CardBody>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Answer">
            <Textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={5}
              placeholder="Write the answer you want to commit to…"
            />
          </Field>

          <Field
            label="Salt"
            hint="Keep this secret until reveal time. The commitment includes your wallet and bounty id."
          >
            <Input
              value={salt}
              onChange={(e) => setSalt(e.target.value as `0x${string}`)}
              placeholder="0x..."
            />
          </Field>

          <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-400">
            Commitment preview:{" "}
            <span className="font-mono text-zinc-200">
              {commitment ? shortenHex(commitment) : "enter an answer and valid salt"}
            </span>
          </div>

          {saltError && <Notice tone="amber">{saltError}</Notice>}

          {!isConnected && (
            <p className="text-xs text-zinc-500">Connect your wallet to participate.</p>
          )}

          {phase === "submission" ? (
            <Notice tone="zinc">
              Submissions are hashed on-chain now and revealed only in the reveal window.
            </Notice>
          ) : (
            <Notice tone="zinc">
              Reveals are valid only after submission closes and before the reveal deadline.
            </Notice>
          )}

          <Button
            type="submit"
            disabled={
              !isConnected || !contractAddress || !trimmedAnswer || !SALT_PATTERN.test(salt) || tx.isBusy
            }
            className="w-full"
          >
            {tx.isBusy
              ? phase === "submission"
                ? "Submitting commitment…"
                : "Revealing answer…"
              : phase === "submission"
                ? "Submit commitment"
                : "Reveal answer"}
          </Button>

          <TxStatus
            state={tx.state}
            error={tx.error}
            hash={tx.hash}
            explorerBase={explorerBase}
          />
        </form>
      </CardBody>
    </Card>
  );
}
