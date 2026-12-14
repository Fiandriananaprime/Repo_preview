export type PreviewErrorInfo = {
  title: string;
  hint: string;
  details: string;
};

const RULES: { match: RegExp; title: string; hint: string }[] = [
  {
    match: /no such file or directory|project directory is unavailable/i,
    title: "Project folder is missing",
    hint: "The sandbox lost the repository folder. Start the preview again: the app clones the repository. If it fails again, delete the project and import it again.",
  },
  {
    match: /maximum execution timeout|extend timeout/i,
    title: "Sandbox time limit reached",
    hint: "The sandbox reached the maximum runtime of your Vercel plan. Stop the preview, wait a moment, then start it again.",
  },
  {
    match: /dependency installation failed/i,
    title: "Dependency installation failed",
    hint: "The install command did not finish. Open the Logs tab for the full output. A broken lockfile or a slow install can also cause this.",
  },
  {
    match: /did not become ready|did not become ready in time/i,
    title: "Server did not answer",
    hint: "The server did not answer on the expected port. Open the Logs tab: the start script may use another port or need an environment variable.",
  },
  {
    match: /no supported node\.js or python|entry point/i,
    title: "No start command found",
    hint: "The repository needs a dev, preview or start script in package.json. Static sites without a start script are not supported yet.",
  },
  {
    match: /exceeds the .*limit/i,
    title: "Repository too large",
    hint: "Remove large files from the repository, then import it again.",
  },
  {
    match: /could not clone|clone the private repository|clone this repository/i,
    title: "Clone failed",
    hint: "Check that the repository is public. For a private repository, reconnect the GitHub App and grant it access.",
  },
  {
    match: /request body is too large/i,
    title: "Request too large",
    hint: "Use a shorter repository URL and try again.",
  },
  {
    match: /too many/i,
    title: "Too many attempts",
    hint: "Wait one minute, then try again.",
  },
  {
    match: /authentication required/i,
    title: "Session expired",
    hint: "Reload the page, then sign in again.",
  },
];

export function explainPreviewError(message: string): PreviewErrorInfo {
  const details = (message || "Could not start the preview.").slice(0, 1_500);
  const rule = RULES.find((item) => item.match.test(details));
  return {
    title: rule?.title ?? "Preview failed to start",
    hint: rule?.hint ?? "Open the Logs tab for the full output, then try again.",
    details,
  };
}
