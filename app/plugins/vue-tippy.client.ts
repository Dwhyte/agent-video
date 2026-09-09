import VueTippy from "vue-tippy";

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(VueTippy, {
    directive: "tippy",
    component: "tippy",
    defaultProps: {
      appendTo: () => document.body,
      allowHTML: true,
      arrow: false,
      animation: "fade",
      maxWidth: "none",
      zIndex: 4000,
    },
  });
});
