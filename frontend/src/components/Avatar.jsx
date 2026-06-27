const COLORS = [
  'bg-orange-700',
  'bg-purple-700',
  'bg-blue-700',
  'bg-green-700',
  'bg-pink-700',
  'bg-teal-700',
  'bg-indigo-700',
  'bg-rose-700',
];

function colorFor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COLORS[hash % COLORS.length];
}

const SIZES = {
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
};

export default function Avatar({ name = '?', size = 'md', className = '' }) {
  const initial = (name || '?').charAt(0).toUpperCase();
  return (
    <div
      className={`${SIZES[size] || SIZES.md} ${colorFor(name)} rounded-full flex items-center justify-center font-bold text-white shrink-0 ${className}`}
      title={name}
    >
      {initial}
    </div>
  );
}
