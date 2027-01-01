import { Coffee, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  itemGroup?: string | null;
  className?: string;
}

export function ProductImage({ src, alt, itemGroup, className }: ProductImageProps) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} />;
  }

  const isCoffee = (itemGroup ?? "").toLowerCase().includes("coffee");
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center",
        isCoffee
          ? "bg-gradient-to-br from-brand-700 to-brand-900"
          : "bg-gradient-to-br from-emerald-600 to-emerald-900",
        className,
      )}
    >
      {isCoffee ? (
        <Coffee className="h-12 w-12 text-brand-200" />
      ) : (
        <Leaf className="h-12 w-12 text-emerald-200" />
      )}
    </div>
  );
}
