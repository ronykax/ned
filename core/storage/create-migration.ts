import { umzug } from "./umzug.ts";

await umzug.create({ name: `${crypto.randomUUID().slice(0, 8)}.ts` });
