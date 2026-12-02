import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Gestión documental | Davofrío',
  description: 'Gestión de tickets técnicos, facturas y albaranes de compra de Davofrío',
};
export default function FacturasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
