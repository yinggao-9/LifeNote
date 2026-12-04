import EmptyArt from './illustrations/EmptyArt';

// Placeholder shown when a list has no items.
export default function EmptyState({ title = 'Nothing here yet', hint }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
      <EmptyArt className="mx-auto h-24 w-24 text-zinc-400" />
      <p className="mt-4 text-zinc-700 font-medium">{title}</p>
      {hint && <p className="mt-1 text-sm text-zinc-400">{hint}</p>}
    </div>
  );
}
