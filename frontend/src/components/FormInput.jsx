export default function FormInput({ label, id, error, hint, as = 'input', children, ...props }) {
  const inputId = id || props.name;
  const Tag = as;
  return (
    <div>
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <Tag id={inputId} className={`input ${error ? '!border-red-500' : ''}`} aria-invalid={!!error} {...props}>{children}</Tag>
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
