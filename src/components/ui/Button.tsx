import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import { LoaderCircle } from "lucide-react";
import { cn } from "../../utils/cn";

export type ButtonVariant = "primary" | "brand" | "mint" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-ink text-paper border-ink",
  brand: "bg-violet text-ink border-ink",
  mint: "bg-mint text-ink border-ink",
  outline: "bg-transparent text-ink border-ink hover:bg-white",
  ghost: "bg-transparent text-ink border-transparent hover:bg-ink/5 !shadow-none hover:!translate-0",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-sm gap-1.5",
  md: "h-12 px-6 text-base gap-2",
  lg: "h-14 px-8 text-lg gap-2.5",
};

/**
 * Shared class builder so <Button> and <ButtonLink> look identical.
 * The "sticker" hover lifts the button and reveals a hard ink shadow;
 * pressing pushes it back down.
 */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border-2 font-display font-bold",
    "transition-[transform,box-shadow,background-color] duration-200 ease-snap",
    "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-sticker",
    "active:translate-x-0 active:translate-y-0 active:shadow-none",
    "disabled:pointer-events-none disabled:opacity-45",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant, size, loading = false, icon, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-[1.1em] animate-spin" aria-hidden /> : null}
      {children}
      {!loading && icon}
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export function ButtonLink({ variant, size, icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, typeof className === "string" ? className : undefined)} {...rest}>
      {children}
      {icon}
    </Link>
  );
}
