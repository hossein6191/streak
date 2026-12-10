import Link from "next/link";

import { PageHead } from "@/components/board";

export default function NotFound() {
  return (
    <PageHead title="No such page" kicker="404">
      This square of the calendar is blank. <Link className="link" href="/streaks">Every streak</Link> lists them all.
    </PageHead>
  );
}
