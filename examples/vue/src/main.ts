import "./style.css";
import { createApp } from "vue";

import App from "./App.vue";

createApp(App).mount("#app");

if (import.meta.env.DEV) {
  const [{ mountRetouche }, { default: config }] = await Promise.all([
    import("retouche-dev/vue"),
    import("../retouche.config"),
  ]);
  mountRetouche({ config });
}
