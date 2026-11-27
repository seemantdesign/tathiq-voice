import grid from "../../../design/footer-wordmark-grid.json";
import styles from "./FooterWordmark.module.css";

const CELL = 10;
const SQUARE = 8.4;

// One path per colour rather than a rect per cell: the grid has over a thousand
// filled cells, and every one would add to the page's HTML.
function cellsPath(cell: string) {
  return grid
    .flatMap((row, y) =>
      [...row].map((value, x) =>
        value === cell
          ? `M${x * CELL} ${y * CELL}h${SQUARE}v${SQUARE}h-${SQUARE}z`
          : "",
      ),
    )
    .join("");
}

export function FooterWordmark() {
  return (
    <svg
      className={styles.wordmark}
      viewBox={`0 0 ${grid[0].length * CELL} ${grid.length * CELL}`}
      preserveAspectRatio="xMidYMin meet"
      aria-hidden="true"
    >
      <path className={styles.letters} d={cellsPath("#")} />
      <path className={styles.accents} d={cellsPath("o")} />
    </svg>
  );
}
