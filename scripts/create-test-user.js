
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ALLOWED_ROLES = [
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

async function readHiddenPassword(prompt) {
  if (!input.isTTY) {
    throw new Error(
      "Run this script in a terminal that supports hidden password input."
    );
  }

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
  const rl = createInterface({ input, output });

  let name;
  let email;
  let role;

  try {
    console.log("\nAM LOGISTICS - CREATE EMPLOYEE ACCOUNT");
    console.log("--------------------------------------");
    console.log("1. Operations & Pricing Specialist");
    console.log("2. Sales Executive");

    const roleChoice = (
      await rl.question("\nSelect employee role (1 or 2): ")
    ).trim();

    if (roleChoice === "1") {
      role = "OPERATIONS_SPECIALIST";
    } else if (roleChoice === "2") {
      role = "SALES_EXECUTIVE";
    } else {
      throw new Error("Invalid role selection.");
    }

    name = (await rl.question("Employee full name: ")).trim();
    email = (
      await rl.question("Employee email: ")
    ).trim().toLowerCase();
  } finally {
    rl.close();
  }

  const password = await readHiddenPassword(
    "Temporary password (hidden): "
  );

  if (!name || !email || password.length < 12 || password.length > 128) {
    throw new Error(
      "Name and email are required. Password must be between 12 and 128 characters."
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }

  if (!ALLOWED_ROLES.includes(role)) {
    throw new Error("Invalid employee role.");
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

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        isActive: true,
        mustChangePassword: true,
        sessionVersion: 0,
        passwordChangedAt: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        sessionVersion: true,
      },
    });

    console.log("\nEMPLOYEE ACCOUNT CREATED SUCCESSFULLY");
    console.log("--------------------------------------");
    console.log(user);
    console.log("\nThe account is active.");
    console.log("The password was stored as a bcrypt hash.");
    console.log("A password change is required at first login.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nUser creation failed:", error.message);
  process.exitCode = 1;
});
