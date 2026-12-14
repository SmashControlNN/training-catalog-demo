import { createApp, h } from "vue";
import { NMessageProvider } from "naive-ui";
import App from "./app/App.vue";
import "./app/styles/index.css";

createApp({
  render: () => h(NMessageProvider, null, { default: () => h(App) }),
}).mount("#app");
