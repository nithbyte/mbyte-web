import type { Metadata } from "next";
import Link from "next/link";

/**
 * Public Terms of Use for the MediqByte web portal and mobile app.
 * Served at /terms without sign-in; linked from the app stores and the app itself.
 *
 * Have the text reviewed by a lawyer before relying on it.
 */
const COMPANY = "Kovelbyte";
const ADDRESS = "3/610, Pugazhendhi Rd, Dudhiya, J J Nagar, Mogappair East, Chennai, Tamil Nadu 600037, India";
const CONTACT_EMAIL = "support@mediqbyte.com";
const LAST_UPDATED = "2 December 2026";

export const metadata: Metadata = {
  title: "Terms of Use | MediqByte",
  description: "The terms that apply when you use the MediqByte web portal and mobile app.",
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <div className="space-y-3 text-[15px] leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

export default function TermsOfUsePage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <header className="mb-10 space-y-3 border-b border-border pb-8">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">MediqByte</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Terms of Use</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </header>

        <div className="space-y-10">
          <Section id="about" title="1. About these terms">
            <p>
              These terms apply to everyone who uses MediqByte, the field force management platform made by {COMPANY}{" "}
              (&quot;we&quot;, &quot;us&quot;). MediqByte consists of the web portal used by company administrators
              and managers and the mobile app used by medical representatives (&quot;MRs&quot;).
            </p>
            <p>
              MediqByte is sold to businesses (our &quot;customers&quot;, usually pharmaceutical companies), who give
              their employees access. Each customer&apos;s subscription is also governed by its separate agreement with
              us; if that agreement conflicts with these terms, the agreement applies. By signing in, you agree to these
              terms.
            </p>
          </Section>

          <Section id="accounts" title="2. Your account">
            <ul className="list-disc space-y-2 pl-6">
              <li>Your account is created and managed by your company administrator. You must be at least 18.</li>
              <li>
                Keep your password secret, do not share your account, and tell your administrator or us straight away
                if you think someone else has used it. You are responsible for activity under your account.
              </li>
              <li>
                Your company can change your access, role or territory, or deactivate your account, at any time.
              </li>
            </ul>
          </Section>

          <Section id="use" title="3. Acceptable use">
            <p>You must use MediqByte only for your company&apos;s legitimate work, and you must not:</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                record false information, including faking your location, using location-spoofing tools, or checking in
                to visits or attendance you did not actually make;
              </li>
              <li>upload content that is unlawful, misleading, or that you do not have the right to share;</li>
              <li>enter patient health information; MediqByte is not designed to store it;</li>
              <li>
                try to access another person&apos;s or another company&apos;s data, get around security or access
                controls, or probe, scan or overload the service;
              </li>
              <li>copy, resell, reverse engineer or build a competing product from MediqByte, except where the law allows it.</li>
            </ul>
            <p>We may suspend access that breaks these rules or puts the service or other users at risk.</p>
          </Section>

          <Section id="location" title="4. Location, camera and tracking">
            <p>
              Some features need your device&apos;s location and camera: verified visit check-ins, attendance selfies,
              and, if your company turns it on, live tracking while you are on duty, which can continue when the app is
              closed. The app asks for permission before using them, and you can withdraw permission in your device
              settings, though these features will then stop working. How this data is handled is described in our{" "}
              <Link href="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </Section>

          <Section id="content" title="5. Data and content">
            <p>
              Data entered into MediqByte by a customer and its users (such as visits, orders, doctor and pharmacy
              records, and visual aids) belongs to that customer. We use it only to provide and support the service as
              described in our Privacy Policy and our agreement with the customer. Your company is responsible for the
              accuracy of its data and for having the right to use it, including approved promotional material shown to
              doctors.
            </p>
          </Section>

          <Section id="ip" title="6. Our software">
            <p>
              MediqByte, including its software, design and branding, belongs to {COMPANY}. While your company&apos;s
              subscription is active, you may use it for your company&apos;s work under these terms. No other rights
              are granted.
            </p>
          </Section>

          <Section id="availability" title="7. Availability and changes">
            <p>
              We work to keep MediqByte available and secure, but it may sometimes be unavailable for maintenance,
              updates or reasons outside our control. Some features work offline and sync later; data that has not
              synced may be lost if the app is removed. We may change or improve features, and will tell customers in
              advance about changes that significantly reduce what the service does.
            </p>
          </Section>

          <Section id="liability" title="8. Disclaimers and liability">
            <p>
              MediqByte is a business tool. Reports, targets and analytics are based on the data entered and should be
              checked before you rely on them for business decisions. To the extent the law allows, the service is
              provided &quot;as is&quot;, and we are not liable to individual users for indirect or consequential
              loss. Our responsibilities to customers, including any limits on liability, are set out in our agreement
              with each customer. Nothing in these terms limits liability that cannot be limited by law.
            </p>
          </Section>

          <Section id="ending" title="9. Ending access">
            <p>
              Your access ends when your company deactivates your account or its subscription ends, or if we suspend it
              under section 3. You can ask for your account to be deleted from <em>Profile → Request account deletion</em>{" "}
              in the app.
            </p>
          </Section>

          <Section id="law" title="10. Governing law">
            <p>
              These terms are governed by the laws of India, and the courts of Chennai, Tamil Nadu have jurisdiction,
              unless your company&apos;s agreement with us says otherwise.
            </p>
          </Section>

          <Section id="changes" title="11. Changes to these terms">
            <p>
              We may update these terms. We will change the &quot;Last updated&quot; date above and, for significant
              changes, notify users in the app or through their company. Continuing to use MediqByte after a change
              means you accept the updated terms.
            </p>
          </Section>

          <Section id="contact" title="12. Contact us">
            <p>
              {COMPANY}
              <br />
              {ADDRESS}
              <br />
              Email:{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                {CONTACT_EMAIL}
              </a>
            </p>
          </Section>
        </div>

        <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
          <Link href="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
          <Link href="/login" className="text-primary hover:underline">
            Back to MediqByte
          </Link>
        </footer>
      </div>
    </main>
  );
}
