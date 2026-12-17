import { useState, useEffect, useRef } from "react";

/**
 * Full-screen gaming-style BATTLE introduction overlay.
 * Triggered on initial battle start and never replayed on browser refresh/reconnection.
 */
export const BattleIntroOverlay = ({
  battleId,
  challenger,
  opponent,
  onComplete,
}) => {
  const [phaseText, setPhaseText] = useState("GET READY");
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    completedRef.current = false;
    try {
      sessionStorage.setItem(`battle_intro_seen_${battleId}`, "1");
    } catch {
      // Non-fatal if sessionStorage is unavailable
    }

    // 2.5s choreographed sequence (runs once per battleId, immune to parent re-renders):
    // 0.0-0.5s: BATTLE text entrance
    // 0.5-1.2s: Swords glide from opposite sides toward center
    // 1.2-1.6s: Swords clash + impact glow + sparks
    // 1.6-2.25s: FIGHT! dramatic transition
    // 2.25-2.5s: Smooth fade out into active battle
    const clashTimer = setTimeout(() => {
      setPhaseText("CLASH!");
    }, 1150);

    const fightTimer = setTimeout(() => {
      setPhaseText("FIGHT!");
    }, 1600);

    const fadeTimer = setTimeout(() => {
      setFadingOut(true);
    }, 2250);

    const doneTimer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        if (typeof onCompleteRef.current === "function") {
          onCompleteRef.current();
        }
      }
    }, 2500);

    return () => {
      clearTimeout(clashTimer);
      clearTimeout(fightTimer);
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [battleId]);

  return (
    <div
      className={`battle-intro-overlay ${fadingOut ? "battle-intro-fade" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Battle Starting"
    >
      <div className="battle-intro-particles" aria-hidden="true">
        <span className="particle p1" />
        <span className="particle p2" />
        <span className="particle p3" />
        <span className="particle p4" />
        <span className="particle p5" />
        <span className="particle p6" />
      </div>

      <div className="battle-intro-content">
        <div className="battle-intro-title-wrap">
          <h1 className="battle-intro-title">BATTLE</h1>
        </div>

        {/* Clashing Swords SVG */}
        <div className="battle-swords-stage" aria-hidden="true">
          <div className="battle-impact-glow" />
          <svg
            className="battle-sword battle-sword-left"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M18 102L88 32L96 24L88 32L98 18L102 22L88 32Z" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />
            <path d="M22 98L94 26" stroke="#f8fafc" strokeWidth="6" strokeLinecap="round" />
            <path d="M28 76L44 92" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
            <path d="M14 106L26 94" stroke="#e11d48" strokeWidth="7" strokeLinecap="round" />
          </svg>
          <svg
            className="battle-sword battle-sword-right"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M102 102L32 32L24 24L32 32L22 18L18 22L32 32Z" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />
            <path d="M98 98L26 26" stroke="#f8fafc" strokeWidth="6" strokeLinecap="round" />
            <path d="M92 76L76 92" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
            <path d="M106 106L94 94" stroke="#e11d48" strokeWidth="7" strokeLinecap="round" />
          </svg>
        </div>

        {/* Players VS Row */}
        <div className="battle-intro-players">
          <div className="battle-intro-player">
            {challenger?.avatar ? (
              <img src={challenger.avatar} alt={challenger.name} className="battle-intro-avatar" />
            ) : (
              <div className="battle-intro-avatar-ph">
                {challenger?.name ? challenger.name.charAt(0).toUpperCase() : "P"}
              </div>
            )}
            <strong>{challenger?.name}</strong>
            <span>{challenger?.username ? `@${challenger.username}` : `Rating ${challenger?.rating ?? 1000}`}</span>
          </div>

          <span className="battle-intro-vs">VS</span>

          <div className="battle-intro-player">
            {opponent?.avatar ? (
              <img src={opponent.avatar} alt={opponent.name} className="battle-intro-avatar" />
            ) : (
              <div className="battle-intro-avatar-ph">
                {opponent?.name ? opponent.name.charAt(0).toUpperCase() : "P"}
              </div>
            )}
            <strong>{opponent?.name}</strong>
            <span>{opponent?.username ? `@${opponent.username}` : `Rating ${opponent?.rating ?? 1000}`}</span>
          </div>
        </div>

        {/* Phase text: GET READY -> CLASH! -> FIGHT! */}
        <div className={`battle-intro-countdown ${phaseText === "FIGHT!" ? "fight-pop" : ""}`}>
          {phaseText}
        </div>
      </div>
    </div>
  );
};

export default BattleIntroOverlay;
