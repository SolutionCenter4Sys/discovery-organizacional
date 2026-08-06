"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemedSelect } from "@/components/ui/themed-select";
import { Loader2, Pencil } from "lucide-react";
import { getCampaigns, updateProcess } from "@/lib/supabase-queries";
import type { Campaign, Process } from "@/types";

interface ProcessMetadataEditorProps {
  process: Process;
  onUpdated: (process: Process) => void;
}

export function ProcessMetadataEditor({
  process,
  onUpdated,
}: ProcessMetadataEditorProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [name, setName] = useState(process.process_name);
  const [campaignId, setCampaignId] = useState(process.campaign_id ?? "");

  function openEditor() {
    setName(process.process_name);
    setCampaignId(process.campaign_id ?? "");
    setError(null);
    setOpen(true);
    void getCampaigns().then(setCampaigns).catch(console.error);
  }

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Informe o nome do processo.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const selected = campaigns.find((c) => c.id === campaignId);
      const updated = await updateProcess(process.id, {
        process_name: trimmed,
        campaign_id: campaignId || null,
        area_name: selected?.name ?? "",
      });
      onUpdated(updated);
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        title="Editar nome e área"
        onClick={openEditor}
      >
        <Pencil className="h-4 w-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar processo</DialogTitle>
            <DialogDescription>
              Altere o nome e a área (campanha) deste processo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="process-name">Nome do processo</Label>
              <Input
                id="process-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Conciliação fiscal"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="process-area">Área</Label>
              <ThemedSelect
                id="process-area"
                value={campaignId}
                onValueChange={setCampaignId}
                options={[
                  { value: "", label: "Sem área definida" },
                  ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            {error && <p className="text-sm text-foursys-danger">{error}</p>}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void handleSave()} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
