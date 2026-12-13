import type { Metadata } from "next";
import { Bullets, LegalShell, Section, contactEmail } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The rules for using Repo Preview: accounts, acceptable use, preview sandboxes, and liability.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of service"
      intro="These terms set the rules for using Repo Preview. By creating an account or using the service, you agree to them. If you do not agree, do not use the service."
    >
      <Section title="1. The service">
        <p>
          Repo Preview imports public GitHub repositories and runs them in isolated cloud sandboxes so that you can open a
          live preview link. The service is in beta: features can change or stop without notice.
        </p>
      </Section>

      <Section title="2. Your account">
        <Bullets
          items={[
            "You must give accurate information and keep your password secret.",
            "You are responsible for what happens under your account.",
            "You can sign in with email, Google, GitHub or Facebook. Facebook sign-in shares your name, email address and profile picture. We do not ask for your birthday or your friend list.",
            "You must be at least 13 years old, or the minimum age in your country.",
            "You can delete your account at any time, as described in the privacy policy.",
          ]}
        />
      </Section>

      <Section title="3. Acceptable use">
        <p>You must not use Repo Preview to:</p>
        <Bullets
          items={[
            "Run code that is illegal or harmful, including malware, spam, crypto mining or attacks on other systems.",
            "Import repositories you do not have the right to run.",
            "Try to leave a sandbox, read another user's data, or break the security of the service.",
            "Send unsolicited messages or invitations to other users.",
            "Resell the service or overload it with automated mass imports.",
          ]}
        />
        <p>We can suspend or close an account that breaks these rules.</p>
      </Section>

      <Section title="4. Third-party code and services">
        <p>
          Imported repositories belong to their authors and keep their own licences. You must respect those licences. Repo
          Preview is not responsible for the content, the security or the behaviour of third-party code. The service also
          depends on GitHub, Supabase, Vercel and the social sign-in providers, and their own terms apply.
        </p>
      </Section>

      <Section title="5. Preview sandboxes">
        <p>
          Sandboxes are temporary. We can stop or destroy them at any time, for example after a period of inactivity. Do not
          store important data in a preview: everything inside a sandbox can be lost.
        </p>
      </Section>

      <Section title="6. Availability and warranty">
        <p>
          The service is provided “as is”, without warranty. We do not promise that it will always be available, fast, or
          free of errors. Maintenance, provider outages and rate limits can interrupt previews.
        </p>
      </Section>

      <Section title="7. Limitation of liability">
        <p>
          To the extent allowed by law, Repo Preview and its maintainers are not liable for indirect damages, lost data,
          lost profits, or damages caused by third-party code that you chose to run. Where liability cannot be excluded, it
          is limited to the amount you paid us in the last 12 months, which is currently zero for the beta service.
        </p>
      </Section>

      <Section title="8. Open source">
        <p>
          The source code of Repo Preview is published under the Apache License 2.0. These terms cover the hosted service,
          not the code. The licence governs your use of the code.
        </p>
      </Section>

      <Section title="9. Changes and termination">
        <p>
          We can update these terms. The date at the top shows the current version. If you keep using the service after a
          change, you accept the new terms. You can stop using the service at any time, and we can close an account that
          breaks these terms.
        </p>
      </Section>

      <Section title="10. Contact">
        <p>
          Questions about these terms:{" "}
          <a className="text-[#72f5d1] hover:text-[#9af9df]" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
          .
        </p>
      </Section>
    </LegalShell>
  );
}
