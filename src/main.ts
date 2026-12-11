import "./styles.css";
import { registerSW } from "virtual:pwa-register";
import { startApp } from "./app";

registerSW({ immediate: true });

// Prototype hooks: `?prototype=reading` is the reading pane study (#13).
// Dev only, so a stray link can never reach the installed app.
const prototype = import.meta.env.DEV
  ? new URLSearchParams(window.location.search).get("prototype")
  : null;

if (prototype === "reading") {
  void import("./prototype/reading").then((module) => module.startReadingPrototype());
} else {
  startApp();
}
