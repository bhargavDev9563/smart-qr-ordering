"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, ExternalLink, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getAppOrigin } from "@/lib/utils";
import type { RestaurantTable } from "@/types/database";

export function TableQrManager({
  tables,
  restaurantName,
}: {
  tables: RestaurantTable[];
  restaurantName: string;
}) {
  const [origin, setOrigin] = useState("http://localhost:3000");
  const [qrMap, setQrMap] = useState<Record<number, string>>({});

  useEffect(() => {
    setOrigin(getAppOrigin());
  }, []);

  useEffect(() => {
    let active = true;
    async function generateAll() {
      const next: Record<number, string> = {};
      for (const tbl of tables) {
        const tablePath =
          tbl.qr_code?.startsWith("/table/")
            ? tbl.qr_code
            : `/table/${tbl.table_number}`;
        const url = tbl.qr_code?.startsWith("http")
          ? tbl.qr_code
          : `${origin}${tablePath}`;
        try {
          next[tbl.table_number] = await QRCode.toDataURL(url, {
            width: 320,
            margin: 2,
            color: { dark: "#0A0A0D", light: "#FFFFFF" },
          });
        } catch {
          // ignore
        }
      }
      if (active) setQrMap(next);
    }
    if (tables.length > 0) void generateAll();
    return () => {
      active = false;
    };
  }, [tables, origin]);

  async function downloadTablePng(tableNumber: number) {
    const table = tables.find((item) => item.table_number === tableNumber);
    const tablePath =
      table?.qr_code?.startsWith("/table/")
        ? table.qr_code
        : `/table/${tableNumber}`;
    const url = table?.qr_code?.startsWith("http")
      ? table.qr_code
      : `${origin}${tablePath}`;
    try {
      const qrDataUrl = await QRCode.toDataURL(url, {
        width: 520,
        margin: 2,
        color: { dark: "#0A0A0D", light: "#FFFFFF" },
      });

      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 900;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Branded dark poster background
      ctx.fillStyle = "#0A0A0D";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Saffron border frame
      ctx.strokeStyle = "#FF6B2B";
      ctx.lineWidth = 10;
      ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

      // Restaurant name
      ctx.fillStyle = "#FF6B2B";
      ctx.font = "bold 36px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(restaurantName, canvas.width / 2, 108);

      ctx.fillStyle = "#A1A1AA";
      ctx.font = "22px sans-serif";
      ctx.fillText("Vadodara, Gujarat - Digital Menu", canvas.width / 2, 148);

      // White card behind QR
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(100, 190, 520, 520);

      const img = new Image;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, 100, 190, 520, 520);

      // Table label
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 54px sans-serif";
      ctx.fillText(`TABLE ${tableNumber}`, canvas.width / 2, 785);

      ctx.fillStyle = "#FF6B2B";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText("SCAN TO ORDER", canvas.width / 2, 832);

      const link = document.createElement("a");
      link.download = `shree-krishna-table-${tableNumber}-qr.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success(`Downloaded Table ${tableNumber} QR PNG`);
    } catch (err) {
      console.error(err);
      toast.error("Could not generate QR PNG");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Table Management & QR Codes ( QR )
          </h2>
          <p className="text-xs text-zinc-400">
            Base URL: <span className="text-zinc-200">{origin}</span> - Print-ready
            PNG standees for all 12 tables
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((t) => (
          <div
            key={t.id}
            className="flex flex-col items-center rounded-2xl border border-border bg-surface p-4 text-center"
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-base font-extrabold text-white">
                Table {t.table_number}
              </span>
              <Badge
                variant={
                  t.status === "free"
                    ? "success"
                    : t.status === "bill_pending"
                      ? "warning"
                      : "danger"
                }
              >
                {t.status.replace("_", " ")}
              </Badge>
            </div>

            <div className="my-4 flex h-44 w-44 items-center justify-center rounded-2xl bg-white p-2 shadow-inner">
              {qrMap[t.table_number] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrMap[t.table_number]}
                  alt={`QR Code for Table ${t.table_number}`}
                  className="h-full w-full"
                />
              ) : (
                <QrCode className="h-12 w-12 text-zinc-400 animate-pulse" />
              )}
            </div>

            <p className="mb-3 truncate w-full text-[11px] text-zinc-400">
              {origin}/table/{t.table_number}
            </p>

            <div className="flex w-full gap-2">
              <Button
                size="sm"
                className="flex-1"
                onClick={() => downloadTablePng(t.table_number)}
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </Button>
              <Link
                href={`/table/${t.table_number}`}
                target="_blank"
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-surface-elevated px-3 text-xs font-semibold text-zinc-200 hover:border-saffron hover:text-saffron"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
