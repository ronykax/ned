import { storage } from "./index.ts";
import { migrations } from "./migrations.ts";

for (const migration of migrations) {
  console.log(`Running ${migration.name}`);
  // biome-ignore lint/performance/noAwaitInLoops: each migration expects the layout the one before it leaves.
  await migration.up(storage);
}
