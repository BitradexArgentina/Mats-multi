import { IconSpark } from "./icons";

/** Superficie para servicios sin foto: luz ambiental cálida y un detalle fino en champagne (sin contenido inventado). */
export function NoPhoto({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <div className={`ph-soft grid place-items-center ${className}`}>
      <IconSpark size={size} className="relative z-[1] text-[var(--pk)] opacity-80" />
    </div>
  );
}
