import { pool } from "../src/db";
import { fillDemo } from "../src/server/demo";

fillDemo().then(() => console.log("Demoprofiel is gevuld."), (e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
