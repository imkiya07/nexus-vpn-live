"use client";

import { LegalShell, ContactLine } from "@/components/LegalShell";

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy">
      {({ brand, email }) => (
        <>
          <p>
            {brand} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) provides a virtual
            private network service. This policy explains what information we
            collect when you use our website, apps and VPN service, and how we
            use it.
          </p>
          <h2>Our no-logs promise</h2>
          <p>
            Your browsing activity stays yours. We do not log the websites you
            visit, the content of your traffic, DNS queries, or the IP
            addresses you connect to through the VPN. Our service is designed
            so that VPN session activity is not recorded.
          </p>
          <h2>Information we do collect</h2>
          <p>
            To run your account we collect the details you give us directly:
            your name, email address and password (stored hashed), your plan
            and subscription status, invoices, and the device keys you create
            in your portal. Payments are processed by our payment provider;
            we do not store full card numbers on our servers.
          </p>
          <h2>How we use information</h2>
          <p>
            We use account information to provide the service, process
            payments, prevent abuse, send service and billing emails, and
            respond to support requests sent to <ContactLine email={email} />.
          </p>
          <h2>Sharing</h2>
          <p>
            We do not sell your personal information. We share limited data
            only with the processors needed to operate the service (such as
            payment processing and email delivery), or where required by law.
          </p>
          <h2>Security</h2>
          <p>
            Connections through our apps are protected with AES-256
            encryption. Account passwords are stored using a one-way hash, and
            device key secrets are shown to you only once, at creation.
          </p>
          <h2>Your choices</h2>
          <p>
            You can review your account, subscription and device keys at any
            time in the customer portal. To ask about, correct or delete your
            account data, contact us at <ContactLine email={email} />.
          </p>
          <h2>Changes</h2>
          <p>
            If we change this policy, we will post the updated version on this
            page. Continued use of the service after a change means you accept
            the updated policy.
          </p>
        </>
      )}
    </LegalShell>
  );
}
