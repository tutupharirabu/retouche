import "./style.css";
import { createApp } from "vue";

import App from "./App.vue";

createApp(App).mount("#app");

if (import.meta.env.DEV) {
  const [{ mountTiksara }, { default: config }] = await Promise.all([
    import("tiksara"),
    import("../tiksara.config"),
  ]);
  mountTiksara({ config });
}
