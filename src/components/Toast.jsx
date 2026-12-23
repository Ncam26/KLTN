import { Check } from 'lucide-react';

export function Toast({ notice }) {
  if (!notice) return null;

  return (
    <div className="toast">
      <Check size={16} /> {notice}
    </div>
  );
}
