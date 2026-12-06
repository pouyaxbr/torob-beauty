import { sportLabel, type Sport } from "../../lib/sport/catalog";
export default function Court({
  color,
  sport,
  angle = 0,
}: {
  color: string;
  sport: Sport;
  angle?: number;
}) {
  return (
    <div
      className={
        "court-picture " +
        (sport === "padel" && color === "clay" ? "blue" : color)
      }
      aria-label="تصویر شماتیک زمین نمونه"
    >
      <svg
        viewBox={
          angle === 1
            ? "28 20 220 150"
            : angle === 2
              ? "25 75 230 115"
              : "0 0 280 200"
        }
        role="img"
        aria-label={"زمین " + sportLabel(sport)}
      >
        <path d="M32 176 77 24h135l40 152Z" className="court-floor" />
        <path
          d="m49 157 36-115h119l30 115ZM65 107h154M102 42 78 157m102-115 24 115M72 84h141m-126 0-12 46h132l-11-46m-54 0v46"
          className="court-lines"
        />
        <path d="M57 106h172M57 98v18m172-18v18" className="court-net" />
        <circle cx="103" cy="66" r="5" className="court-ball" />
      </svg>
    </div>
  );
}
