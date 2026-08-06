"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CatalogAreasTab } from "@/components/catalog/catalog-areas-tab";
import { CatalogSystemsTab } from "@/components/catalog/catalog-systems-tab";
import { CatalogResponsiblesTab } from "@/components/catalog/catalog-responsibles-tab";
import { CatalogServicesTab } from "@/components/catalog/catalog-services-tab";

export default function CatalogPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foursys-text">Catálogo</h1>
        <p className="text-sm text-foursys-text-muted mt-1">
          Governança de serviços, áreas, sistemas e responsáveis da organização.
        </p>
      </div>

      <Tabs defaultValue="services">
        <TabsList>
          <TabsTrigger value="services">Serviços</TabsTrigger>
          <TabsTrigger value="systems">Sistemas</TabsTrigger>
          <TabsTrigger value="areas">Áreas</TabsTrigger>
          <TabsTrigger value="responsibles">Responsáveis</TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="mt-4">
          <CatalogServicesTab />
        </TabsContent>

        <TabsContent value="systems" className="mt-4">
          <CatalogSystemsTab />
        </TabsContent>

        <TabsContent value="areas" className="mt-4">
          <CatalogAreasTab />
        </TabsContent>

        <TabsContent value="responsibles" className="mt-4">
          <CatalogResponsiblesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
