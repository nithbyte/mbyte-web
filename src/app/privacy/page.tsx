import type { Metadata } from "next";
import Link from "next/link";

/**
 * Public privacy policy for the MediqByte web portal and mobile app.
 * Served at /privacy without sign-in; linked from the app stores and the app itself.
 *
 * Have the text reviewed by a lawyer before relying on it.
 */
const COMPANY = "Kovelbyte";
const ADDRESS = "3/610, Pugazhendhi Rd, Dudhiya, J J Nagar, Mogappair East, Chennai, Tamil Nadu 600037, India";
const CONTACT_EMAIL = "privacy@mediqbyte.com";
const GRIEVANCE_OFFICER = "Nithesh";
const LAST_UPDATED = "2 December 2026";

export const metadata: Metadata = {
  title: "Privacy Policy | MediqByte",
  description: "How MediqByte collects, uses and protects personal data.",
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <div className="space-y-3 text-[15px] leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <header className="mb-10 space-y-3 border-b border-border pb-8">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">MediqByte</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </header>

        <div className="space-y-10">
          <Section id="about" title="1. Who we are">
            <p>
              MediqByte is a field force management platform made by {COMPANY} (&quot;we&quot;, &quot;us&quot;). It
              consists of the MediqByte web portal used by company administrators and managers, and the MediqByte
              mobile app used by medical representatives (&quot;MRs&quot;).
            </p>
            <p>
              MediqByte is provided to businesses (our &quot;customers&quot;, usually pharmaceutical companies), who
              create accounts for their own employees. For the personal data of those employees and of the doctors
              and pharmacies they work with, the customer decides why and how the data is used, and we process it on
              the customer&apos;s behalf. If you use MediqByte through your employer, your employer&apos;s own
              privacy notice also applies, and you can contact them about your data.
            </p>
          </Section>

          <Section id="data" title="2. Data we collect">
            <p>Depending on the features your company turns on, MediqByte collects:</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong className="text-foreground">Account details:</strong> name, work email, phone number, role,
                employee ID, territory and reporting manager, as set up by your company administrator.
              </li>
              <li>
                <strong className="text-foreground">Location:</strong> your device&apos;s precise location when you
                check in to a visit, mark attendance, and, if live tracking is enabled by your company, while you are
                on duty, including when the app is closed or not in use. Location is used to verify visits, record
                routes and show your position to your managers.
              </li>
              <li>
                <strong className="text-foreground">Photos:</strong> a selfie taken with your camera when you mark
                attendance, and any photos or documents you attach (for example expense receipts).
              </li>
              <li>
                <strong className="text-foreground">Work activity:</strong> visits, orders, collections, expenses,
                leave requests, targets, survey answers, and the visual aids you present.
              </li>
              <li>
                <strong className="text-foreground">Messages and calls:</strong> chat messages and announcements
                within your company, and the microphone and camera during in-app voice or video calls. Calls are
                connected in real time and we do not record them.
              </li>
              <li>
                <strong className="text-foreground">Doctor and pharmacy records:</strong> names, specialities, clinic
                or shop addresses and contact details of the healthcare professionals and pharmacies your company
                works with, entered by MRs and administrators. MediqByte does not collect patient data.
              </li>
              <li>
                <strong className="text-foreground">Device and usage data:</strong> device model, operating system,
                app version, push notification token, IP address, sign-in times and error logs, used to run and
                secure the service.
              </li>
            </ul>
          </Section>

          <Section id="use" title="3. How we use data">
            <ul className="list-disc space-y-2 pl-6">
              <li>To provide MediqByte&apos;s features to your company: attendance, visit verification, tracking, orders, reports, chat and notifications.</li>
              <li>To keep accounts and data secure, prevent fraud (such as false visit check-ins) and investigate misuse.</li>
              <li>To provide support, fix problems and improve the service.</li>
              <li>To meet legal obligations.</li>
            </ul>
            <p>We do not sell personal data, and we do not use it for advertising.</p>
          </Section>

          <Section id="sharing" title="4. Who we share data with">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong className="text-foreground">Your company:</strong> administrators and managers in your company
                can see the data described above for the people they manage. Each customer&apos;s data is kept separate
                from other customers.
              </li>
              <li>
                <strong className="text-foreground">Service providers</strong> who host or process data for us under
                contract: our cloud server provider, Cloudinary (image and media storage), Google (Maps and location
                services, Firebase Cloud Messaging for notifications) and Expo (app updates and push notifications).
              </li>
              <li>
                <strong className="text-foreground">Authorities,</strong> when required by law or to protect the rights
                and safety of people.
              </li>
            </ul>
          </Section>

          <Section id="retention" title="5. How long we keep data">
            <ul className="list-disc space-y-2 pl-6">
              <li>Attendance selfies are deleted after 7 days.</li>
              <li>Detailed location routes are deleted after 90 days.</li>
              <li>
                Other data is kept for as long as your company uses MediqByte, or until it is deleted by your company
                or at your request, unless the law requires us to keep it longer.
              </li>
            </ul>
          </Section>

          <Section id="security" title="6. How we protect data">
            <p>
              Data is sent over encrypted connections (HTTPS). Passwords are stored as one-way hashes. Access is limited
              by role, and each company&apos;s data is kept in its own separate database. No system is completely
              secure, but we work to protect your data and will notify affected customers and authorities of a breach
              as the law requires.
            </p>
          </Section>

          <Section id="choices" title="7. Your choices and rights">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong className="text-foreground">Permissions:</strong> you can turn off location, camera, microphone
                and notification access in your device settings at any time. Some features, such as verified visits and
                attendance, will not work without them.
              </li>
              <li>
                <strong className="text-foreground">Access, correction and deletion:</strong> you can ask to see,
                correct or delete your personal data, or withdraw consent. Use{" "}
                <em>Profile → Request account deletion</em> in the app, or contact your company administrator or us at
                the email below. When a deletion request is completed, your login is closed and your name, email and
                phone number are anonymised. Business records you created, such as visits, orders and collections,
                are kept for your company and shown as &quot;Deleted User&quot;.
              </li>
              <li>
                <strong className="text-foreground">Complaints:</strong> you can contact our Grievance Officer below,
                and you may also complain to the Data Protection Board of India or your local data protection authority.
              </li>
            </ul>
          </Section>

          <Section id="children" title="8. Children">
            <p>MediqByte is a workplace tool and is not intended for anyone under 18.</p>
          </Section>

          <Section id="changes" title="9. Changes to this policy">
            <p>
              We may update this policy. We will change the &quot;Last updated&quot; date above and, for significant
              changes, notify users in the app or through their company.
            </p>
          </Section>

          <Section id="contact" title="10. Contact us">
            <p>
              {COMPANY}
              <br />
              {ADDRESS}
              <br />
              Email:{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                {CONTACT_EMAIL}
              </a>
              <br />
              Grievance Officer: {GRIEVANCE_OFFICER}
            </p>
          </Section>
        </div>

        <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
          <Link href="/terms" className="text-primary hover:underline">
            Terms of Use
          </Link>
          <Link href="/login" className="text-primary hover:underline">
            Back to MediqByte
          </Link>
        </footer>
      </div>
    </main>
  );
}
