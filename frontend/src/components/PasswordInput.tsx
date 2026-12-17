import React, { forwardRef, useEffect, useState } from "react";

interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  value?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ value, defaultValue, className, onChange, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const [uncontrolledValue, setUncontrolledValue] = useState(
      typeof defaultValue === "string" ? defaultValue : ""
    );

    const effectiveValue = value !== undefined ? value : uncontrolledValue;
    const hasValue = effectiveValue.length > 0;

    useEffect(() => {
      if (!hasValue && visible) {
        setVisible(false);
      }
    }, [hasValue, visible]);

    const isShown = visible && hasValue;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (value === undefined) {
        setUncontrolledValue(e.target.value);
      }
      onChange?.(e);
    };

    return (
      <div className="password-wrapper">
        <input
          {...props}
          ref={ref}
          type={isShown ? "text" : "password"}
          {...(value !== undefined ? { value } : { defaultValue })}
          onChange={handleChange}
          className={`password-field ${className || ""}`.trim()}
        />

        {hasValue && (
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={isShown ? "Hide password" : "Show password"}
            aria-pressed={isShown}
          >
            {isShown ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = "PasswordInput";
