import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

const portal = (process.argv[2] || "CUSTOMER").toUpperCase();
const port = process.argv[3] || (portal === "PARTNER" ? "3001" : portal === "ADMIN" ? "3002" : "3000");

const child = spawn(process.execPath, [nextBin, "dev", "--port", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    FIXHUB_PORTAL: portal,
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
