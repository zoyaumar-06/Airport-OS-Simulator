import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

// Step 2 smoke test: fetch /state from the C++ server through the Vite proxy.
function App() {
  const [text, setText] = useState("loading...");
  useEffect(() => {
    fetch("/state")
      .then((r) => r.text())
      .then(setText)
      .catch((e) => setText("ERROR: " + e));
  }, []);
  return <pre style={{ padding: 20 }}>AirportOS web test{"\n"}/state = {text}</pre>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
