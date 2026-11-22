import { cn } from '@/lib/style'
import { Signature, SignatureWriting } from './signature'

const signatureClassName = 'h-auto w-17 drop-shadow-lg'

/** The signature writes itself over a muted copy of its own strokes */
export function Logo() {
  return (
    <div className="relative">
      <Signature
        fill="var(--color-muted)"
        className={cn('absolute top-0 left-0', signatureClassName)}
      />
      {/* Positioned so it paints above the absolute muted copy */}
      <SignatureWriting
        className={cn('text-subtle relative', signatureClassName)}
      />
    </div>
  )
}
