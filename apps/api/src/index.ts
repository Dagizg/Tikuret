import { config } from "dotenv";
config({ override: true });
import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { assertAuthSecrets } from "./middleware/auth.js";

assertAuthSecrets();

const port = Number(process.env.PORT ?? 4000);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Tikuret API listening on http://localhost:${info.port}`);
});
