<script setup lang="ts">
/**
 * EVIE in a 7-row pixel face, drawn as rects so it stays crisp at any size and takes
 * currentColor. Swap for the brand SVG when there is one.
 */
const glyphs: Record<string, string[]> = {
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  I: ["##", "##", "##", "##", "##", "##", "##"],
};

const GAP = 1;
const word = "EVIE";

const layout = computed(() => {
  const cells: { x: number; y: number }[] = [];
  let offset = 0;

  for (const letter of word) {
    const rows = glyphs[letter] ?? [];

    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === "#") {
          cells.push({ x: offset + x, y });
        }
      });
    });

    offset += (rows[0]?.length ?? 0) + GAP;
  }

  return { cells, width: offset - GAP };
});
</script>

<template>
  <svg
    :viewBox="`0 0 ${layout.width} 7`"
    class="block h-[21px] w-auto fill-current"
    shape-rendering="crispEdges"
    role="img"
    aria-label="Evie"
  >
    <rect v-for="cell in layout.cells" :key="`${cell.x}-${cell.y}`" :x="cell.x" :y="cell.y" width="1" height="1" />
  </svg>
</template>
