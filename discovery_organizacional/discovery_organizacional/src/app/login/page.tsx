"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signIn, signUp, getSession } from "@/lib/supabase-auth";
import { Loader2 } from "lucide-react";
import { FoursysLogo } from "@/components/brand/foursys-logo";
import { AmbientBackground } from "@/components/layout/ambient-background";

function LoginForm() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? undefined;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const redirectAfterAuth = nextPath || "/dashboard";

  useEffect(() => {
    getSession().then((session) => {
      if (session) {
        window.location.assign(redirectAfterAuth);
      }
    });
  }, [redirectAfterAuth]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        await signUp(email, password, nextPath);
      } else {
        await signIn(email, password, nextPath);
      }
      window.location.assign(redirectAfterAuth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na autenticação.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex items-center justify-center min-h-screen bg-foursys-bg overflow-hidden">
      <AmbientBackground variant="login" />

      <Card className="relative z-10 w-full max-w-sm mx-4 glass animate-fade-in-up">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center mb-3">
            <FoursysLogo variant="full" theme="dark" size="lg" />
          </div>
          <CardTitle className="text-xl gradient-text">
            Discovery Organizacional
          </CardTitle>
          <CardDescription className="text-foursys-text-muted">
            {isSignUp ? "Criar nova conta" : "Acesse o sistema"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foursys-text-muted">
                E-mail
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail((e.target as HTMLInputElement).value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-foursys-text-muted">
                Senha
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) =>
                  setPassword((e.target as HTMLInputElement).value)
                }
                required
              />
            </div>

            {error && (
              <div className="rounded-lg border border-foursys-danger/30 bg-foursys-danger/10 p-3 text-sm text-foursys-danger">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="accent"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isSignUp ? (
                "Criar Conta"
              ) : (
                "Entrar"
              )}
            </Button>

            <Button
              type="button"
              variant="link"
              className="w-full text-sm text-foursys-text-muted hover:text-foursys-accent"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
              }}
            >
              {isSignUp
                ? "Já tem conta? Fazer login"
                : "Não tem conta? Criar agora"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs text-foursys-text-dim">
        Foursys · Orchestra · Governança de Automações
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-foursys-accent" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
