import { cn, initials } from "@/lib/utils";

type AvatarProps = {
  name: string;
  src?: string;
  size?: "sm" | "md";
  className?: string;
};

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm md:size-11",
} as const;

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const classes = cn(
    "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full ring-2 ring-white/10",
    sizes[size],
    className,
  );

  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={cn(classes, "object-cover")} />;
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(classes, "bg-linear-to-br from-zinc-500 to-zinc-700 font-bold text-white")}
    >
      {initials(name)}
    </span>
  );
}
