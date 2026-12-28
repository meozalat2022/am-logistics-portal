
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "AM Logistics",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },

      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email.trim().toLowerCase();

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.isActive) {
          return null;
        }

        const passwordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!passwordValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
  },

  callbacks: {
    async jwt({ token, user }) {
      // Initial login
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
        token.mustChangePassword = user.mustChangePassword;
        token.accountValid = true;
      }

      if (!token.id) {
        token.accountValid = false;
        return token;
      }

      // Validate the account against the database.
      const currentUser = await prisma.user.findUnique({
        where: { id: token.id },
        select: {
          id: true,
          role: true,
          isActive: true,
          sessionVersion: true,
          mustChangePassword: true,
        },
      });

      if (
        !currentUser ||
        !currentUser.isActive ||
        currentUser.sessionVersion !== token.sessionVersion
      ) {
        token.accountValid = false;
        return token;
      }

      token.role = currentUser.role;
      token.mustChangePassword = currentUser.mustChangePassword;
      token.accountValid = true;

      return token;
    },

   
async session({ session, token }) {
  if (token.accountValid !== true) {
    session.user = null;
    return session;
  }

  session.user = {
    ...session.user,
    id: token.id,
    role: token.role,
    mustChangePassword: token.mustChangePassword,
  };

  return session;
},

  },

  pages: {
    signIn: "/login",
  },

  secret: process.env.NEXTAUTH_SECRET,
};
