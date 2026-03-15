import { Link } from "wouter";
import { Bot, ArrowLeft } from "lucide-react";

export default function Terms() {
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
          <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
          <p className="text-muted-foreground text-sm">Last updated: March 1, 2025</p>
        </div>

        <div className="prose prose-invert max-w-none space-y-8 text-sm leading-relaxed text-muted-foreground">

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Acceptance of Terms</h2>
            <p>
              By accessing or using OmniFlow AI ("the Platform", "we", "us", or "our"), you agree to be bound by
              these Terms of Service ("Terms"). If you do not agree to these Terms, please do not use the Platform.
              These Terms apply to all visitors, users, and customers of OmniFlow AI.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Description of Service</h2>
            <p>
              OmniFlow AI is a customer relationship management (CRM) and sales automation platform that provides
              tools including unified omnichannel inbox, AI-powered sales agents, visual automation builder,
              sales pipeline management, marketing campaigns, and analytics. We reserve the right to modify,
              suspend, or discontinue any part of the Platform at any time.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. Account Registration</h2>
            <p>
              To use the Platform, you must create an account by providing accurate, current, and complete
              information. You are responsible for maintaining the confidentiality of your login credentials
              and for all activities that occur under your account. You must notify us immediately of any
              unauthorized use of your account. We reserve the right to suspend or terminate accounts that
              violate these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. Acceptable Use</h2>
            <p className="mb-3">You agree not to use the Platform to:</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Violate any applicable laws or regulations</li>
              <li>Send unsolicited, spam, or harassing communications</li>
              <li>Transmit viruses, malware, or any harmful code</li>
              <li>Infringe on the intellectual property rights of others</li>
              <li>Impersonate any person or entity</li>
              <li>Engage in deceptive or fraudulent practices</li>
              <li>Attempt to gain unauthorized access to the Platform or its systems</li>
              <li>Use the Platform for any illegal or unauthorized purpose</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Subscription and Billing</h2>
            <p>
              Certain features of the Platform require a paid subscription. Subscriptions are billed on a
              recurring basis (monthly or annually) as selected during signup. All fees are non-refundable
              except as required by law. We reserve the right to change pricing with 30 days' notice.
              Failure to pay may result in suspension or termination of your account.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Data and Privacy</h2>
            <p>
              Your use of the Platform is also governed by our <Link href="/privacy" className="text-violet-400 hover:underline">Privacy Policy</Link>,
              which is incorporated herein by reference. You retain ownership of all data you upload or
              create through the Platform. By using the Platform, you grant us a limited license to process
              your data solely for the purpose of providing the services described herein.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Intellectual Property</h2>
            <p>
              The Platform and its original content, features, and functionality are owned by OmniFlow AI
              and are protected by international copyright, trademark, and other intellectual property laws.
              You may not copy, modify, distribute, sell, or lease any part of the Platform or its content
              without our prior written permission.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Third-Party Integrations</h2>
            <p>
              The Platform may integrate with third-party services (e.g., WhatsApp, Google, Facebook, Stripe).
              Your use of such integrations is subject to those third parties' terms of service. We are not
              responsible for the practices, content, or actions of third-party services.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Limitation of Liability</h2>
            <p>
              To the fullest extent permitted by law, OmniFlow AI shall not be liable for any indirect,
              incidental, special, consequential, or punitive damages arising from your use of the Platform.
              Our total liability for any claim arising out of or relating to these Terms or the Platform
              shall not exceed the amount paid by you in the three months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">10. Disclaimer of Warranties</h2>
            <p>
              The Platform is provided "as is" and "as available" without warranties of any kind, either
              express or implied, including but not limited to implied warranties of merchantability, fitness
              for a particular purpose, or non-infringement. We do not warrant that the Platform will be
              uninterrupted, error-free, or secure.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">11. Termination</h2>
            <p>
              We may terminate or suspend your account and access to the Platform immediately, without prior
              notice or liability, for any reason, including breach of these Terms. Upon termination, your
              right to use the Platform will immediately cease. You may also terminate your account at any
              time by contacting our support team.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">12. Governing Law</h2>
            <p>
              These Terms shall be governed by and construed in accordance with applicable laws, without
              regard to conflict of law provisions. Any disputes shall be resolved through binding arbitration
              or in the courts of competent jurisdiction.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">13. Changes to Terms</h2>
            <p>
              We reserve the right to update these Terms at any time. We will notify registered users of
              material changes via email or in-app notification. Continued use of the Platform after changes
              take effect constitutes acceptance of the revised Terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">14. Contact Us</h2>
            <p>
              If you have any questions about these Terms, please contact us at{" "}
              <a href="mailto:legal@omniflow.ai" className="text-violet-400 hover:underline">legal@omniflow.ai</a>.
            </p>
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
