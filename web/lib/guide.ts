// Every waiting moment on the site answers the same five questions: what is happening and who it waits for,
// how long, whether you must do anything now, whether you can leave, and where the money is. Pure.

import { gen, span } from "./format.ts";
import type { Day, Reading, Streak } from "./parse.ts";

export type Guide = { now: string; time: string; need: string; leave: string; money: string };
export type SendKind = "read" | "plain" | "wallet";

const LEAVE = "Yes. Everything is on chain: this streak's page shows it whenever you come back, from any device.";

export function sendingGuide(kind: SendKind, stake = "0"): Guide {
  if (kind === "wallet")
    return {
      now: "Your wallet is asking you to sign. Nothing has been sent yet.",
      time: "Until you answer the wallet.",
      need: "Yes: approve or reject it in the wallet. It shows the fee deposit too.",
      leave: "Not yet. Leaving now cancels nothing because nothing was sent.",
      money: "Still in your wallet.",
    };
  if (kind === "read")
    return {
      now: "Every validator fetches the page itself, keeps the text a visitor would read, and asks two questions twice each, in both orders: does it meet the goal, and is it real prose. Then they compare the two-letter answer exactly.",
      time: "Usually 1 to 3 minutes. On a busy network it can take up to 10.",
      need: "Nothing. Do not send it again: the progress shows below.",
      leave: "Yes. The reading lands on the streak's page whether or not this tab stays open.",
      money:
        BigInt(stake || "0") > 0n
          ? `The appeal stake of ${gen(stake)} leaves your credit only if the second reading is no better for you. The fee deposit, about 0.1 GEN, comes back except the part used.`
          : "A reading moves no money by itself: the day's stake stays held until the reading settles. The fee deposit comes back except the part used.",
    };
  return {
    now: "The validators are processing the transaction. No model runs.",
    time: "About 30 to 60 seconds.",
    need: "Nothing. Do not send it again.",
    leave: "Yes. The result is on chain whether or not this tab stays open.",
    money: "The fee deposit, about 0.1 GEN, comes back except the part used.",
  };
}

/** What today of a streak waits for, from the point of view of `me` (writer, cause or anyone). */
export function todayGuide(k: Streak, today: Day | null, current: Reading | null, now: number, me: string, demo = false): Guide {
  const role = me === k.writer ? "writer" : me === k.cause ? "cause" : "visitor";
  const stake = gen(k.stake);
  if (k.status === "done")
    return { now: `The streak is over: ${k.kept} day${k.kept === 1 ? "" : "s"} kept, ${k.missed} missed.`, time: "Done.", need: "Nothing.", leave: LEAVE, money: `Kept days went back to the writer's credit; missed days went to the cause's credit.` };
  if (k.today < 0 || !today)
    return {
      now: "Every day of the streak has ended. Days nobody kept are still waiting to be marked missed.",
      time: "Now: anyone may mark them, one transaction each.",
      need: role === "cause" ? "Mark each open day missed: its stake comes to your credit." : "Nothing you must do; anyone may mark them.",
      leave: LEAVE,
      money: `${gen(k.held)} is still held by the contract.`,
    };
  const left = span(today.endsAt - now);
  if (today.status === "open")
    return {
      now: `Day ${k.today + 1} of ${k.days} is open and waits for the writer's post.`,
      time: `The day ends in ${left}, by the chain's clock.`,
      need: role === "writer" ? `Yes: publish today's post under the prefix and name its address below. ${3 - today.tries} reading${3 - today.tries === 1 ? "" : "s"} left today.` : demo ? "Yes, to move it along: choose below what the demo writer hands in today. Or leave it, and the day ends as missed." : "Nothing; the writer acts.",
      leave: LEAVE,
      money: `Today's ${stake} is held. If no post is kept before the day ends, it goes to the cause.`,
    };
  if (today.status === "pending" && current) {
    const open = now < current.appealEnd;
    const side = current.outcome === "kept" ? "cause" : "writer";
    return {
      now: current.outcome === "kept" ? "The validators read today's post as meeting the goal. The cause may appeal once before it counts." : "The validators read today's post as not meeting the goal. The writer may appeal once, or settle it and post again today.",
      time: open ? `The appeal window closes in ${span(current.appealEnd - now)}.` : "The window has closed: anyone may settle it now.",
      need: role === side ? (open ? "Choose: appeal with a reason, or settle now and waive the appeal." : "Press settle.") : open ? "Nothing." : "Anyone may press settle.",
      leave: LEAVE,
      money: current.outcome === "kept" ? `Once settled, today's ${stake} goes back to the writer's credit.` : `Today's ${stake} stays held; the day stays open for another post.`,
    };
  }
  return {
    now: today.status === "kept" ? `Day ${k.today + 1} is kept.` : `Day ${k.today + 1} is ${today.status}.`,
    time: `The next day starts in ${left}.`,
    need: "Nothing today.",
    leave: LEAVE,
    money: today.status === "kept" ? `Today's ${stake} went back to the writer's credit.` : `${gen(k.held)} is still held for the days ahead.`,
  };
}

export function demoGuide(): Guide {
  return {
    now: "The demo writer is opening a 3-day streak with you as its cause: every day it fails to keep goes to your credit.",
    time: "About a minute.",
    need: "Nothing. Keep this tab open, or come back: the streak shows under Mine.",
    leave: "Yes. The streak is on chain either way.",
    money: "None of yours. The demo writer stakes 0.05 GEN a day from its own credit.",
  };
}
