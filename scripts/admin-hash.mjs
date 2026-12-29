import { randomBytes, scryptSync } from "node:crypto";

const password = process.argv[2] || "";
if (password.length < 12) {
  console.error("Pasá una contraseña de al menos 12 caracteres. No la subas a GitHub ni la pegues en un chat.");
  process.exit(1);
}
const salt = randomBytes(16).toString("base64url");
const hash = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 }).toString("base64url");
console.log(`ADMIN_PASSWORD_HASH=scrypt$16384$8$1$${salt}$${hash}`);
console.log(`ADMIN_SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
