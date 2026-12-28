
"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Anchor, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

 
async function handleSubmit(e) {
  e.preventDefault();
  setError("");
  setLoading(true);

  try {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error || !result?.ok) {
      setError("Invalid email or password.");
      return;
    }

    // Retrieve the authenticated user's session.
    const response = await fetch("/api/auth/session", {
      method: "GET",
      cache: "no-store",
    });

    if (!response.ok) {
      setError("Unable to verify your account. Please try again.");
      return;
    }

    const session = await response.json();

    if (!session?.user) {
      setError("Your session could not be verified. Please sign in again.");
      return;
    }

    if (session.user.mustChangePassword) {
      router.replace("/change-password");
    } else {
      router.replace("/");
    }

    router.refresh();
  } catch (error) {
    console.error("Login error:", error);
    setError("Unable to sign in. Please try again.");
  } finally {
    setLoading(false);
  }
}


  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f5f7fa] px-5 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#062f5b] text-white">
            <Anchor size={32} />
          </div>

          <h1 className="text-2xl font-bold text-[#062f5b]">
            AM Logistics
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Global Freight Solutions You Can Rely On
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">
            Welcome Back
          </h2>

          <p className="mt-1 mb-7 text-sm text-gray-500">
            Sign in to access your operations portal.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  autoComplete="username"
                  className="w-full rounded-lg border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#062f5b] focus:ring-2 focus:ring-[#062f5b]/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Password
              </label>

              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-gray-200 py-3 pl-10 pr-12 text-sm outline-none transition focus:border-[#062f5b] focus:ring-2 focus:ring-[#062f5b]/10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#062f5b] py-3 font-semibold text-white transition hover:bg-[#084477] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 size={18} className="animate-spin" />}
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          AM Logistics Internal Operations Portal
        </p>
      </div>
    </main>
  );
}
