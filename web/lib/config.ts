// Site settings: the Streak contract the site reads, the name it introduces itself with, and the repository.
// NEXT_PUBLIC_CONTRACT overrides CONTRACT for a deploy that points at another one.

export const CONTRACT = "0x5D85984aB7AD88F85C388Ff89659ef3EF7A1B696";

export const SITE_NAME = "Streak";
export const SITE_TAGLINE = "Write every day, or your stake goes to a cause.";
export const SITE_LINE =
  "A writer stakes GEN on a daily writing goal and publishes each day's post on a public page. GenLayer's validators fetch the page themselves and judge whether it meets the goal. A kept day's stake comes back; a missed day's goes to the cause the writer chose.";

const builtFrom =
  process.env.NEXT_PUBLIC_VERCEL_GIT_PROVIDER === "github" && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG
    ? `https://github.com/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER}/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG}`
    : "";
export const REPO_URL: string = process.env.NEXT_PUBLIC_REPO_URL || builtFrom || "https://github.com/hossein6191/streak";

export const contractAddress = (): string => (process.env.NEXT_PUBLIC_CONTRACT || CONTRACT).trim();
