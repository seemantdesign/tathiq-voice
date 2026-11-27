const COLOURS = 5;

export function personColour(index: number) {
  const slot = index % COLOURS;
  return {
    surface: `var(--person-${slot}-surface)`,
    dot: `var(--person-${slot}-dot)`,
  };
}
