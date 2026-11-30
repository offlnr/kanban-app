// Deterministic gradient per name so each person keeps the same colour
const GRADIENTS = [
  'from-indigo-500 to-violet-500',
  'from-sky-500 to-indigo-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-fuchsia-500 to-purple-500',
]

export function gradientFor(seed: string) {
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length]
}

export function initialsOf(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?'
}

interface Props {
  name: string
  avatarUrl?: string | null
  className?: string
}

export default function UserAvatar({ name, avatarUrl, className = 'w-8 h-8 text-xs' }: Props) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${className} shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-gray-900`}
      />
    )
  }
  return (
    <div
      className={`${className} shrink-0 rounded-full bg-gradient-to-br ${gradientFor(name)} flex items-center justify-center font-semibold text-white ring-2 ring-white dark:ring-gray-900 select-none`}
    >
      {initialsOf(name)}
    </div>
  )
}
