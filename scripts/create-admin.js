
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline";

async function readHiddenPassword(prompt) {
  output.write(prompt);
  input.setRawMode(true);
  input.resume();

  let password = "";

  try {
    for await (const char of input) {
      const key = char.toString();

      if (key === "\r" || key === "\n") {
        output.write("\n");
        break;
      }

      if (key === "\u0003") {
        throw new Error("Operation cancelled.");
      }

      if (key === "\u007f" || key === "\b") {
        password = password.slice(0, -1);
      } else {
        password += key;
      }
    }
  } finally {
    input.setRawMode(false);
    input.pause();
  }

  return password;
}

async function main() {
  const rl = readline.createInterface({ input, output });

  const name = (await rl.question("Admin full name: ")).trim();
  const email = (await rl.question("Admin email: ")).trim().toLowerCase();

  rl.close();

  const password = await readHiddenPassword("Admin password (hidden): ");

  if (!name || !email || password.length < 12) {
    throw new Error(
      "Name and email are required. Password must be at least 12 characters."
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error("A user with this email already exists.");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const admin = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "SUPER_ADMIN",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    console.log("\nSuper Admin created successfully:");
    console.log(admin);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nAdmin creation failed:", error.message);
  process.exitCode = 1;
});
