import React from 'react';

export function TotpCodeField({ code, setCode, label, disabled = false, autoFocus = false, describedBy }) {
  const inputs = React.useRef([]);
  const digits = code.padEnd(6, ' ').slice(0, 6);

  function enter(index, text) {
    const values = text.replace(/\D/gu, '').slice(0, 6 - index);
    if (text && !values) return;
    const next = digits.split('');
    if (!values) next[index] = ' ';
    else [...values].forEach((digit, offset) => { next[index + offset] = digit; });
    setCode(next.join('').trimEnd());
    if (values) inputs.current[Math.min(index + values.length, 5)]?.focus();
  }

  return <div className="form-field mfa-code-field">
    <span className="mfa-code-label">{label}</span>
    <div className="mfa-code-inputs" role="group" aria-label={label} aria-describedby={describedBy}>
      {Array.from({ length: 6 }, (_, index) => <input
        key={index}
        ref={(element) => { inputs.current[index] = element; }}
        type="text" inputMode="numeric" pattern="[0-9]" maxLength={6}
        autoComplete={index === 0 ? 'one-time-code' : 'off'}
        autoFocus={autoFocus && index === 0} disabled={disabled} required
        aria-label={`Chữ số ${index + 1} trên 6`} aria-describedby={describedBy}
        value={digits[index].trim()}
        onFocus={(event) => event.target.select()}
        onChange={(event) => enter(index, event.target.value)}
        onPaste={(event) => { event.preventDefault(); enter(index, event.clipboardData.getData('text')); }}
        onKeyDown={(event) => {
          if (event.key === 'Backspace' && !digits[index].trim() && index > 0) {
            event.preventDefault();
            const next = digits.split('');
            next[index - 1] = ' ';
            setCode(next.join('').trimEnd());
            inputs.current[index - 1]?.focus();
          }
          if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); inputs.current[index - 1]?.focus(); }
          if (event.key === 'ArrowRight' && index < 5) { event.preventDefault(); inputs.current[index + 1]?.focus(); }
        }}
      />)}
    </div>
  </div>;
}

export function MfaCodeField({ code, setCode, label = 'Mã từ ứng dụng xác thực', disabled = false, autoFocus = false, describedBy }) {
  const [recovery, setRecovery] = React.useState(false);
  const id = React.useId();
  return <div className="mfa-code-choice">
    {recovery
      ? <div className="form-field"><label htmlFor={id}>Mã khôi phục</label><input id={id} type="text" autoComplete="off" maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} required disabled={disabled} autoFocus={autoFocus} aria-describedby={describedBy} /></div>
      : <TotpCodeField code={code} setCode={setCode} label={label} disabled={disabled} autoFocus={autoFocus} describedBy={describedBy} />}
    <button className="auth-inline-button" type="button" disabled={disabled} onClick={() => { setRecovery((value) => !value); setCode(''); }}>{recovery ? 'Dùng mã từ ứng dụng xác thực' : 'Dùng mã khôi phục'}</button>
  </div>;
}
