"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { AlertBanner, Button, Card, Input } from "@/components/ui/primitives";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ephemeralNotice, setEphemeralNotice] = useState(false);

  useEffect(() => {
    fetch("/api/config/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.database?.ephemeralServerless) {
          setEphemeralNotice(true);
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      window.location.assign("/dashboard");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-grid-pattern">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <Link href="/" className="inline-flex items-center gap-2 font-bold text-lg">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            INTERVIEWIQ
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted">Sign in to continue your interview preparation.</p>
        </div>

        {ephemeralNotice && (
          <AlertBanner
            tone="info"
            message="Temporary serverless database is active (no cloud DATABASE_URL set in Vercel). If you haven't created an account on this deployment yet, click Create an account below."
          />
        )}

        {error && <AlertBanner tone="error" message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Email Address</label>
            <Input
              type="email"
              required
              placeholder="candidate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Password</label>
            <Input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"} <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="text-center text-xs text-muted">
          New to INTERVIEWIQ?{" "}
          <Link href="/register" className="text-indigo-400 hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
