import type { LucideIcon } from "lucide-react";
import {
  Boxes,
  Cloud,
  Cpu,
  Database,
  FileSpreadsheet,
  FileText,
  Globe,
  HardDrive,
  Layers,
  Mail,
  Monitor,
  Network,
  Package,
  Phone,
  Server,
  Settings,
  Shield,
  ShoppingCart,
  Smartphone,
  Table,
  Users,
  Wallet,
  Workflow,
  Wrench,
  Zap,
  Building2,
  CreditCard,
  Truck,
} from "lucide-react";
import {
  CATALOG_ICON_KEYS,
  type CatalogIconKey,
} from "./catalog-icon-keys";

export { CATALOG_ICON_KEYS, type CatalogIconKey };

const ICON_MAP: Record<CatalogIconKey, LucideIcon> = {
  Database,
  Cloud,
  Server,
  FileSpreadsheet,
  Mail,
  Globe,
  Cpu,
  HardDrive,
  Workflow,
  Boxes,
  Monitor,
  Network,
  Package,
  Settings,
  Shield,
  Users,
  FileText,
  Table,
  Smartphone,
  Phone,
  ShoppingCart,
  Wallet,
  CreditCard,
  Truck,
  Building2,
  Layers,
  Wrench,
  Zap,
};

/** D-13: fallback Database para icon_key desconhecido. */
export function resolveCatalogIcon(key: string): LucideIcon {
  if (key in ICON_MAP) {
    return ICON_MAP[key as CatalogIconKey];
  }
  return Database;
}
