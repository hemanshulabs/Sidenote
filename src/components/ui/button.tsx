import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const button = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-[7px] text-[12px] font-medium motion-safe:transition-colors motion-safe:duration-120 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[13px]',
  {
    variants: {
      variant: {
        primary: 'primary-btn',
        secondary: 'surface-btn text-foreground hover:bg-[var(--bg-secondary-hover)]',
        ghost: 'text-muted-foreground hover:text-foreground hover:bg-[var(--bg-hover)] motion-safe:transition-[color,background-color,transform] motion-safe:duration-120 motion-safe:active:scale-[0.96]',
        outline: 'border border-[var(--border-strong)] bg-card text-foreground hover:border-[var(--border-popover)] hover:bg-secondary motion-safe:transition-[color,background-color,border-color,transform] motion-safe:duration-120 motion-safe:active:scale-[0.98]',
      },
      size: {
        default: 'h-7 px-2.5',
        sm: 'h-[26px] px-2 text-[11.5px]',
        icon: 'size-7',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

type Props = ComponentProps<'button'> & VariantProps<typeof button> & { asChild?: boolean }

export function Button({ asChild, variant, size, className, ...props }: Props) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(button({ variant, size }), className)} {...props} />
}
