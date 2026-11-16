export default function SectionHeading({ eyebrow, title, subtitle }) {
  return (
    <div className="mb-6 space-y-2">
      {eyebrow && (
        <p className="text-fluid-xs font-bold uppercase tracking-[0.2em] text-blue-600">
          {eyebrow}
        </p>
      )}
      <h2 className="font-display text-fluid-xl font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="text-fluid-sm text-stone-500">{subtitle}</p>}
    </div>
  );
}