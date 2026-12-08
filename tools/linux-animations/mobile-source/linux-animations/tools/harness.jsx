import React from "react";
import { createRoot } from "react-dom/client";
import StepAnimation from "./StepAnimation";
import data from "./linux-animations.json";
import mdata from "./linux-animations.mobile.json";
const subs = data.modules.flatMap((m) => m.subtopics);
const msubs = Object.fromEntries(mdata.modules.flatMap((m) => m.subtopics).map((s) => [s.id, s]));
window.__subs = subs.map((s) => s.id);
function App() {
  const [id, setId] = React.useState(subs[0].id);
  const [w, setW] = React.useState(1100);
  window.__setId = setId; window.__setW = setW;
  const s = subs.find((x) => x.id === id);
  return <div style={{ width: w, margin: 0 }}><StepAnimation animation={s} mobileAnimation={msubs[id]} autoPlay={false} /></div>;
}
createRoot(document.getElementById("root")).render(<App />);
