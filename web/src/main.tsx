import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import "./scene/bridge";                         // must load before components subscribe to the store
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
