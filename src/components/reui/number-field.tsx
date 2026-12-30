import { NumberField as NumberFieldPrimitive } from '@base-ui/react/number-field';
import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import { cn } from 'cn';
import { createContext, useContext } from 'react';

const NumberFieldContext = createContext<{
  size: 'sm' | 'default' | 'lg';
} | null>(null);

const numberFieldGroupVariants = cva(
  'relative flex w-full justify-between border border-input data-disabled:pointer-events-none data-disabled:opacity-50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive focus-within:has-aria-invalid:border-destructive focus-within:has-aria-invalid:ring-destructive/20 dark:focus-within:has-aria-invalid:ring-destructive/40 rounded-lg bg-transparent dark:bg-input/30 transition-colors focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-3',
  {
    variants: {
      size: {
        sm: 'h-7 text-sm',
        default: 'h-8 text-sm',
        lg: 'h-9 text-sm',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

const numberFieldInputVariants = cva(
  'w-full min-w-0 flex-1 bg-transparent text-center tabular-nums outline-none',
  {
    variants: {
      size: {
        sm: 'px-2 py-0.5',
        default: 'px-2.5 py-1',
        lg: 'px-2.5 py-1.5',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

function NumberField({
  className,
  size = 'default',
  ...props
}: NumberFieldPrimitive.Root.Props &
  VariantProps<typeof numberFieldGroupVariants>) {
  const sizeValue = size ?? 'default';

  return (
    <NumberFieldContext.Provider value={{ size: sizeValue }}>
      <NumberFieldPrimitive.Root
        className={cn('flex w-full flex-col items-start gap-2', className)}
        data-size={sizeValue}
        data-slot="number-field"
        {...props}
      />
    </NumberFieldContext.Provider>
  );
}

function NumberFieldGroup({
  className,
  size: sizeProp,
  ...props
}: NumberFieldPrimitive.Group.Props &
  Partial<VariantProps<typeof numberFieldGroupVariants>>) {
  const context = useContext(NumberFieldContext);
  if (!context) {
    throw new Error(
      'NumberFieldGroup must be used within a NumberField component.',
    );
  }
  const size = sizeProp ?? context.size;

  return (
    <NumberFieldPrimitive.Group
      className={cn(numberFieldGroupVariants({ size }), className)}
      data-slot="number-field-group"
      {...props}
    />
  );
}

function NumberFieldInput({
  className,
  size: sizeProp,
  ...props
}: NumberFieldPrimitive.Input.Props &
  Partial<VariantProps<typeof numberFieldInputVariants>>) {
  const context = useContext(NumberFieldContext);
  if (!context) {
    throw new Error(
      'NumberFieldInput must be used within a NumberField component.',
    );
  }
  const size = sizeProp ?? context.size;

  return (
    <NumberFieldPrimitive.Input
      className={cn(numberFieldInputVariants({ size }), className)}
      data-slot="number-field-input"
      {...props}
    />
  );
}

export { NumberField, NumberFieldGroup, NumberFieldInput };
