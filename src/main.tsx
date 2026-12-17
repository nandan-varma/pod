import "@fontsource-variable/geist"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./globals.css"

const root = document.getElementById("root")
if (!root) throw new Error("missing root element")
createRoot(root).render(<App />)
