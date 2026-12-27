import "../config/env";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function createAdmin() {
  const email = required("ADMIN_EMAIL").toLowerCase();
  const password = required("ADMIN_PASSWORD");
  const name = required("ADMIN_NAME");

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: "admin"
    },
    create: {
      email,
      name,
      passwordHash,
      role: "admin"
    }
  });

  console.log(`Admin account is ready for ${email}`);
}

createAdmin()
  .catch((error) => {
    console.error("Admin account creation failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
