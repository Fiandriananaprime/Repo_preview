import type { Metadata } from "next";
import { Bullets, LegalShell, Section, contactEmail } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Delete your data",
  description:
    "How to delete your Repo Preview account and the data we receive from Facebook Login or Google Sign-In, and how to check a deletion request.",
  alternates: { canonical: "/data-deletion" },
};

export default async function DataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const confirmation = typeof code === "string" && /^[A-Z0-9]{6,20}$/.test(code) ? code : null;

  return (
    <LegalShell
      title="Delete your data"
      intro="You can delete your Repo Preview account and all the data linked to it at any time. This page explains the steps and how to follow a deletion request."
    >
      {confirmation && (
        <Section title="Your request">
          <p className="rounded-xl border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] px-4 py-3 text-[12.5px] text-[#72f5d1]">
            Confirmation code: <span className="font-mono">{confirmation}</span>. Your Facebook data has been deleted, or
            nothing was stored for that account.
          </p>
        </Section>
      )}

      <Section title="1. Delete your account from the app">
        <Bullets
          items={[
            "Sign in, open your dashboard, and delete your projects one by one. Each sandbox is destroyed with its project.",
            "Then send an email from your account address, with the subject “Delete my account”.",
          ]}
        />
      </Section>

      <Section title="2. Remove Repo Preview from Facebook or Google">
        <p>
          On Facebook: Settings & Privacy → Settings → Apps and Websites → select Repo Preview → Remove. Facebook then calls
          our deletion callback and we delete the account linked to your Facebook ID.
        </p>
        <p>
          On Google: myaccount.google.com → Security → Third-party apps with account access → Repo Preview → Remove access.
          Then send us an email so that we delete the account.
        </p>
      </Section>

      <Section title="3. What we delete">
        <Bullets
          items={[
            "Your account record: email address, name, profile picture link, and the Facebook or Google identifier.",
            "Your projects, their sandbox sessions and their preview links.",
            "Your sign-in sessions.",
          ]}
        />
      </Section>

      <Section title="4. What we keep">
        <p>
          Only what the law requires, such as security logs kept for a short period. We keep no marketing data and no
          advertising profile.
        </p>
      </Section>

      <Section title="5. How to check a request">
        <p>
          Every deletion gives a confirmation code and a status page. After a deletion callback from Facebook, we return a
          link to this page with your code. Keep that code: it proves the request was received. A deletion is completed
          within 30 days.
        </p>
      </Section>

      <Section title="6. Ask a question">
        <p>
          Write to{" "}
          <a className="text-[#72f5d1] hover:text-[#9af9df]" href={`mailto:${contactEmail}?subject=Data%20deletion%20request`}>
            {contactEmail}
          </a>{" "}
          and we answer within 7 days.
        </p>
      </Section>
    </LegalShell>
  );
}
