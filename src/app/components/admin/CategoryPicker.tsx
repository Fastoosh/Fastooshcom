// Choose one or more categories for a project. The first one picked is the main one.
import { Check } from 'lucide-react';

export function CategoryPicker({ value, options, multiple, invalid, onChange }: {
  value: string[];
  options: string[];
  /** False until the database can store several categories. */
  multiple: boolean;
  invalid?: boolean;
  onChange: (value: string[]) => void;
}) {
  // Keeps a category that was removed from the list but is still on the project.
  const all = [...new Set([...options, ...value])];
  const toggle = (c: string) => {
    if (!multiple) onChange([c]);
    else onChange(value.includes(c) ? value.filter(x => x !== c) : [...value, c]);
  };
  return (
    <div>
      <div role="group" aria-label="Categories" className={`flex flex-wrap gap-1.5 ${invalid ? 'ring-1 ring-red-500 rounded-lg p-2' : ''}`}>
        {all.map(c => {
          const on = value.includes(c);
          return (
            <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm border transition-colors ${on ? 'bg-purple-600 border-purple-500 text-white' : 'bg-black/50 border-white/20 text-white/70 hover:text-white hover:border-white/40'}`}>
              {on && <Check className="w-3.5 h-3.5" aria-hidden="true" />}{c}
            </button>
          );
        })}
      </div>
      {multiple && value.length > 1 && (
        <p className="mt-2 text-xs text-white/50">
          Main category:{' '}
          {value.map((c, i) => (
            <button key={c} type="button" disabled={i === 0} onClick={() => onChange([c, ...value.filter(x => x !== c)])}
              className={`me-2 ${i === 0 ? 'text-white font-medium' : 'underline hover:text-white'}`}>{c}</button>
          ))}
        </p>
      )}
    </div>
  );
}
