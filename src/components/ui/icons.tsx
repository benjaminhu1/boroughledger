/**
 * The app's own icon set: drawn on a 16 px grid with one 1.25 stroke, so
 * every icon in a row has the same weight. Decorative by default (aria-hidden);
 * the control around an icon carries the accessible name.
 */
import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function icon(paths: ReactNode, displayName: string) {
  const Icon = ({ size = 16, className, ...rest }: IconProps) => (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      {...rest}
    >
      {paths}
    </svg>
  )
  Icon.displayName = displayName
  return Icon
}

export const ChevronDown = icon(<path d="M4.5 6.25 8 9.75l3.5-3.5" />, 'ChevronDown')
export const ChevronRight = icon(<path d="M6.25 4.5 9.75 8l-3.5 3.5" />, 'ChevronRight')
export const ArrowLeft = icon(<path d="M12.5 8h-9m3.75-3.75L3.5 8l3.75 3.75" />, 'ArrowLeft')
export const Download = icon(<path d="M8 2.75v7.5m-3-3 3 3 3-3M3 12.25v.5c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-.5" />, 'Download')
export const Upload = icon(<path d="M8 10.25v-7.5m-3 3 3-3 3 3M3 12.25v.5c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-.5" />, 'Upload')
export const Printer = icon(
  <path d="M4.75 6V2.75h6.5V6M4.75 11.5H3.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1h-1.25M4.75 9.5h6.5v3.75h-6.5z" />,
  'Printer',
)
export const Copy = icon(
  <path d="M5.75 5.75V3.5a1 1 0 0 1 1-1h5.75a1 1 0 0 1 1 1v5.75a1 1 0 0 1-1 1h-2.25M3.5 5.75h5.75a1 1 0 0 1 1 1v5.75a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6.75a1 1 0 0 1 1-1z" />,
  'Copy',
)
export const Check = icon(<path d="m3.5 8.25 3 3 6-6.5" />, 'Check')
export const Close = icon(<path d="m4 4 8 8m0-8-8 8" />, 'Close')
export const Search = icon(<path d="M7.25 12a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5zm6.25 1.5-2.9-2.9" />, 'Search')
export const Reset = icon(<path d="M3 3.75v3h3M3.4 6.75A5 5 0 1 1 3.5 10" />, 'Reset')
export const Alert = icon(<path d="M8 6.25V9m0 2.25h.01M7.1 2.9 1.9 12a1 1 0 0 0 .9 1.5h10.4a1 1 0 0 0 .9-1.5L8.9 2.9a1 1 0 0 0-1.8 0z" />, 'Alert')
export const Circle = icon(<circle cx="8" cy="8" r="5.5" />, 'Circle')
export const File = icon(
  <path d="M9.25 2.5H4.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5.75L9.25 2.5zM9.25 2.5v3.25h3.25M5.75 8.5h4.5m-4.5 2.25h3" />,
  'File',
)
export const Grid = icon(
  <path d="M3 3h3.75v3.75H3zM9.25 3H13v3.75H9.25zM3 9.25h3.75V13H3zM9.25 9.25H13V13H9.25z" />,
  'Grid',
)
/** Page glyphs for the phone menu grid */
export const PageOverview = icon(<path d="M2.75 2.75h4.5v5.5h-4.5zM8.75 2.75h4.5v3h-4.5zM8.75 7.75h4.5v5.5h-4.5zM2.75 9.75h4.5v3.5h-4.5z" />, 'PageOverview')
export const PageBuilding = icon(<path d="M3.5 13.5v-10a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v10m0-7h2.5a1 1 0 0 1 1 1v6M2 13.5h12M5.5 5.25h2m-2 2.5h2m-2 2.5h2" />, 'PageBuilding')
export const PageStatement = icon(<path d="M3.5 2.5h9v11h-9zM5.75 5.25h4.5m-4.5 2.5h4.5m-4.5 2.5H8" />, 'PageStatement')
export const PageBudget = icon(<path d="M2.5 13.5h11M4 11V7.5m3 3.5V3.5m3 7.5V6m3 5V8.5" />, 'PageBudget')
export const PageCollections = icon(<path d="M2.5 5h11v8h-11zM2.5 5l8.25-2.5V5M10.5 9.25h.5" />, 'PageCollections')
export const PageData = icon(
  <path d="M3 4.25c0-.97 2.24-1.75 5-1.75s5 .78 5 1.75S10.76 6 8 6 3 5.22 3 4.25zm0 0v7.5c0 .97 2.24 1.75 5 1.75s5-.78 5-1.75v-7.5M3 8c0 .97 2.24 1.75 5 1.75S13 8.97 13 8" />,
  'PageData',
)
export const Menu = icon(<path d="M2.75 4.75h10.5M2.75 8h10.5m-10.5 3.25h10.5" />, 'Menu')

/** Theme toggle */
export const Sun = icon(
  <path d="M8 10.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5zM8 1.75v1.5m0 9.5v1.5M1.75 8h1.5m9.5 0h1.5M3.6 3.6l1.05 1.05m6.7 6.7 1.05 1.05m0-8.8-1.05 1.05m-6.7 6.7L3.6 12.4" />,
  'Sun',
)
export const Moon = icon(<path d="M13.25 9.6A5.5 5.5 0 0 1 6.4 2.75a5.5 5.5 0 1 0 6.85 6.85z" />, 'Moon')
export const Monitor = icon(<path d="M2.5 3.25h11v7.5h-11zM6 13.25h4M8 10.75v2.5" />, 'Monitor')

/** Sort indicators for table headers */
export const SortUp = icon(<path d="M8 12.5v-9M4.75 6.75 8 3.5l3.25 3.25" />, 'SortUp')
export const SortDown = icon(<path d="M8 3.5v9m-3.25-3.25L8 12.5l3.25-3.25" />, 'SortDown')
export const SortBoth = icon(<path d="m5 6 3-3 3 3M5 10l3 3 3-3" />, 'SortBoth')
