// Stops a build that still has a design placeholder like [[date]] in the user-facing copy.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const COPY_DIR = "src/copy";
const found = readdirSync(COPY_DIR)
  .filter((file) => file.endsWith(".ts"))
  .filter((file) => readFileSync(join(COPY_DIR, file), "utf8").includes("[["));

if (found.length) {
  console.error(
    `Placeholders left in: ${found.join(", ")}. Fill them in first.`,
  );
  process.exit(1);
}
