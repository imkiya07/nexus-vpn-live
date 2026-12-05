"use client";

import { LegalShell, ContactLine } from "@/components/LegalShell";

export default function TermsPage() {
  return (
    <LegalShell title="Terms of Service">
      {({ brand, email }) => (
        <>
          <p>
            These terms govern your use of the {brand} website, apps and VPN
            service. By creating an account or using the service, you agree to
            these terms.
          </p>
          <h2>The service</h2>
          <p>
            {brand} provides encrypted VPN connections through servers in
            multiple locations. Features, server availability and speeds vary
            by plan: Free plans include the features listed on our pricing
            page, and Premium plans unlock the full network and speeds.
          </p>
          <h2>Accounts</h2>
          <p>
            You are responsible for your account credentials and the device
            keys you create. Keep them private; device key secrets are shown
            only once and cannot be recovered — rotate a key if you lose it.
          </p>
          <h2>Subscriptions and billing</h2>
          <p>
            Paid plans are billed in advance for the period you choose
            (monthly, yearly, or every 2 years) at the prices shown on the
            pricing page. Coupons are validated and applied by our servers at
            checkout. You can cancel at any time from the customer portal;
            cancellation takes effect at the end of the current billing
            period unless you choose otherwise. Design offers, including the
            30-day guarantee referenced in our marketing, apply as stated at
            the time of purchase.
          </p>
          <h2>Acceptable use</h2>
          <p>
            Do not use the service for unlawful activity, to infringe the
            rights of others, to send spam, or to attack networks or systems.
            We may suspend accounts that abuse the service.
          </p>
          <h2>Availability and liability</h2>
          <p>
            We work to keep the network fast and available, but the service is
            provided &ldquo;as is&rdquo; without guarantees of uninterrupted
            operation. To the extent permitted by law, our liability is
            limited to the amounts you paid for the service in the period in
            which a claim arises.
          </p>
          <h2>Changes</h2>
          <p>
            We may update these terms; the current version will always be
            posted on this page. Questions can be sent to{" "}
            <ContactLine email={email} />.
          </p>
        </>
      )}
    </LegalShell>
  );
}
