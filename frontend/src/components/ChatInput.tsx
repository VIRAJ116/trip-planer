import { useState } from 'react';

const EXAMPLES = [
  'A 5-day trip somewhere warm in Europe for under £1500',
  'Suggest a relaxed beach destination for a week in October',
  'Plan 3 days in Lisbon focused on food and history',
  "What's a realistic budget for 4 days in Rome?",
];

export function ChatInput({
  onSubmit,
  disabled,
}: {
  onSubmit: (message: string) => void;
  disabled: boolean;
}) {
  const [value, setValue] = useState('');

  const submit = () => {
    const trimmed = value.trim();
    if (trimmed.length < 3 || disabled) return;
    onSubmit(trimmed);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
        }}
        rows={3}
        placeholder="Describe your trip in plain language…"
        disabled={disabled}
        className="w-full resize-none rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:opacity-60"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setValue(ex)}
              disabled={disabled}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-60"
            >
              {ex}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={disabled || value.trim().length < 3}
          className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {disabled ? 'Planning…' : 'Plan my trip'}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">Tip: press ⌘/Ctrl + Enter to submit</p>
    </div>
  );
}
