import { useId, useState } from "react";
import { FaEye, FaEyeSlash, FaExclamationCircle } from "react-icons/fa";
import "../styles/formField.css";

const FormField = ({
  id,
  label,
  hint,
  error,
  type = "text",
  showPasswordToggle = false,
  inputWrapperClassName,
  inputPrefix,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...inputProps
}) => {
  const generatedId = useId();
  const [showPassword, setShowPassword] = useState(false);

  const inputId = id || `form-field-${generatedId}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const isPasswordField = type === "password" && showPasswordToggle;
  const resolvedType = isPasswordField ? (showPassword ? "text" : "password") : type;

  const describedBy =
    [ariaDescribedBy, hint ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const inputElement = (
    <input
      {...inputProps}
      type={resolvedType}
      id={inputId}
      className={[
        inputProps.className,
        isPasswordField ? "has-password-toggle" : "",
      ]
        .filter(Boolean)
        .join(" ") || undefined}
      aria-invalid={error ? true : ariaInvalid}
      aria-describedby={describedBy}
    />
  );

  const toggleButton = isPasswordField ? (
    <button
      type="button"
      className="password-toggle-btn"
      onClick={() => setShowPassword((prev) => !prev)}
      aria-label={showPassword ? `Hide ${label || "password"}` : `Show ${label || "password"}`}
      aria-pressed={showPassword}
    >
      {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
    </button>
  ) : null;

  return (
    <div className="form-field-block">
      {label && (
        <label htmlFor={inputId} className="form-field-label">
          {label}
        </label>
      )}
      {inputWrapperClassName ? (
        <div className={`${inputWrapperClassName} form-field-input-wrap`.trim()}>
          {inputPrefix}
          {inputElement}
          {toggleButton}
        </div>
      ) : (
        <div className="form-field-input-wrap">
          {inputPrefix}
          {inputElement}
          {toggleButton}
        </div>
      )}
      {hint && !error && (
        <span id={hintId} className="form-field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="form-field-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
};

export default FormField;
