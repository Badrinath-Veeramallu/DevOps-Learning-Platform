import { Link } from "react-router-dom";

const LAST_UPDATED = "December 23, 2026";
const PLATFORM_URL = "https://dev-ops-learning-platform-360.vercel.app";
const CONTACT_EMAIL = "[legal-contact@your-domain.example]";

export const TermsOfServicePage = () => {
  return (
    <div className="legal-page-wrapper">
      <div className="legal-page-container">
        <div className="legal-breadcrumb">
          <Link to="/" className="legal-back-link">
            &larr; Back to Home
          </Link>
        </div>

        <header className="legal-header">
          <span className="legal-eyebrow">Legal &amp; Terms</span>
          <h1>Terms of Service</h1>
          <p className="legal-meta">
            Effective / Last Updated: {LAST_UPDATED} &middot;{" "}
            <a href={PLATFORM_URL} target="_blank" rel="noopener noreferrer">
              {PLATFORM_URL}
            </a>
          </p>
          <p className="legal-intro">
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the
            DevOps Learning Platform web application. By creating an account or using the Platform,
            you agree to be bound by these Terms.
          </p>
        </header>

        <div className="legal-content-card">
          <section className="legal-section">
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing or using the DevOps Learning Platform at{" "}
              <a href={PLATFORM_URL} target="_blank" rel="noopener noreferrer">
                {PLATFORM_URL}
              </a>
              , you confirm that you have read, understood, and agree to comply with these Terms and
              our <Link to="/privacy-policy">Privacy Policy</Link>. If you do not agree, you must
              not use the Platform.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. Account Registration and Security</h2>
            <ul>
              <li>
                You must provide accurate information when registering via email/password or Google
                OAuth, and complete email verification where required.
              </li>
              <li>
                You are responsible for safeguarding your login credentials and authentication
                tokens, and for all activity that occurs under your account.
              </li>
              <li>
                You must not impersonate others or choose an offensive or misleading username.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>3. Acceptable Use of the Learning Platform</h2>
            <p>
              The Platform is provided for personal educational and DevOps skill-building purposes.
              You agree to use the Platform only in lawful ways that do not disrupt other learners,
              degrade service stability, or bypass access controls.
            </p>
          </section>

          <section className="legal-section">
            <h2>4. Learning Materials and Intellectual Property</h2>
            <p>
              All learning pathways, module explanations, interactive diagrams, animations, quiz
              banks, practical assignment scenarios, and user interface components on the Platform
              are owned by or licensed to the Platform operator. You may view and interact with
              these materials for your personal learning, but you may not scrape, redistribute,
              resell, or republish Platform content without permission.
            </p>
          </section>

          <section className="legal-section">
            <h2>5. Practical Assignments and Simulated Terminal Exercises</h2>
            <p>
              Practical assignments, Terminal Battles, and Incident Response Battles execute inside
              controlled, simulated environments designed for education. They do not grant access to
              real production infrastructure, cloud accounts, or host operating systems.
            </p>
            <p>
              You must not attempt to escape simulated environments, probe backend infrastructure,
              or submit malformed payloads intended to exploit the evaluation engine.
            </p>
          </section>

          <section className="legal-section">
            <h2>6. Friends, Battles, Rankings, and Learning Points</h2>
            <ul>
              <li>
                <strong>Friends &amp; Social Features:</strong> You may connect with other learners
                using usernames or Friend IDs, and you may block or remove users at any time.
              </li>
              <li>
                <strong>Arena Battles &amp; Ratings:</strong> 1v1 Quick Battles, Terminal Battles,
                and Incident Response Battles are governed by server-authoritative timers,
                evaluation rules, and Elo rating calculations.
              </li>
              <li>
                <strong>Learning Points (LP):</strong> Learning Points are virtual, non-monetary
                educational progression points earned through verified learning milestones and
                battle victories, and spent exclusively on in-platform assignment hints and
                solutions. Learning Points have no cash value, cannot be transferred or redeemed
                outside the Platform, and may be adjusted if earned through abuse or technical
                errors.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>7. Prohibited Activities, Cheating, and Abuse</h2>
            <p>You agree not to engage in any of the following:</p>
            <ul>
              <li>
                Using automated bots, scripts, or multiple accounts to farm Learning Points,
                streaks, achievements, or battle ratings.
              </li>
              <li>
                Colluding with another user to manipulate 1v1 battle outcomes or leaderboard
                standings.
              </li>
              <li>
                Attempting to bypass rate limits, CORS policies, JWT authentication, or API
                validation checks.
              </li>
              <li>
                Harassing, spamming, or sending abusive friend requests or battle invitations to
                other users.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>8. Service Availability and Limitations</h2>
            <p>
              The Platform is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
              basis. While we aim to keep the service reliable, we do not guarantee uninterrupted
              availability, error-free operation, or that third-party hosting and database
              providers (such as Vercel, MongoDB Atlas, or Google) will always be free from
              downtime.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Account Suspension and Termination</h2>
            <p>
              We reserve the right to suspend, restrict, or terminate accounts that violate these
              Terms, engage in cheating or abuse, or pose a security risk to the Platform or its
              users. You may stop using the Platform at any time and request account deletion via
              the contact details below.
            </p>
          </section>

          <section className="legal-section">
            <h2>10. Changes to Terms</h2>
            <p>
              We may update these Terms from time to time to reflect platform updates or legal
              requirements. When changes are made, we will update the &ldquo;Last Updated&rdquo;
              date at the top of this page. Continued use of the Platform after updates take effect
              constitutes acceptance of the revised Terms.
            </p>
          </section>

          <section className="legal-section">
            <h2>11. Contact Information</h2>
            <p>
              If you have questions about these Terms of Service or need to report abuse, please
              contact:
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
          <Link to="/privacy-policy">Read Privacy Policy &rarr;</Link>
          <span>&middot;</span>
          <Link to="/">Return to Home</Link>
        </footer>
      </div>
    </div>
  );
};

export default TermsOfServicePage;
