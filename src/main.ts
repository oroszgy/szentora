import "./styles.css";
import { registerSW } from "virtual:pwa-register";
import { startApp } from "./app";

registerSW({ immediate: true });

// Prototype hooks: `?prototype=away-day` is the away-day journey study (#21).
// Dev only, so a stray link can never reach the installed app.
const prototype = import.meta.env.DEV
  ? new URLSearchParams(window.location.search).get("prototype")
  : null;

if (prototype === "away-day") {
  void import("./prototype/away-day").then((module) => module.startAwayDayPrototype());
} else {
  startApp();
}
