// Deletes the local SQLite database; it is recreated with fresh demo data
// (dates relative to today) on the next request. Stop the server first.
import fs from "node:fs";
import path from "node:path";

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "anis.db");

try {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(dbPath + suffix, { force: true });
  console.log(`Base supprimée : ${dbPath}\nElle sera recréée avec les données de démonstration au prochain démarrage.`);
} catch (error) {
  if (error.code === "EBUSY" || error.code === "EPERM") {
    console.error("La base est utilisée par le serveur. Arrêtez-le (Ctrl+C), puis relancez « npm run db:reset ».");
    process.exit(1);
  }
  throw error;
}
