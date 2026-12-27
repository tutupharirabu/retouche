export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.dev) {
    nuxtApp.hook("app:mounted", async () => {
      const [{ mountRetouche }, { default: config }] = await Promise.all([
        import("retouche-dev/vue"),
        import("~~/retouche.config"),
      ]);
      mountRetouche({ config });
    });
  }
});
