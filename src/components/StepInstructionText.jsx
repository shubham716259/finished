import { useMemo } from "react";
import { tokenizeStepWithTimers } from "../utils/timerParser";
import { FaStopwatch } from "react-icons/fa";

const StepInstructionText = ({ text, onStartTimer, className = "" }) => {
  const segments = useMemo(() => tokenizeStepWithTimers(text), [text]);

  return (
    <p className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === "timer") {
          return (
            <button
              key={`${seg.key}-${idx}`}
              type="button"
              className="inline-step-timer-chip"
              title={`Click to start ${seg.label} timer`}
              onClick={(e) => {
                e.stopPropagation();
                onStartTimer?.(seg.seconds, seg.label);
              }}
            >
              <FaStopwatch aria-hidden="true" />
              <span>{seg.label}</span>
            </button>
          );
        }
        return <span key={idx}>{seg.value}</span>;
      })}
    </p>
  );
};

export default StepInstructionText;
