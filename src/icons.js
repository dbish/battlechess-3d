import {
  Swords,
  Shield,
  Crosshair,
  Snowflake,
  Flame,
  Castle,
  Settings,
  BookOpen,
  Volume2,
  VolumeX,
  Expand,
  Shrink,
  X,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  Map,
  Eye,
  Pause,
  Play,
  Home,
  Footprints,
  Crown,
  Check,
  ChevronsRight,
  BowArrow,
  ChevronDown,
} from 'lucide'
const icons = {
  Swords,
  Shield,
  Crosshair,
  Snowflake,
  Flame,
  Castle,
  Settings,
  BookOpen,
  Volume2,
  VolumeX,
  Expand,
  Shrink,
  X,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  Map,
  Eye,
  Pause,
  Play,
  Home,
  Footprints,
  Crown,
  Check,
  ChevronsRight,
  BowArrow,
  ChevronDown,
}
export function icon(name, size = 22) {
  const svg = icons[name]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    svg +
    '</svg>'
  )
}
