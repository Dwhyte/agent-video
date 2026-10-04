/** Product default is light; ignore stale `nuxt-color-mode` from the old shell. */
export default defineNuxtPlugin(() => {
  const colorMode = useColorMode();

  if (colorMode.preference !== "light") {
    colorMode.preference = "light";
  }
});
