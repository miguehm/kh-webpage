import { Button, type ButtonProps } from './button'

export type IconButtonProps = Omit<ButtonProps, 'size' | 'aria-label'> & {
  /** Required: an icon-only control has no visible name. */
  'aria-label': string
  size?: 'icon' | 'icon-sm'
}

export function IconButton({ size = 'icon', variant = 'ghost', ...props }: IconButtonProps) {
  return <Button type="button" size={size} variant={variant} {...props} />
}
