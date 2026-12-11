import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
const styles = cva("btn", {
  variants: {
    variant: { primary: "primary", secondary: "secondary", quiet: "quiet" },
  },
  defaultVariants: { variant: "secondary" },
});
export function Button({
  asChild,
  variant,
  className = "",
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "quiet";
}) {
  const Tag = asChild ? Slot : "button";
  return <Tag className={styles({ variant, className })} {...props} />;
}
