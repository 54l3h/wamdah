import { env, assertRequiredEnv } from "./src/config/env";
import express from "express";
import bootstrap from "./src/app.controller";

const app = express();

async function main() {
  assertRequiredEnv();
  await bootstrap(app, express);

  app.listen(env.port, () => {
    console.info(`Server is running on port ${env.port}`);
  });
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
