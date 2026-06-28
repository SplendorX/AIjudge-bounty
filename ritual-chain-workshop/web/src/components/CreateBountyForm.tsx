"use client";

import { useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { parseEther, parseEventLogs } from "viem";
import { contractAddress, isContractConfigured } from "@/config/contract";
import { ritualChain } from "@/config/wagmi";
import aiJudgeAbi from "@/abi/AIJudge";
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
} from "@/components/ui";

const explorerBase = ritualChain.blockExplorers?.default.url;

/** Default datetime-local value = now + 1 hour, in the input's expected format. */
function formatDateTimeLocal(date: Date): string {
  // Strip seconds/tz to YYYY-MM-DDTHH:mm in local time.
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function defaultSubmissionDeadline(): string {
  return formatDateTimeLocal(new Date(Date.now() + 60 * 60 * 1000));
}

function defaultRevealDeadline(): string {
  return formatDateTimeLocal(new Date(Date.now() + 2 * 60 * 60 * 1000));
}

export function CreateBountyForm({ onCreated }: { onCreated?: (bountyId: bigint) => void }) {
  const { isConnected } = useAccount();
  const [title, setTitle] = useState("");
  const [rubric, setRubric] = useState("");
  const initialDeadlines = useMemo(
    () => ({
      submissionDeadline: defaultSubmissionDeadline(),
      revealDeadline: defaultRevealDeadline(),
    }),
    [],
  );
  const [submissionDeadline, setSubmissionDeadline] = useState(
    initialDeadlines.submissionDeadline,
  );
  const [revealDeadline, setRevealDeadline] = useState(initialDeadlines.revealDeadline);
  const [reward, setReward] = useState("");
  const [createdId, setCreatedId] = useState<bigint | null>(null);

  // Once confirmed, pull the new bountyId out of the BountyCreated event log.
  const tx = useWriteTx((receipt) => {
    try {
      const logs = parseEventLogs({
        abi: aiJudgeAbi,
        eventName: "BountyCreated",
        logs: receipt.logs,
      });
      const id = logs[0]?.args?.bountyId;
      if (id !== undefined) {
        setCreatedId(id);
        onCreated?.(id);
      }
    } catch {
      /* couldn't decode — not fatal */
    }
  });

  // Pure, render-safe validation (no clock reads here — see handleSubmit).
  const validation = useMemo(() => {
    const rewardValue = reward.trim();
    if (!title.trim()) return "Title is required.";
    if (!rubric.trim()) return "Rubric is required.";
    if (!submissionDeadline) return "Pick a submission deadline.";
    if (!revealDeadline) return "Pick a reveal deadline.";
    const submissionTs = new Date(submissionDeadline).getTime();
    const revealTs = new Date(revealDeadline).getTime();
    if (!Number.isFinite(submissionTs)) return "Invalid submission deadline.";
    if (!Number.isFinite(revealTs)) return "Invalid reveal deadline.";
    if (revealTs <= submissionTs) return "Reveal deadline must be after submission deadline.";
    if (rewardValue === "") return "Reward is required.";
    try {
      if (parseEther(rewardValue) === 0n) return "Reward must be greater than zero.";
    } catch {
      return "Reward must be a valid number.";
    }
    return null;
  }, [title, rubric, submissionDeadline, revealDeadline, reward]);
  const hasTouched =
    title.trim() !== "" ||
    rubric.trim() !== "" ||
    reward.trim() !== "" ||
    submissionDeadline !== initialDeadlines.submissionDeadline ||
    revealDeadline !== initialDeadlines.revealDeadline;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (validation || !contractAddress) return;

    const submissionMs = new Date(submissionDeadline).getTime();
    const revealMs = new Date(revealDeadline).getTime();
    if (submissionMs <= Date.now()) {
      // Clock read belongs in the event handler, not render.
      window.alert("Submission deadline must be in the future.");
      return;
    }
    if (revealMs <= submissionMs) {
      window.alert("Reveal deadline must be after the submission deadline.");
      return;
    }

    const submissionDeadlineTs = BigInt(Math.floor(submissionMs / 1000));
    const revealDeadlineTs = BigInt(Math.floor(revealMs / 1000));
    const value = parseEther(reward.trim());
    setCreatedId(null);

    try {
      await tx.run({
        address: contractAddress,
        abi: aiJudgeAbi,
        functionName: "createBounty",
        args: [title.trim(), rubric.trim(), submissionDeadlineTs, revealDeadlineTs],
        value,
        chainId: ritualChain.id,
      });
    } catch {
      /* surfaced via tx.state */
    }
  }

  return (
    <Card>
      <CardHeader
        title="Create a bounty"
        subtitle="Fund a reward and define the commitment, reveal, and judging windows."
      />
      <CardBody>
        {!isContractConfigured && (
          <Notice tone="amber">
            Set <code className="font-mono">NEXT_PUBLIC_CONTRACT_ADDRESS</code> in your{" "}
            <code className="font-mono">.env.local</code> to enable transactions.
          </Notice>
        )}

        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <Field label="Title">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Best gas-optimization writeup"
              maxLength={200}
            />
          </Field>

          <Field
            label="Rubric"
            hint="How revealed submissions are scored. The AI judges only against this."
          >
            <Textarea
              value={rubric}
              onChange={(e) => setRubric(e.target.value)}
              rows={4}
              placeholder="Correctness 50%, clarity 30%, novelty 20%…"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Submission deadline">
              <Input
                type="datetime-local"
                value={submissionDeadline}
                onChange={(e) => setSubmissionDeadline(e.target.value)}
              />
            </Field>
            <Field label="Reveal deadline" hint="Reveals must happen after submissions close.">
              <Input
                type="datetime-local"
                value={revealDeadline}
                onChange={(e) => setRevealDeadline(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Reward (RITUAL)" hint="Locked in the contract on create.">
            <Input
              type="number"
              min="0"
              step="any"
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              placeholder="1.0"
            />
          </Field>

          {validation && hasTouched ? (
            <p className="text-xs text-amber-300">{validation}</p>
          ) : null}

          <Button
            type="submit"
            disabled={!isConnected || !isContractConfigured || !!validation || tx.isBusy}
            className="w-full"
          >
            {tx.isBusy ? "Creating…" : "Create bounty"}
          </Button>

          {!isConnected && (
            <p className="text-xs text-zinc-500">Connect your wallet to create a bounty.</p>
          )}

          <TxStatus state={tx.state} error={tx.error} hash={tx.hash} explorerBase={explorerBase} />

          {createdId !== null && (
            <Notice tone="green">
              Bounty created with id{" "}
              <span className="font-mono font-semibold">#{createdId.toString()}</span>. Loaded
              below.
            </Notice>
          )}
        </form>
      </CardBody>
    </Card>
  );
}
