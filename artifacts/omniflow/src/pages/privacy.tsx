import { Link } from "wouter";
import { Bot, ArrowLeft } from "lucide-react";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/40 sticky top-0 bg-background/80 backdrop-blur z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Back to Login</span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold text-sm">OmniFlow AI</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
          <p className="text-muted-foreground text-sm">Last updated: March 1, 2025</p>
        </div>

        <div className="prose prose-invert max-w-none space-y-8 text-sm leading-relaxed text-muted-foreground">

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Introduction</h2>
            <p>
              OmniFlow AI ("we", "us", or "our") is committed to protecting your personal information and
              your right to privacy. This Privacy Policy explains how we collect, use, disclose, and
              safeguard your information when you use our platform. Please read it carefully. If you disagree
              with its terms, please discontinue use of the Platform.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Information We Collect</h2>
            <p className="mb-3">We collect the following types of information:</p>

            <h3 className="text-base font-medium text-foreground mb-2">Personal Information</h3>
            <ul className="list-disc list-inside space-y-1 ml-2 mb-4">
              <li>Name, email address, and phone number</li>
              <li>Company name and business information</li>
              <li>Billing and payment information (processed securely via Stripe)</li>
              <li>Profile image and account preferences</li>
            </ul>

            <h3 className="text-base font-medium text-foreground mb-2">Usage Data</h3>
            <ul className="list-disc list-inside space-y-1 ml-2 mb-4">
              <li>Log data including IP address, browser type, and pages visited</li>
              <li>Device information and identifiers</li>
              <li>Feature usage patterns and interaction data</li>
              <li>Performance and error logs</li>
            </ul>

            <h3 className="text-base font-medium text-foreground mb-2">Customer Data</h3>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Contact information you import or collect through the Platform</li>
              <li>Conversations, messages, and communication history</li>
              <li>Deal, lead, and pipeline data you create</li>
              <li>Any other data you upload or generate through your use of the Platform</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. How We Use Your Information</h2>
            <p className="mb-3">We use the information we collect to:</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Provide, operate, and maintain the Platform</li>
              <li>Process transactions and send related information (receipts, invoices)</li>
              <li>Send administrative and account-related notifications</li>
              <li>Respond to support requests and inquiries</li>
              <li>Improve, personalize, and expand our services</li>
              <li>Analyze usage patterns to enhance user experience</li>
              <li>Detect and prevent fraud, abuse, or security incidents</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. How We Share Your Information</h2>
            <p className="mb-3">We do not sell your personal information. We may share your information with:</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li><strong className="text-foreground">Service Providers:</strong> Third-party vendors who assist us in operating the Platform (e.g., cloud hosting, email delivery, payment processing)</li>
              <li><strong className="text-foreground">Business Partners:</strong> Integrated services you choose to connect (e.g., WhatsApp, Google, Facebook) — subject to their own privacy policies</li>
              <li><strong className="text-foreground">Legal Requirements:</strong> When required by law, court order, or government authority</li>
              <li><strong className="text-foreground">Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets, with prior notice to you</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Data Security</h2>
            <p>
              We implement industry-standard security measures to protect your information, including
              encryption in transit (TLS/SSL), encryption at rest, access controls, and regular security
              audits. However, no method of transmission over the Internet or electronic storage is 100%
              secure. We cannot guarantee absolute security but will notify you of any breach as required by law.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Data Retention</h2>
            <p>
              We retain your personal information for as long as your account is active or as needed to
              provide you the Platform's services. After account deletion, we may retain certain data for
              up to 90 days for backup and legal compliance purposes, after which it is permanently deleted.
              You may request earlier deletion of your data as described in Section 8.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Cookies and Tracking</h2>
            <p>
              We use cookies and similar tracking technologies to enhance your experience on the Platform.
              These include session cookies (essential for login), preference cookies (to remember your
              settings), and analytics cookies (to understand usage patterns). You can control cookie
              settings through your browser, but disabling certain cookies may affect Platform functionality.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Your Rights and Choices</h2>
            <p className="mb-3">Depending on your location, you may have the following rights regarding your personal data:</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li><strong className="text-foreground">Access:</strong> Request a copy of the personal data we hold about you</li>
              <li><strong className="text-foreground">Correction:</strong> Request correction of inaccurate or incomplete data</li>
              <li><strong className="text-foreground">Deletion:</strong> Request deletion of your personal data ("right to be forgotten")</li>
              <li><strong className="text-foreground">Portability:</strong> Request your data in a machine-readable format</li>
              <li><strong className="text-foreground">Opt-out:</strong> Unsubscribe from marketing communications at any time</li>
              <li><strong className="text-foreground">Restriction:</strong> Request restriction of processing in certain circumstances</li>
            </ul>
            <p className="mt-3">
              To exercise any of these rights, contact us at{" "}
              <a href="mailto:privacy@omniflow.ai" className="text-violet-400 hover:underline">privacy@omniflow.ai</a>.
              We will respond within 30 days.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Children's Privacy</h2>
            <p>
              The Platform is not directed to individuals under the age of 16. We do not knowingly collect
              personal information from children. If we become aware that a child has provided us with
              personal information, we will delete it promptly. If you believe a child has provided us
              with information, please contact us at{" "}
              <a href="mailto:privacy@omniflow.ai" className="text-violet-400 hover:underline">privacy@omniflow.ai</a>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">10. International Data Transfers</h2>
            <p>
              Your information may be transferred to and processed in countries other than your own.
              We ensure that such transfers comply with applicable data protection laws and that appropriate
              safeguards are in place, such as Standard Contractual Clauses approved by the European Commission.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">11. Third-Party Links</h2>
            <p>
              The Platform may contain links to third-party websites or services. We are not responsible for
              the privacy practices of those third parties. We encourage you to review their privacy policies
              before providing any information to them.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">12. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of significant changes
              via email or a prominent notice on the Platform. Your continued use of the Platform after
              changes take effect constitutes your acceptance of the revised policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">13. Contact Us</h2>
            <p>
              If you have questions or concerns about this Privacy Policy, please contact us at:
            </p>
            <div className="mt-3 p-4 rounded-lg bg-muted/30 border border-border/40 space-y-1">
              <p className="font-medium text-foreground">OmniFlow AI — Privacy Team</p>
              <p>Email: <a href="mailto:privacy@omniflow.ai" className="text-violet-400 hover:underline">privacy@omniflow.ai</a></p>
              <p>Website: <a href="https://omniflow.ai" className="text-violet-400 hover:underline">https://omniflow.ai</a></p>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-border/40 mt-16">
        <div className="max-w-4xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-muted-foreground">
          <span>© 2025 OmniFlow AI. All rights reserved.</span>
          <div className="flex gap-4">
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
