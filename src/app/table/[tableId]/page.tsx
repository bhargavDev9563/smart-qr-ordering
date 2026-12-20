import { CustomerApp } from "@/components/customer/customer-app";

export default function TableMenuPage({
  params,
}: {
  params: { tableId: string };
}) {
  const parsed = Number.parseInt(params.tableId, 10);
  const tableNumber = Number.isFinite(parsed) && parsed >= 1 && parsed <= 99 ? parsed : 1;

  return <CustomerApp tableNumber={tableNumber} />;
}
