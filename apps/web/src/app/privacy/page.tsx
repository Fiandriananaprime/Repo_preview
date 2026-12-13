import type { Metadata } from "next";
import { Bullets, LegalShell, Section, contactEmail } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Repo Preview collects, uses and deletes your data, including data from Facebook Login and Google Sign-In.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy policy"
      intro="Repo Preview runs public GitHub repositories in isolated cloud sandboxes. This page explains what data we collect, why, and how to delete it. It also covers the data we receive when you sign in with Facebook or Google."
    >
      <Section title="1. Data we collect">
        <Bullets
          items={[
            "Account data: email address, display name, and a hashed password if you use email.",
            "Social sign-in data: with Facebook or Google, your name, email address, profile picture and a provider account identifier.",
            "Project data: the GitHub repository URL, the branch, the preview status and the preview link.",
            "Technical data: server logs such as IP address, browser type and errors, used for security and stability.",
          ]}
        />
      </Section>

      <Section title="2. What we never collect">
        <Bullets
          items={[
            "Your Facebook or Google password.",
            "Your birthday, your friend list, your private messages or your timeline.",
            "Payment data: the beta service is free and has no checkout.",
          ]}
        />
        <p>We do not sell your data and we do not use it for advertising.</p>
      </Section>

      <Section title="3. Why we use it">
        <Bullets
          items={[
            "To create and protect your account and keep you signed in.",
            "To run your repositories and show their preview links.",
            "To answer support requests and to stop abuse.",
          ]}
        />
      </Section>

      <Section title="4. Who can see it">
        <p>
          Your name and picture are visible to other signed-in users. Your email address is never shown to them. We share
          data only with the providers that run the product: Supabase (accounts and database), Vercel (hosting), Vercel
          Sandbox (previews), and Facebook or Google when you choose to sign in with them.
        </p>
      </Section>

      <Section title="5. Cookies">
        <p>
          We use only the cookies needed to keep your session active. We use no advertising cookies and no third-party
          trackers.
        </p>
      </Section>

      <Section title="6. How long we keep it">
        <p>
          We keep account data while your account exists. Security logs are kept for a short period. Preview sandboxes are
          temporary and are destroyed when you stop or delete a project.
        </p>
      </Section>

      <Section id="data-deletion" title="7. Delete your data">
        <p>
          Send an email to{" "}
          <a className="text-[#72f5d1] hover:text-[#9af9df]" href={`mailto:${contactEmail}?subject=Data%20deletion%20request`}>
            {contactEmail}
          </a>{" "}
          with the subject “Data deletion request”, from the address linked to your account. Full steps are on the{" "}
          <a className="text-[#72f5d1] hover:text-[#9af9df]" href="/data-deletion">
            data deletion page
          </a>
          .
        </p>
        <p>
          We confirm within 7 days and complete the deletion within 30 days. We delete your account, your projects, their
          sandboxes and the Facebook or Google identifier linked to your account. You can also remove Repo Preview from
          Facebook under Settings → Apps and Websites, which calls our deletion callback.
        </p>
      </Section>

      <Section title="8. Your rights">
        <p>
          You can ask for a copy of your data, ask us to correct it, or ask us to delete it. Write to{" "}
          <a className="text-[#72f5d1] hover:text-[#9af9df]" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
          . In the European Union, you can also contact your local data protection authority.
        </p>
      </Section>

      <Section title="9. Children and changes">
        <p>
          The service is not intended for people under 13 years old, or under the minimum age in their country. We may update
          this policy; the date at the top shows the current version.
        </p>
      </Section>
    </LegalShell>
  );
}
