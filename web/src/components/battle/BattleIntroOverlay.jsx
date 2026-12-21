import { useState, useEffect, useRef, useCallback } from "react";

const SWORD_CLASH_AUDIO_SRC = "/sounds/dragon-studio-sword-slice-2-393845.mp3";
// dragon-studio-sword-slice-2-393845.mp3 has ~150ms blade-slice lead-in before peak impact
const AUDIO_LEAD_IN_MS = 150;
const CLASH_AT_MS = 1150;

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
  const audioRef = useRef(null);
  const clashPlayedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const playSwordClash = useCallback(() => {
    if (clashPlayedRef.current) return;
    clashPlayedRef.current = true;
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Graceful fallback when browser autoplay policy blocks unmuted playback
        });
      }
    } catch {
      // Non-fatal if audio playback is unsupported or blocked
    }
  }, []);

  useEffect(() => {
    completedRef.current = false;
    clashPlayedRef.current = false;

    try {
      sessionStorage.setItem(`battle_intro_seen_${battleId}`, "1");
    } catch {
      // Non-fatal if sessionStorage is unavailable
    }

    let audio = null;
    if (typeof Audio !== "undefined") {
      try {
        audio = new Audio(SWORD_CLASH_AUDIO_SRC);
        audio.preload = "auto";
        audio.loop = false;
        audio.volume = 0.55;
        audio.load();
        audioRef.current = audio;
      } catch {
        audioRef.current = null;
      }
    }

    // 2.5s choreographed sequence (runs once per battleId, immune to parent re-renders):
    // 0.0-0.45s: BATTLE text entrance
    // 0.45-1.15s: Heavy diagonal steel blades sweep toward center
    // 1.00s: Start uploaded sword-slice MP3 (150ms whoosh lead-in peaks right at 1150ms impact)
    // 1.15-1.60s: Blades cross + impact flash + sparks + subtle shake
    // 1.60-2.25s: FIGHT! dramatic transition
    // 2.25-2.50s: Smooth fade out into active battle
    const audioLeadTimer = setTimeout(() => {
      playSwordClash();
    }, Math.max(0, CLASH_AT_MS - AUDIO_LEAD_IN_MS));

    const clashTimer = setTimeout(() => {
      setPhaseText("CLASH!");
      playSwordClash();
    }, CLASH_AT_MS);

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
      clearTimeout(audioLeadTimer);
      clearTimeout(clashTimer);
      clearTimeout(fightTimer);
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.src = "";
        } catch {
          // Non-fatal cleanup
        }
      }
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, [battleId, playSwordClash]);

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

        {/* Realistic Steel Longswords & Collision Sparks */}
        <div className="battle-swords-stage" aria-hidden="true">
          <div className="battle-impact-glow" onAnimationStart={playSwordClash} />
          <div className="battle-sparks-burst">
            <span className="battle-spark s1" />
            <span className="battle-spark s2" />
            <span className="battle-spark s3" />
            <span className="battle-spark s4" />
            <span className="battle-spark s5" />
            <span className="battle-spark s6" />
          </div>

          {/* Left Steel Longsword */}
          <svg
            className="battle-sword battle-sword-left"
            viewBox="0 0 240 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="bladeLitL" x1="40" y1="200" x2="215" y2="25" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="45%" stopColor="#e2e8f0" />
                <stop offset="75%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="bladeShadowL" x1="55" y1="210" x2="220" y2="35" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="55%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="guardSteelL" x1="44" y1="146" x2="94" y2="196" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="50%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            {/* Blade upper lit bevel */}
            <path d="M72 162 L194 40 L216 24 L199 45 L77 167 Z" fill="url(#bladeLitL)" />
            {/* Blade lower shadowed bevel */}
            <path d="M77 167 L199 45 L216 24 L203 49 L81 171 Z" fill="url(#bladeShadowL)" />
            {/* Central fuller (recessed blood groove) */}
            <path d="M84 156 L176 64" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
            {/* Crisp edge highlight */}
            <path d="M74 161 L214 25" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />
            {/* Forged steel crossguard */}
            <path
              d="M44 146 L52 142 L74 164 L96 186 L92 194 L70 172 Z"
              fill="url(#guardSteelL)"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            <rect x="65" y="161" width="12" height="12" rx="2" transform="rotate(45 71 167)" fill="#b45309" />
            {/* Leather-wrapped grip */}
            <path d="M38 202 L68 172" stroke="#292524" strokeWidth="9" strokeLinecap="round" />
            <path d="M42 198 L64 176" stroke="#57534e" strokeWidth="6" strokeDasharray="3 3" />
            {/* Steel wheel pommel */}
            <circle cx="32" cy="208" r="9.5" fill="url(#guardSteelL)" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx="32" cy="208" r="4" fill="#d97706" />
          </svg>

          {/* Right Steel Longsword */}
          <svg
            className="battle-sword battle-sword-right"
            viewBox="0 0 240 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="bladeLitR" x1="200" y1="200" x2="25" y2="25" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="45%" stopColor="#e2e8f0" />
                <stop offset="75%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="bladeShadowR" x1="185" y1="210" x2="20" y2="35" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="55%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="guardSteelR" x1="196" y1="146" x2="146" y2="196" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="50%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            {/* Blade upper lit bevel */}
            <path d="M168 162 L46 40 L24 24 L41 45 L163 167 Z" fill="url(#bladeLitR)" />
            {/* Blade lower shadowed bevel */}
            <path d="M163 167 L41 45 L24 24 L37 49 L159 171 Z" fill="url(#bladeShadowR)" />
            {/* Central fuller */}
            <path d="M156 156 L64 64" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
            {/* Crisp edge highlight */}
            <path d="M166 161 L26 25" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />
            {/* Forged steel crossguard */}
            <path
              d="M196 146 L188 142 L166 164 L144 186 L148 194 L170 172 Z"
              fill="url(#guardSteelR)"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            <rect x="163" y="161" width="12" height="12" rx="2" transform="rotate(45 169 167)" fill="#b45309" />
            {/* Leather-wrapped grip */}
            <path d="M202 202 L172 172" stroke="#292524" strokeWidth="9" strokeLinecap="round" />
            <path d="M198 198 L176 176" stroke="#57534e" strokeWidth="6" strokeDasharray="3 3" />
            {/* Steel wheel pommel */}
            <circle cx="208" cy="208" r="9.5" fill="url(#guardSteelR)" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx="208" cy="208" r="4" fill="#d97706" />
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
