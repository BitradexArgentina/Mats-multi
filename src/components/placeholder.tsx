/** Fondo de marca para servicios sin foto: degradé con grano y la inicial. */
export function Placeholder({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div className={`ph mesh grain relative grid h-full w-full place-items-center overflow-hidden ${className}`}>
      <span className="font-display -translate-y-[18%] text-[5.5rem] leading-none text-white/[.14]">{name.trim().charAt(0).toUpperCase()}</span>
    </div>
  );
}
