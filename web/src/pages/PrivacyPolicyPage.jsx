import { Link } from "react-router-dom";

const LAST_UPDATED = "December 23, 2026";
const PLATFORM_URL = "https://dev-ops-learning-platform-360.vercel.app";
const CONTACT_EMAIL = "devopslearningplatform@gmail.com";

export const PrivacyPolicyPage = () => {
  return (
    <div className="legal-page-wrapper">
      <div className="legal-page-container">
        <div className="legal-breadcrumb">
          <Link to="/" className="legal-back-link">
            &larr; Back to Home
          </Link>
        </div>

        <header className="legal-header">
          <span className="legal-eyebrow">Legal &amp; Privacy</span>
          <h1>Privacy Policy</h1>
          <p className="legal-meta">
            Effective / Last Updated: {LAST_UPDATED} &middot;{" "}
            <a href={PLATFORM_URL} target="_blank" rel="noopener noreferrer">
              {PLATFORM_URL}
            </a>
          </p>
          <p className="legal-intro">
            This Privacy Policy explains how the DevOps Learning Platform (&ldquo;we&rdquo;,
            &ldquo;our&rdquo;, or &ldquo;the Platform&rdquo;) collects, uses, stores, and protects
            information when you use our web application.
          </p>
        </header>

        <div className="legal-content-card">
          <section className="legal-section">
            <h2>1. Information Collected During Registration and Login</h2>
            <p>When you create an account or sign in using email and password, we collect:</p>
            <ul>
              <li>
                <strong>Account details:</strong> Your full name, email address, and an optional
                unique username.
              </li>
              <li>
                <strong>Password credentials:</strong> Your password is hashed on the server using{" "}
                <code>bcryptjs</code> before being stored in our database. Plaintext passwords are
                never stored or returned in API responses.
              </li>
              <li>
                <strong>Email verification records:</strong> For local email/password registrations,
                we generate and store a hashed one-time verification code (OTP) to confirm email
                ownership before activating login access.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>2. Google OAuth Authentication</h2>
            <p>
              You may choose to register or sign in using Google Sign-In (Google Identity Services).
              When you authenticate with Google, our backend verifies the Google ID token directly
              with Google&apos;s OAuth verification library and receives:
            </p>
            <ul>
              <li>Your verified Google email address and email verification status.</li>
              <li>Your Google account identifier (<code>sub</code> / Google ID).</li>
              <li>Your display name and profile picture URL (used as your avatar if none is set).</li>
            </ul>
            <p>
              We do not receive your Google password or access private data from other Google
              services such as Gmail or Google Drive.
            </p>
          </section>

          <section className="legal-section">
            <h2>3. User Profile Information and Learning Progress</h2>
            <p>As you use the Platform, we store profile and educational records, including:</p>
            <ul>
              <li>
                <strong>Profile &amp; identity:</strong> Display name, username, permanent Friend ID
                (e.g., <code>DEV-XXXXXXXX</code>), optional bio, avatar URL, and profile visibility
                preferences.
              </li>
              <li>
                <strong>Learning progress:</strong> Completed learning modules across pathways (Git,
                Linux, Docker, CI/CD, AWS, Kubernetes, Terraform), practical assignment completion
                records, and module quiz attempts and scores.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>4. Friends, Battles, Achievements, Streaks, and Learning Points</h2>
            <p>To power social and competitive Arena features, we store:</p>
            <ul>
              <li>
                <strong>Friends &amp; safety controls:</strong> Friend requests, accepted
                friendships, and user block relationships.
              </li>
              <li>
                <strong>Competitive battles:</strong> 1v1 battle invitations, Quick Battle
                submissions, simulated Terminal Battle and Incident Response Battle session states,
                outcomes, and Elo battle ratings.
              </li>
              <li>
                <strong>Progression &amp; Learning Points (LP):</strong> Daily learning activity
                timestamps used to compute streaks, unlocked achievements, Arena activity feed
                entries, and your Learning Points balance and transaction ledger.
              </li>
            </ul>
            <p>
              You can control whether your learning progress, streaks/achievements, and Arena
              activity are visible to friends from your profile privacy settings.
            </p>
          </section>

          <section className="legal-section">
            <h2>5. How Information Is Stored and Protected</h2>
            <ul>
              <li>
                Application data is stored in <strong>MongoDB Atlas</strong> using Mongoose schemas
                with access restricted to our Node.js/Express backend API.
              </li>
              <li>
                Passwords are salted and hashed with <code>bcryptjs</code>, and OTP verification
                codes are stored as hashes.
              </li>
              <li>
                The backend enforces JWT authentication on protected endpoints, rate limiting on
                authentication and battle endpoints, strict CORS origin validation, and baseline
                HTTP security headers (such as <code>X-Frame-Options: DENY</code> and{" "}
                <code>X-Content-Type-Options: nosniff</code>).
              </li>
            </ul>
            <p>
              No online service can guarantee absolute security, and you are responsible for keeping
              your account credentials confidential.
            </p>
          </section>

          <section className="legal-section">
            <h2>6. Cookies, Sessions, and Authentication Tokens</h2>
            <p>
              The web application does not use authentication cookies for session management. Instead,
              upon successful login, the backend issues a signed JSON Web Token (JWT) that the
              browser stores in <code>localStorage</code> (under <code>devops_auth_token</code>) and
              sends as a Bearer token in API requests and Socket.IO handshakes.
            </p>
            <p>
              When you sign out, the client clears the token from <code>localStorage</code> and the
              server records the token in a revocation list so it can no longer be used. Third-party
              scripts such as the Google Identity Services SDK may set or read their own browser
              storage or cookies in accordance with Google&apos;s privacy policy.
            </p>
          </section>

          <section className="legal-section">
            <h2>7. Third-Party Services</h2>
            <p>We rely on third-party infrastructure and service providers to operate the Platform:</p>
            <ul>
              <li>
                <strong>Vercel:</strong> Hosts and serves the React web frontend.
              </li>
              <li>
                <strong>MongoDB Atlas:</strong> Hosts our cloud database storing user accounts,
                progress, and Arena records.
              </li>
              <li>
                <strong>Google (Google Identity Services):</strong> Provides optional OAuth sign-in
                and ID token verification.
              </li>
              <li>
                <strong>Transactional Email / SMTP Provider:</strong> Delivers email verification
                (OTP) codes during account registration.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>8. Data Retention and Account Deletion Requests</h2>
            <p>
              We retain your account profile, learning progress, battle history, and Learning Points
              records for as long as your account remains active or as needed to operate the
              Platform.
            </p>
            <p>
              Currently, the Platform does not provide an automated self-service account deletion
              button in the web interface. To request deletion of your account or associated personal
              data, please contact us using the contact details below, and we will process your
              request manually.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Your Privacy Rights</h2>
            <p>Depending on your jurisdiction, you may have the right to:</p>
            <ul>
              <li>Access and review the profile and learning data associated with your account.</li>
              <li>Update your name, username, bio, and friend visibility preferences in your Profile.</li>
              <li>Request correction or deletion of your account data by contacting us.</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>10. Children&apos;s Privacy</h2>
            <p>
              The DevOps Learning Platform is intended for general educational and professional skill
              development and is not directed at children under 13 (or the minimum age required in
              your jurisdiction). We do not knowingly collect personal information from children
              under that age. If you believe a child has provided personal information, please
              contact us so we can remove it.
            </p>
          </section>

          <section className="legal-section">
            <h2>11. Contact Information</h2>
            <p>
              If you have questions about this Privacy Policy or wish to submit a data or account
              deletion request, please contact:
            </p>
            <div className="legal-contact-box">
              <p>
                <strong>Operator:</strong> [Platform Operator / Organization Name]
              </p>
              <p>
                <strong>Email:</strong> {CONTACT_EMAIL}
              </p>
              <p>
                <strong>Website:</strong> {PLATFORM_URL}
              </p>
            </div>
          </section>
        </div>

        <footer className="legal-page-footer">
          <Link to="/terms">Read Terms of Service &rarr;</Link>
          <span>&middot;</span>
          <Link to="/">Return to Home</Link>
        </footer>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;
