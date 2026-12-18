import { cn } from "@/lib/utils";
import type { Category } from "@/lib/categories";

/**
 * One closed outline per category in a shared 96×96 box. Each path is a single
 * contour plus holes (even-odd), so the dashed outline never draws inner seams.
 */
const PATHS: Record<Category, string> = {
  // Cordless drill: bit, chuck, body, handle, battery
  power_tools:
    "M8 27H20V23H30V21Q30 18 33 18H71Q80 18 80 27V31Q80 40 71 40H65L63 66H71Q76 66 76 71V77Q76 82 71 82H45Q40 82 40 77V71Q40 66 45 66H50V40H33Q30 40 30 37V35H20V31H8Z",
  // Claw hammer: head with claw on the left, face on the right, long handle
  hand_tools:
    "M42 30H26Q16 30 11 21L9 14Q18 19 27 15Q31 13 36 13H62V9H80V31H62V30H54V83Q54 88 49 88H47Q42 88 42 83Z",
  // Shovel: D-grip, shaft, pointed blade
  garden:
    "M38 6H58Q62 6 62 10V20Q62 24 58 24H51V52H62Q66 52 66 56V70Q66 83 48 92Q30 83 30 70V56Q30 52 34 52H45V24H38Q34 24 34 20V10Q34 6 38 6ZM40 11V19H56V11Z",
  // Straight ladder: two rails, five rungs
  ladders:
    "M28 6H34V14H62V6H68V90H62V83H34V90H28ZM34 19V30H62V19ZM34 35V46H62V35ZM34 51V62H62V51ZM34 67V78H62V67Z",
  // Spray bottle: nozzle, trigger head, neck, bottle
  cleaning:
    "M18 15H30Q30 12 33 12H60Q66 12 66 18V28Q66 34 60 34H56V46L64 52Q66 54 66 58V84Q66 90 60 90H36Q30 90 30 84V58Q30 54 32 52L40 46V34H38L36 46H31L30 34V25H18Z",
  // Tent with an open door
  camping: "M48 10L88 84H58L48 56L38 84H8Z",
  // Folding table: top, two legs, cross brace
  party_kitchen:
    "M12 30H84Q88 30 88 34V36Q88 40 84 40H80V84H74V64H22V84H16V40H12Q8 40 8 36V34Q8 30 12 30ZM22 40V58H74V40Z",
  // Toolbox: handle, box, lid seam
  other:
    "M36 18H60Q64 18 64 22V36H82Q86 36 86 40V78Q86 82 82 82H14Q10 82 10 78V40Q10 36 14 36H32V22Q32 18 36 18ZM38 24V36H58V24ZM16 48V51H80V48Z",
};

type ToolSilhouetteProps = {
  category: Category;
  /** "hung": the tool is on the board. "outline": only its painted outline remains. */
  variant: "hung" | "outline";
  className?: string;
};

/** Decorative: the tool's status must also be written as text nearby. */
export function ToolSilhouette({ category, variant, className }: ToolSilhouetteProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      aria-hidden
      focusable="false"
      className={cn("size-24", className)}
    >
      <SilhouettePath category={category} variant={variant} />
    </svg>
  );
}

export function SilhouettePath({
  category,
  variant,
  className,
}: Omit<ToolSilhouetteProps, "className"> & { className?: string }) {
  return variant === "hung" ? (
    <path
      d={PATHS[category]}
      fill="currentColor"
      fillRule="evenodd"
      className={className}
    />
  ) : (
    <path
      d={PATHS[category]}
      fill="none"
      fillRule="evenodd"
      stroke="currentColor"
      strokeWidth={2}
      strokeDasharray="5 4"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      className={className}
    />
  );
}
