/** Class strings shared by admin pages (kept apart from components for fast refresh). */

/** Shared table classes: dense rows, recessive header, horizontal scroll on small screens. */
export const table = {
  wrapper: "overflow-x-auto rounded-2xl border border-surface-600 bg-surface-800",
  table: "w-full text-sm",
  thead: "border-b border-surface-600 bg-surface-900",
  th: "whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400",
  thRight: "whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-400",
  tbody: "divide-y divide-surface-600",
  tr: "transition hover:bg-surface-700/50",
  td: "px-4 py-3 text-gray-300",
  tdNum: "px-4 py-3 text-right tabular-nums text-gray-200",
};

/** Shared input/select styling for admin forms and filters. */
export const field =
  "h-10 w-full rounded-xl border border-surface-600 bg-surface-800 px-3 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500";

export const fieldLabel = "mb-1 block text-xs font-semibold text-gray-400";

export const iconButton =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
