
export interface InputProps {
  type?: string;
  label?: string;
  error?: string;
  helper?: string;
  disabled?: boolean;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  id?: string;
  className?: string;
}

export function Input({
  type = 'text',
  label,
  error,
  helper,
  disabled = false,
  value,
  onChange,
  placeholder,
  id,
  className = '',
}: InputProps) {
  const inputId = id ?? crypto.randomUUID();

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] uppercase tracking-wider text-text-secondary font-medium"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${inputId}-error` : helper ? `${inputId}-helper` : undefined}
        className={`w-full rounded-lg border pl-10 pr-3 py-3 text-sm text-text-primary placeholder:text-text-tertiary transition-colors focus:outline-none focus:border-accent-primary/60 disabled:opacity-50 disabled:cursor-not-allowed ${
          error
            ? 'border-accent-down/30 focus:border-accent-down'
            : 'border-white/10 bg-bg-base'
        } ${className}`}
      />
      {error && (
        <p id={`${inputId}-error`} role="alert" className="mt-1 text-[10px] text-accent-down">
          {error}
        </p>
      )}
      {helper && !error && (
        <p id={`${inputId}-helper`} className="mt-1 text-[10px] text-text-tertiary">
          {helper}
        </p>
      )}
    </div>
  );
}

export default Input;
