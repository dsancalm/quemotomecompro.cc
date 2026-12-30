import { NumberField as NumberFieldPrimitive } from '@base-ui/react/number-field';
import { cn } from 'cn';

function NumberField({ className, ...props }: NumberFieldPrimitive.Root.Props) {
  return (
    <NumberFieldPrimitive.Root
      className={cn('flex w-full flex-col items-start gap-2', className)}
      data-slot="number-field"
      {...props}
    />
  );
}

function NumberFieldGroup({
  className,
  ...props
}: NumberFieldPrimitive.Group.Props) {
  return (
    <NumberFieldPrimitive.Group
      className={cn(
        'relative flex h-8 w-full justify-between border border-input text-sm data-disabled:pointer-events-none data-disabled:opacity-50 rounded-lg bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-3',
        className,
      )}
      data-slot="number-field-group"
      {...props}
    />
  );
}

function NumberFieldInput({
  className,
  ...props
}: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      className={cn(
        'w-full min-w-0 flex-1 bg-transparent px-2.5 py-1 text-center outline-none',
        className,
      )}
      data-slot="number-field-input"
      {...props}
    />
  );
}

export { NumberField, NumberFieldGroup, NumberFieldInput };
