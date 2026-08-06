"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useState } from "react";
import { getSession } from "@/lib/supabase-auth";

type UserRole = "admin" | "analista" | "respondente";

interface UserRow {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export default function SettingsPage() {
  const [config, setConfig] = useState({
    hourlyRateArea: "45",
    hourlyRateDev: "120",
    hoursToBuiltRobot: "160",
    workingHoursPerMonth: "176",
  });
  const [sessionRole, setSessionRole] = useState<UserRole | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await fetch("/api/users", { credentials: "include" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Falha ao carregar usuários");
      }
      setUsers((await res.json()) as UserRow[]);
    } catch (e) {
      setUsersError(e instanceof Error ? e.message : "Erro desconhecido");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    getSession().then((session) => {
      const role = session?.role ?? null;
      setSessionRole(role ?? null);
      if (role === "admin") {
        void loadUsers();
      }
    });
  }, [loadUsers]);

  async function handleRoleChange(userId: string, role: UserRole) {
    const res = await fetch("/api/users", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      alert(body?.error ?? "Falha ao atualizar papel");
      return;
    }
    await loadUsers();
  }

  function handleSave() {
    localStorage.setItem("roi_config", JSON.stringify(config));
    alert("Configurações salvas com sucesso.");
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight gradient-text">Configurações</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Parâmetros para cálculo de ROI e FTE
        </p>
      </div>

      {sessionRole === "admin" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Usuários</CardTitle>
            <CardDescription>
              Gerencie papéis de acesso (admin, analista, respondente)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {usersLoading && (
              <p className="text-sm text-muted-foreground">Carregando usuários…</p>
            )}
            {usersError && (
              <p className="text-sm text-destructive">{usersError}</p>
            )}
            {!usersLoading && !usersError && users.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">E-mail</th>
                      <th className="py-2 font-medium">Papel</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b last:border-0">
                        <td className="py-2 pr-4">{user.email}</td>
                        <td className="py-2">
                          <select
                            className="rounded-md border bg-background px-2 py-1 text-sm"
                            value={user.role}
                            onChange={(e) =>
                              void handleRoleChange(
                                user.id,
                                e.target.value as UserRole
                              )
                            }
                          >
                            <option value="admin">admin</option>
                            <option value="analista">analista</option>
                            <option value="respondente">respondente</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parâmetros de ROI</CardTitle>
          <CardDescription>
            Valores usados nas fórmulas de retorno sobre investimento
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Valor/hora da área (R$)</Label>
              <Input
                type="number"
                value={config.hourlyRateArea}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    hourlyRateArea: (e.target as HTMLInputElement).value,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Custo médio por hora dos profissionais da área mapeada
              </p>
            </div>
            <div className="space-y-2">
              <Label>Valor/hora desenvolvimento (R$)</Label>
              <Input
                type="number"
                value={config.hourlyRateDev}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    hourlyRateDev: (e.target as HTMLInputElement).value,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Custo médio por hora para desenvolver automação
              </p>
            </div>
            <div className="space-y-2">
              <Label>Horas para construir robô</Label>
              <Input
                type="number"
                value={config.hoursToBuiltRobot}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    hoursToBuiltRobot: (e.target as HTMLInputElement).value,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Estimativa média de horas de desenvolvimento
              </p>
            </div>
            <div className="space-y-2">
              <Label>Horas úteis/mês</Label>
              <Input
                type="number"
                value={config.workingHoursPerMonth}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    workingHoursPerMonth: (e.target as HTMLInputElement).value,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Horas úteis trabalhadas por mês
              </p>
            </div>
          </div>

          <Button onClick={handleSave}>Salvar Configurações</Button>
        </CardContent>
      </Card>
    </div>
  );
}
