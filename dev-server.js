import app from "./lib/app.js";

const port = Number(process.env.PORT) || 3001;

const server = app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});

server.on("error", (error) => {
  console.error("API server error:", error);
  process.exitCode = 1;
});
