import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle,
  CircleNotch,
  CurrencyCircleDollar,
  Scales,
  ShieldCheck,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { formatRupiah } from "../../data/warungSeed";
import type { BuktiAngka } from "../../lib/contracts/kontrak";
import type {
  SaranPenyesuaian,
  StatusSaran,
} from "../../lib/contracts/kontrak-evaluasi";

function formatNilaiSaran(nilai: number, satuan: "PORSI" | "RUPIAH"): string {
  if (satuan === "RUPIAH") return formatRupiah(nilai);
  return `${nilai} porsi`;
}

function formatBuktiNilai(bukti: BuktiAngka): string {
  switch (bukti.satuan) {
    case "RUPIAH":
      return formatRupiah(bukti.nilai);
    case "PERSEN":
      return `${bukti.nilai}%`;
    case "PORSI":
      return `${bukti.nilai} porsi`;
    case "KG":
      return `${bukti.nilai} kg`;
    case "LITER":
      return `${bukti.nilai} L`;
    case "PCS":
      return `${bukti.nilai} pcs`;
    default:
      return String(bukti.nilai);
  }
}

function getStatusBadge(status: StatusSaran): {
  label: string;
  className: string;
} {
  switch (status) {
    case "DITERAPKAN":
      return {
        label: "Diterapkan",
        className: "border-mint-ink bg-spring-mint text-mint-ink",
      };
    case "MENUNGGU_APPROVAL":
      return {
        label: "Menunggu Approval Pemilik",
        className: "border-mint-ink bg-mint-ink text-mint-on-dark",
      };
    case "DIABAIKAN":
      return {
        label: "Diabaikan",
        className: "border-mint-outline bg-mint-subtle text-mint-muted",
      };
    case "DITOLAK":
      return {
        label: "Ditolak Pemilik",
        className: "border-danger bg-danger-soft text-danger",
      };
    case "KEDALUWARSA":
      return {
        label: "Kedaluwarsa",
        className: "border-mint-outline bg-mint-subtle text-mint-muted",
      };
    default:
      return {
        label: "Siap Diterapkan",
        className: "border-mint-ink bg-mint-canvas text-mint-ink",
      };
  }
}

export interface SaranCardsProps {
  saranList: SaranPenyesuaian[];
  busySaranId: string | null;
  onTerapkan: (saranId: string) => void;
  onAbaikan: (saranId: string) => void;
}

export function SaranCards({
  saranList,
  busySaranId,
  onTerapkan,
  onAbaikan,
}: SaranCardsProps) {
  if (saranList.length === 0) {
    return (
      <div className="rounded-[24px] border border-mint-outline bg-mint-card p-5 text-[14px] text-mint-muted">
        Belum ada saran penyesuaian porsi atau harga pada evaluasi ini.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {saranList.map((saran) => {
        const isHarga = saran.jenis === "HARGA";
        const nilaiLama = Number(saran.nilaiLama) || 0;
        const nilaiBaru = Number(saran.nilaiBaru) || 0;
        const delta = nilaiBaru - nilaiLama;
        const deltaPrefix = delta > 0 ? "+" : "";
        const statusInfo = getStatusBadge(saran.status);
        const isBusy = busySaranId === saran.id;
        const dasarList = Array.isArray(saran.dasar) ? saran.dasar : [];
        const peringatanList = Array.isArray(saran.peringatan)
          ? saran.peringatan
          : [];

        return (
          <article
            key={saran.id}
            className="dash-fade flex flex-col justify-between gap-4 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-5 shadow-[0_4px_20px_rgba(0,0,0,0.035)]"
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-ink bg-mint-canvas px-2.5 py-0.5 text-[12px] font-bold text-mint-ink">
                    {isHarga ? (
                      <CurrencyCircleDollar
                        size={14}
                        weight="bold"
                        aria-hidden="true"
                      />
                    ) : (
                      <Scales size={14} weight="bold" aria-hidden="true" />
                    )}
                    <span>
                      {isHarga ? "Saran Harga (R2 Approval)" : "Saran Porsi (Kuantitas)"}
                    </span>
                  </span>

                  {isHarga && saran.kekuatan && (
                    <span className="rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                      Sinyal {saran.kekuatan === "KUAT" ? "Kuat" : "Sedang"}
                    </span>
                  )}
                </div>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.className}`}
                >
                  {statusInfo.label}
                </span>
              </div>

              <div>
                <h3 className="font-display text-[20px] font-bold leading-tight text-mint-ink">
                  {saran.namaMenu}
                </h3>
                <div className="mt-2 flex flex-wrap items-baseline gap-2 rounded-[16px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5">
                  <span className="text-[14px] font-semibold text-mint-muted line-through">
                    {formatNilaiSaran(nilaiLama, saran.satuan)}
                  </span>
                  <ArrowRight
                    size={14}
                    weight="bold"
                    aria-hidden="true"
                    className="text-mint-ink"
                  />
                  <span className="font-display text-[22px] font-bold text-mint-ink">
                    {formatNilaiSaran(nilaiBaru, saran.satuan)}
                  </span>
                  <span className="ml-auto rounded-full bg-mint-card px-2.5 py-0.5 text-[12px] font-bold text-mint-ink">
                    {deltaPrefix}
                    {saran.satuan === "RUPIAH"
                      ? formatRupiah(delta)
                      : `${delta} porsi`}
                  </span>
                </div>
              </div>

              <p className="text-[14px] leading-relaxed text-mint-ink">
                {saran.alasan}
              </p>

              {dasarList.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-bold text-mint-muted">
                    Bukti angka deterministik
                  </span>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {dasarList.map((bukti, idx) => (
                      <div
                        key={`${saran.id}-bukti-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-[12px] border border-mint-outline bg-mint-card px-3 py-2 text-[12px]"
                      >
                        <span className="truncate font-medium text-mint-muted">
                          {bukti.label}
                        </span>
                        <span className="shrink-0 font-bold text-mint-ink">
                          {formatBuktiNilai(bukti)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {peringatanList.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {peringatanList.map((warn, idx) => (
                    <li
                      key={`${saran.id}-warn-${idx}`}
                      className="flex items-start gap-2 rounded-[12px] border border-mint-outline bg-mint-canvas px-3 py-2 text-[12px] font-medium text-mint-ink"
                    >
                      <WarningCircle
                        size={15}
                        weight="bold"
                        aria-hidden="true"
                        className="mt-0.5 shrink-0"
                      />
                      <span>{warn}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline pt-3.5">
              {isHarga ? (
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-mint-muted">
                    <ShieldCheck size={15} weight="bold" aria-hidden="true" />
                    <span>
                      {saran.approvalId
                        ? `ID Approval: ${saran.approvalId.slice(0, 14)}`
                        : "Masuk antrean Approval Pemilik"}
                    </span>
                  </span>
                  <Link
                    to="/dashboard"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark transition-colors hover:bg-mint-ink-hover"
                  >
                    <span>Tinjau di Approval Center</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </Link>
                </div>
              ) : saran.status === "DRAF" ? (
                <div className="flex w-full flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onTerapkan(saran.id)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[36px] border border-mint-ink bg-spring-mint px-4 text-[13px] font-bold text-mint-ink transition-colors hover:bg-spring-mint-hover disabled:opacity-60"
                  >
                    {isBusy ? (
                      <CircleNotch
                        size={16}
                        weight="bold"
                        aria-hidden="true"
                        className="animate-spin"
                      />
                    ) : (
                      <CheckCircle size={16} weight="bold" aria-hidden="true" />
                    )}
                    <span>Terapkan ke Target Besok</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAbaikan(saran.id)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-subtle px-4 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-60"
                  >
                    <XCircle size={16} weight="bold" aria-hidden="true" />
                    <span>Abaikan</span>
                  </button>
                </div>
              ) : (
                <span className="text-[12px] font-semibold text-mint-muted">
                  Keputusan tersimpan ({statusInfo.label}).
                </span>
              )}
            </footer>
          </article>
        );
      })}
    </div>
  );
}
