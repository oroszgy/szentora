import "./styles.css";
import { registerSW } from "virtual:pwa-register";
import { startApp } from "./app";

registerSW({ immediate: true });
startApp();
