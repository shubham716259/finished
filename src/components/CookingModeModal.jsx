import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useToast } from "../context/ToastContext";
import { formatCountdown } from "../utils/timerParser";
import { EASE_OUT } from "../utils/motionVariants";
import StepInstructionText from "./StepInstructionText";
import {
  FaArrowLeft,
  FaArrowRight,
  FaCheck,
  FaListUl,
  FaPause,
  FaPlay,
  FaRedo,
  FaStopwatch,
  FaTimes,
} from "react-icons/fa";
import "../styles/cookingMode.css";

const playChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(587.33, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
};

const CookingModeModal = ({
  recipe,
  steps = [],
  ingredients = [],
  scaleFactor = 1,
  unitSystem = "metric",
  onClose,
}) => {
  const { addToast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState({});
  const [showIngredientsDrawer, setShowIngredientsDrawer] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState({});

  // Countdown timer state
  const [timerLabel, setTimerLabel] = useState("");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const totalSteps = steps.length || 1;
  const progressPercent = Math.round(((currentStep + 1) / totalSteps) * 100);

  // Keyboard navigation (Left/Right/Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
      if (e.key === "ArrowRight") {
        setCurrentStep((prev) => Math.min(totalSteps - 1, prev + 1));
      }
      if (e.key === "ArrowLeft") {
        setCurrentStep((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, totalSteps]);

  // Countdown interval
  useEffect(() => {
    if (!isRunning) return undefined;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          playChime();
          addToast(`⏰ Timer finished${timerLabel ? ` (${timerLabel})` : ""}!`, "success");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, timerLabel, addToast]);

  const handleStartTimer = (seconds, label) => {
    setTimerSeconds(seconds);
    setTimerLabel(label);
    setIsRunning(true);
    addToast(`Started ${label} countdown ⏱️`, "info");
  };

  const toggleStepComplete = (idx) => {
    setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleNext = () => {
    setCompletedSteps((prev) => ({ ...prev, [currentStep]: true }));
    if (currentStep < totalSteps - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      addToast(`🎉 Completed cooking "${recipe?.strMeal}"!`, "success");
      onClose?.();
    }
  };

  return (
    <motion.div
      className="cooking-mode-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Cooking Mode for ${recipe?.strMeal}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      {/* TOP BAR */}
      <header className="cooking-mode-header">
        <div className="cooking-mode-brand">
          <span className="cooking-mode-badge">COOKING MODE</span>
          <div className="cooking-mode-title-group">
            <h2>{recipe?.strMeal}</h2>
            <span className="cooking-mode-meta">
              {scaleFactor}x Scale • {unitSystem === "metric" ? "Metric" : "Imperial"} Units
            </span>
          </div>
        </div>

        <div className="cooking-mode-top-actions">
          <button
            type="button"
            className={`cm-toggle-ingredients-btn ${showIngredientsDrawer ? "active" : ""}`}
            onClick={() => setShowIngredientsDrawer((prev) => !prev)}
          >
            <FaListUl aria-hidden="true" />
            <span>Ingredients ({ingredients.length})</span>
          </button>

          <button
            type="button"
            className="cm-exit-btn"
            onClick={onClose}
            aria-label="Exit Cooking Mode"
          >
            <FaTimes aria-hidden="true" /> Exit
          </button>
        </div>
      </header>

      {/* STEP PROGRESS INDICATOR */}
      <div className="cooking-mode-progress-bar-wrap">
        <div className="cm-progress-meta">
          <span>
            Step <strong>{currentStep + 1}</strong> of <strong>{totalSteps}</strong>
          </span>
          <span>{progressPercent}%</span>
        </div>
        <div className="cm-progress-track">
          <div
            className="cm-progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="cm-step-dots" role="tablist" aria-label="Recipe steps">
          {steps.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`cm-step-dot ${
                idx === currentStep ? "current" : ""
              } ${completedSteps[idx] ? "done" : ""}`}
              onClick={() => setCurrentStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
            >
              {completedSteps[idx] && idx !== currentStep ? <FaCheck /> : idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* LIVE TIMER BANNER (IF ACTIVE OR SET) */}
      {timerSeconds > 0 && (
        <div className="cm-active-timer-banner" role="status" aria-live="polite">
          <div className="cm-timer-left">
            <FaStopwatch className="cm-timer-icon" aria-hidden="true" />
            <div>
              <span className="cm-timer-label">
                {timerLabel ? `Step Timer · ${timerLabel}` : "Active Timer"}
              </span>
              <strong className="cm-timer-digits">{formatCountdown(timerSeconds)}</strong>
            </div>
          </div>

          <div className="cm-timer-controls">
            <button
              type="button"
              className="cm-timer-btn primary"
              onClick={() => setIsRunning((prev) => !prev)}
            >
              {isRunning ? <FaPause /> : <FaPlay />}
              <span>{isRunning ? "Pause" : "Resume"}</span>
            </button>
            <button
              type="button"
              className="cm-timer-btn"
              onClick={() => setTimerSeconds((prev) => prev + 60)}
            >
              +1 min
            </button>
            <button
              type="button"
              className="cm-timer-btn danger"
              onClick={() => {
                setIsRunning(false);
                setTimerSeconds(0);
              }}
            >
              <FaRedo /> Clear
            </button>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="cooking-mode-body">
        <article className="cm-step-stage">
          <div className="cm-step-header">
            <span className="cm-step-pill">STEP {currentStep + 1}</span>
            <button
              type="button"
              className={`cm-mark-done-btn ${completedSteps[currentStep] ? "done" : ""}`}
              onClick={() => toggleStepComplete(currentStep)}
            >
              <FaCheck aria-hidden="true" />
              {completedSteps[currentStep] ? "Completed" : "Mark Complete"}
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
              <StepInstructionText
                text={steps[currentStep] || "Follow recipe preparation."}
                onStartTimer={handleStartTimer}
                className="cm-step-instruction"
              />
            </motion.div>
          </AnimatePresence>

          <p className="cm-timer-hint">
            Tip: Click any highlighted orange duration (e.g. 10 mins) inside the step to launch a live countdown timer.
          </p>
        </article>

        {/* OPTIONAL INGREDIENTS DRAWER */}
        {showIngredientsDrawer && (
          <aside className="cm-ingredients-drawer" aria-label="Scaled ingredients">
            <h3>
              Ingredients ({scaleFactor}x · {unitSystem === "metric" ? "Metric" : "Imperial"})
            </h3>
            <ul className="cm-ingredients-list">
              {ingredients.map((item) => {
                const isChecked = !!checkedIngredients[item.id];
                return (
                  <li
                    key={item.id}
                    className={isChecked ? "checked" : ""}
                    onClick={() =>
                      setCheckedIngredients((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                  >
                    <span className="cm-ing-name">{item.ingredient}</span>
                    <span className="cm-ing-qty">
                      {item.scaledMeasure || item.measure || "To taste"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>

      {/* BOTTOM NAVIGATION */}
      <footer className="cooking-mode-footer">
        <button
          type="button"
          className="cm-nav-btn prev"
          disabled={currentStep === 0}
          onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
        >
          <FaArrowLeft aria-hidden="true" /> Previous Step
        </button>

        <span className="cm-keyboard-hint">
          Use ← / → keys to navigate • Esc to exit
        </span>

        <button
          type="button"
          className="cm-nav-btn next"
          onClick={handleNext}
        >
          {currentStep === totalSteps - 1 ? (
            <>
              <FaCheck aria-hidden="true" /> Finish Cooking
            </>
          ) : (
            <>
              Next Step <FaArrowRight aria-hidden="true" />
            </>
          )}
        </button>
      </footer>
    </motion.div>
  );
};

export default CookingModeModal;
