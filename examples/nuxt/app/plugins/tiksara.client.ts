export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.dev) {
    nuxtApp.hook("app:mounted", async () => {
      const [{ mountTiksara }, { default: config }] = await Promise.all([
        import("tiksara"),
        import("~~/tiksara.config"),
      ]);
      mountTiksara({ config });
    });
  }
});
