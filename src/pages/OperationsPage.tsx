import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowsClockwise,
  CheckCircle,
  CircleNotch,
  ClipboardText,
  Database,
  GearSix,
  Lock,
  Package,
  PencilSimple,
  ShieldCheck,
  SignIn,
  SquaresFour,
  Trash,
  Truck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import {
  auditApi,
  authApi,
  bahanApi,
  evaluasiApi,
  hargaApi,
  hppApi,
  kontenMenuApi,
  menuApi,
  menuHarianApi,
  pengaturanApi,
  pesananApi,
  restockApi,
  stokApi,
  supplierApi,
  type AuditLogDto,
  type BaseUnit,
  type HppSnapshotDto,
  type KontenKanal,
  type KontenMenuDto,
  type MutasiTipe,
  type RestockCalcResponse,
} from "../lib/siamuApi";
import {
  daysUntilExpiry,
  extractArray,
  getTodayJakartaIso,
} from "../lib/siamuAdapters";
import {
  WARUNG_PROFILE,
  calculateSupplierTotal,
  formatRupiah,
} from "../data/warungSeed";
import { MenuAiDetailPanel } from "../components/MenuAiDetailPanel";
import { AppSelect } from "../components/AppSelect";
import { AppTooltip, InfoTooltip } from "../components/AppTooltip";
import { BASE_UNITS, UnitSelect } from "../components/UnitSelect";

type OpsTab = "stok" | "menu-harian" | "restock" | "master" | "sistem";

export function OperationsPage() {
  const { user, isAuthenticated, isOwner, logout } = useAuth();
  const {
    loadingLive,
    isInitialLiveLoading,
    warungProfile,
    ingredients,
    recipes,
    suppliers,
    liveDashboard,
    liveBatches,
    liveBahan,
    liveMenus,
    liveSuppliers,
    syncFromBackend,
    setPublishedKonten,
    addIngredient,
    selectSupplierForPo,
    decidePublishGate,
  } = useWarung();

  const isDemoMode = !isAuthenticated;
  const canUseOwnerControls = isDemoMode || isOwner;

  const [activeTab, setActiveTab] = useState<OpsTab>("stok");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Tab 1: Stok Mutasi & Bulk Disposal
  const [mutasiBatchId, setMutasiBatchId] = useState("");
  const [mutasiTipe, setMutasiTipe] = useState<MutasiTipe>("pakai");
  const [mutasiQty, setMutasiQty] = useState("100");
  const [mutasiAlasan, setMutasiAlasan] = useState("");
  const [selectedExpiredIds, setSelectedExpiredIds] = useState<string[]>([]);
  const [confirmBulkDispose, setConfirmBulkDispose] = useState(false);

  // Tab 2: Menu Harian, Realisasi & Konten WA
  const [mhTanggal, setMhTanggal] = useState(() => getTodayJakartaIso());
  const [saranResult, setSaranResult] = useState<
    Array<{ menuId: string; nama: string; targetPorsi: number; skor?: number }>
  >([]);
  const [saranLimbahRp, setSaranLimbahRp] = useState<number | null>(null);
  const [realisasiPorsi, setRealisasiPorsi] = useState<Record<string, string>>(
    {}
  );
  const [allowPartial, setAllowPartial] = useState(false);
  const [kontenKanal, setKontenKanal] = useState<KontenKanal>("wa");
  const [kontenGaya, setKontenGaya] = useState("ramah");
  const [kontenTeks, setKontenTeks] = useState("");
  const [lastKonten, setLastKonten] = useState<KontenMenuDto | null>(null);

  // Tab 3: Restock & PO
  const [restockResult, setRestockResult] =
    useState<RestockCalcResponse | null>(null);
  const [activePoId, setActivePoId] = useState(() => {
    try {
      return window.sessionStorage.getItem("siamu_active_po_id") ?? "";
    } catch {
      return "";
    }
  });
  const [activePoVersion, setActivePoVersion] = useState(() => {
    try {
      const saved = Number(
        window.sessionStorage.getItem("siamu_active_po_version")
      );
      return Number.isFinite(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [confirmCancelPo, setConfirmCancelPo] = useState(false);

  useEffect(() => {
    try {
      if (activePoId) {
        window.sessionStorage.setItem("siamu_active_po_id", activePoId);
        window.sessionStorage.setItem(
          "siamu_active_po_version",
          String(activePoVersion)
        );
      } else {
        window.sessionStorage.removeItem("siamu_active_po_id");
        window.sessionStorage.removeItem("siamu_active_po_version");
      }
    } catch {
      // ignore storage errors
    }
  }, [activePoId, activePoVersion]);
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poBahanId, setPoBahanId] = useState("");
  const [poQty, setPoQty] = useState("5");
  const [poSatuan, setPoSatuan] = useState("kg");
  const [poHarga, setPoHarga] = useState("45000");

  // Tab 4: Master Data (Bahan, Menu+Resep, Supplier) & HPP Snapshots
  const [newBahanNama, setNewBahanNama] = useState("");
  const [newBahanKategori, setNewBahanKategori] = useState("Protein");
  const [newBahanUnit, setNewBahanUnit] = useState<BaseUnit>("gram");
  const [newBahanMin, setNewBahanMin] = useState("1000");
  const [newBahanUmur, setNewBahanUmur] = useState("3");

  const [aliasBahanId, setAliasBahanId] = useState("");
  const [aliasText, setAliasText] = useState("");
  const [konvSatuan, setKonvSatuan] = useState("kg");
  const [konvFaktor, setKonvFaktor] = useState("1000");

  const [newMenuNama, setNewMenuNama] = useState("");
  const [newMenuKategori, setNewMenuKategori] = useState("Lauk Utama");
  const [newMenuHarga, setNewMenuHarga] = useState("16000");
  const [newMenuMargin, setNewMenuMargin] = useState("40");

  const [resepMenuId, setResepMenuId] = useState("");
  const [resepBahanId, setResepBahanId] = useState("");
  const [resepQty, setResepQty] = useState("100");
  const [resepUnit, setResepUnit] = useState<BaseUnit>("gram");
  const [editMenuModalOpen, setEditMenuModalOpen] = useState(false);
  const [confirmDeactivateMenu, setConfirmDeactivateMenu] = useState(false);
  const [editMenuNama, setEditMenuNama] = useState("");
  const [editMenuKategori, setEditMenuKategori] = useState("Lauk Utama");
  const [editMenuHarga, setEditMenuHarga] = useState("");

  const [editBahanModalOpen, setEditBahanModalOpen] = useState(false);
  const [confirmDeactivateBahan, setConfirmDeactivateBahan] = useState(false);
  const [editBahanNama, setEditBahanNama] = useState("");
  const [editBahanKategori, setEditBahanKategori] = useState("Protein");
  const [editBahanMin, setEditBahanMin] = useState("1000");
  const [editBahanUmur, setEditBahanUmur] = useState("3");

  const [editSupModalOpen, setEditSupModalOpen] = useState(false);
  const [confirmDeactivateSup, setConfirmDeactivateSup] = useState(false);
  const [editSupNama, setEditSupNama] = useState("");
  const [editSupWa, setEditSupWa] = useState("");
  const [editSupLead, setEditSupLead] = useState("1");
  const [editSupMinOrder, setEditSupMinOrder] = useState("0");
  const [editSupOngkir, setEditSupOngkir] = useState("0");

  const [newSupNama, setNewSupNama] = useState("");
  const [newSupWa, setNewSupWa] = useState("");
  const [newSupLead, setNewSupLead] = useState("1");
  const [newSupMinOrder, setNewSupMinOrder] = useState("100000");
  const [newSupOngkir, setNewSupOngkir] = useState("10000");

  const [supHargaSupId, setSupHargaSupId] = useState("");
  const [supHargaBahanId, setSupHargaBahanId] = useState("");
  const [supHargaNominal, setSupHargaNominal] = useState("45000");
  const [supHargaKemasan, setSupHargaKemasan] = useState("kg");
  const [supHargaIsiDasar, setSupHargaIsiDasar] = useState("1000");

  const [hppSnapshots, setHppSnapshots] = useState<HppSnapshotDto[]>([]);

  // Tab 5: Pengaturan, Staf, Audit, Health
  const [cfgNamaWarung, setCfgNamaWarung] = useState(() =>
    isDemoMode ? WARUNG_PROFILE.nama : ""
  );
  const [cfgAlamat, setCfgAlamat] = useState(() =>
    isDemoMode ? WARUNG_PROFILE.alamat : ""
  );
  const [cfgJamBuka, setCfgJamBuka] = useState(() =>
    isDemoMode ? WARUNG_PROFILE.jamBuka : ""
  );
  const [cfgZonaWaktu, setCfgZonaWaktu] = useState("Asia/Jakarta");
  const [cfgAmbangHari, setCfgAmbangHari] = useState("3");
  const [cfgExtra, setCfgExtra] = useState<Record<string, unknown>>({});
  const [evalAktif, setEvalAktif] = useState(true);
  const [evalJam, setEvalJam] = useState("20:00");
  const [evalMaksRonde, setEvalMaksRonde] = useState("2");
  const [evalAutoHarga, setEvalAutoHarga] = useState(true);

  // Tab 2: Sub-tab Kartu Kanan (Konten WA & Story | Ubah Harga Menu)
  const [tab2RightSubTab, setTab2RightSubTab] = useState<"konten" | "harga">(
    "konten"
  );
  const [hargaMenuId, setHargaMenuId] = useState("");
  const [hargaBaruInput, setHargaBaruInput] = useState("");
  const [hargaAlasan, setHargaAlasan] = useState("");
  const [activeHargaReqId, setActiveHargaReqId] = useState(() => {
    try {
      return window.sessionStorage.getItem("siamu_active_harga_req_id") ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      if (activeHargaReqId) {
        window.sessionStorage.setItem(
          "siamu_active_harga_req_id",
          activeHargaReqId
        );
      } else {
        window.sessionStorage.removeItem("siamu_active_harga_req_id");
      }
    } catch {
      // ignore storage errors
    }
  }, [activeHargaReqId]);
  const [staffNama, setStaffNama] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPass, setStaffPass] = useState("");
  const [staffPeran, setStaffPeran] = useState<"staf" | "pemilik">("staf");
  const [staffKontak, setStaffKontak] = useState("");
  const [toggleUserId, setToggleUserId] = useState("");
  const [toggleUserAktif, setToggleUserAktif] = useState(true);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [auditFilterAksi, setAuditFilterAksi] = useState("");
  const [auditVerifyMsg, setAuditVerifyMsg] = useState("");

  const clearFeedback = () => {
    setErrorMsg("");
    setSuccessMsg("");
  };

  const runAction = async (fn: () => Promise<void>, okMessage?: string) => {
    clearFeedback();
    setBusy(true);
    try {
      await fn();
      if (okMessage) setSuccessMsg(okMessage);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setCfgNamaWarung(WARUNG_PROFILE.nama);
      setCfgAlamat(WARUNG_PROFILE.alamat);
      setCfgJamBuka(WARUNG_PROFILE.jamBuka);
      setCfgExtra({});
      setAuditLogs([]);
      setHppSnapshots([]);
      return;
    }
    if (activeTab === "master") {
      void hppApi
        .snapshots({ limit: 15 })
        .then((res) => setHppSnapshots(extractArray(res)))
        .catch(() => {});
    }
    if (activeTab === "sistem") {
      void pengaturanApi
        .getAll()
        .then((cfg) => {
          setCfgExtra(cfg);
          const nama =
            typeof cfg.namaWarung === "string"
              ? cfg.namaWarung
              : typeof cfg.nama === "string"
                ? cfg.nama
                : "";
          const alamat =
            typeof cfg.alamat === "string"
              ? cfg.alamat
              : typeof cfg.alamatWarung === "string"
                ? cfg.alamatWarung
                : "";
          const jamBuka = typeof cfg.jamBuka === "string" ? cfg.jamBuka : "";
          setCfgNamaWarung(nama);
          setCfgAlamat(alamat);
          setCfgJamBuka(jamBuka);
          if (typeof cfg.zonaWaktu === "string") setCfgZonaWaktu(cfg.zonaWaktu);
          if (
            typeof cfg.ambangKedaluwarsaHari === "number" ||
            typeof cfg.ambangKedaluwarsaHari === "string"
          ) {
            setCfgAmbangHari(String(cfg.ambangKedaluwarsaHari));
          }
        })
        .catch(() => {});
      void evaluasiApi
        .getPengaturan()
        .then((evCfg) => {
          if (typeof evCfg.aktif === "boolean") setEvalAktif(evCfg.aktif);
          if (typeof evCfg.jamEvaluasiHarian === "string") {
            setEvalJam(evCfg.jamEvaluasiHarian);
          }
          if (typeof evCfg.maksRonde === "number") {
            setEvalMaksRonde(String(evCfg.maksRonde));
          }
          if (typeof evCfg.autoSaranHarga === "boolean") {
            setEvalAutoHarga(evCfg.autoSaranHarga);
          }
        })
        .catch(() => {});
      if (isOwner) {
        void auditApi
          .list({ limit: 30, aksi: auditFilterAksi || undefined })
          .then((res) => setAuditLogs(extractArray(res)))
          .catch(() => {});
      }
    }
  }, [activeTab, isAuthenticated, isOwner, user?.id, auditFilterAksi]);

  // Live mode shows true backend lists (empty if new warung); demo mode uses local seed
  const batchOptions = !isDemoMode
    ? liveBatches
        .filter((b) => (b.qtyTersisa ?? b.qtySisa ?? 0) > 0)
        .map((b) => ({
          id: b.id,
          nama: b.bahanNama ?? b.namaBahan ?? b.bahanId,
          qtyLabel: `${b.qtyTersisa ?? b.qtySisa ?? 0} ${b.satuanDasar ?? "gram"}`,
          expLabel: `${b.tglKedaluwarsa?.slice(0, 10) ?? "-"} (${daysUntilExpiry(b.tglKedaluwarsa)}h)`,
          kritis: daysUntilExpiry(b.tglKedaluwarsa) <= 1,
        }))
    : ingredients
        .filter((i) => i.stok > 0)
        .map((i) => ({
          id: i.id,
          nama: i.nama,
          qtyLabel: `${i.stok} ${i.satuan}`,
          expLabel: `sisa ${i.sisaHari} hari`,
          kritis: i.statusKedaluwarsa === "kritis",
        }));

  const bahanOptions = !isDemoMode
    ? liveBahan.map((b) => ({
        id: b.id,
        nama: b.nama,
        satuan: b.satuanDasar,
        meta: `v${b.version}`,
      }))
    : ingredients.map((i) => ({
        id: i.id,
        nama: i.nama,
        satuan: i.satuan,
        meta: i.kategori,
      }));

  const menuOptions = !isDemoMode
    ? liveMenus.map((m) => ({
        id: m.id,
        nama: m.nama,
        hargaJual: m.hargaJual,
      }))
    : recipes.map((r) => ({
        id: r.id,
        nama: r.nama,
        hargaJual: r.hargaJualSaatIni,
      }));

  const supplierOptions = !isDemoMode
    ? liveSuppliers.map((s) => ({ id: s.id, nama: s.nama }))
    : suppliers.map((s) => ({ id: s.id, nama: s.nama }));

  const dailyMenuItems = !isDemoMode
    ? (liveDashboard?.menuHariIni?.items ?? [])
    : recipes.slice(0, 5).map((r) => ({
        menuId: r.id,
        nama: r.nama,
        hargaJual: r.hargaJualSaatIni,
        targetPorsi: r.porsiTarget,
      }));

  // Isi default teks siaran secara dinamis dari menu harian aktif & profil warung
  useEffect(() => {
    if (kontenTeks.trim()) return;
    if (dailyMenuItems.length === 0) return;
    const summaryMenus = dailyMenuItems
      .slice(0, 3)
      .map((item) => `${item.nama} ${formatRupiah(item.hargaJual)}`)
      .join(", ");
    setKontenTeks(
      `Menu spesial anti-limbah hari ini di ${warungProfile.nama}! ${summaryMenus}, fresh dimasak pagi ini.`
    );
  }, [dailyMenuItems, kontenTeks, warungProfile.nama]);

  /* --- Tab 1 Handlers --- */
  const handleMutasiSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!mutasiBatchId) {
      setErrorMsg("Pilih batch atau bahan stok terlebih dahulu.");
      return;
    }
    if (mutasiTipe === "koreksi" && !mutasiAlasan.trim()) {
      setErrorMsg("Alasan wajib diisi untuk mutasi koreksi stok.");
      return;
    }

    if (isDemoMode) {
      const target = batchOptions.find((b) => b.id === mutasiBatchId);
      setSuccessMsg(
        `Mutasi demo (${mutasiTipe}) untuk ${target?.nama ?? mutasiBatchId} sebanyak ${mutasiQty} berhasil dicatat.`
      );
      setMutasiAlasan("");
      return;
    }

    void runAction(async () => {
      const res = await stokApi.mutasi({
        batchId: mutasiBatchId,
        tipe: mutasiTipe,
        qty: Number(mutasiQty) || 0,
        alasan: mutasiAlasan.trim() || undefined,
      });
      await syncFromBackend();
      setMutasiAlasan("");
      if (res.ownerAlert) {
        setSuccessMsg(
          "Mutasi stok tersimpan. Peringatan Pemilik: nilai mutasi melebihi Rp 100.000."
        );
      } else {
        setSuccessMsg("Mutasi stok berhasil dicatat ke FEFO.");
      }
    });
  };

  const handleBulkDispose = () => {
    clearFeedback();
    if (selectedExpiredIds.length === 0) {
      setErrorMsg("Centang minimal satu batch untuk dibuang.");
      return;
    }
    if (isDemoMode) {
      const count = selectedExpiredIds.length;
      setSelectedExpiredIds([]);
      setSuccessMsg(
        `${count} batch demo ditandai dibuang. Masuk akun untuk menyimpan mutasi ke database live.`
      );
      return;
    }
    void runAction(async () => {
      await stokApi.buangKedaluwarsa({
        batchIds: selectedExpiredIds,
        alasan: "Pembuangan batch kedaluwarsa dari halaman operasional",
      });
      setSelectedExpiredIds([]);
      await syncFromBackend();
    }, "Batch terpilih berhasil dibuang dan tercatat di mutasi stok.");
  };

  /* --- Tab 2 Handlers --- */
  const handleGenerateSaran = () => {
    clearFeedback();
    if (isDemoMode) {
      const candidates = recipes
        .filter((r) => r.prioritasAntiLimbah)
        .slice(0, 5)
        .map((r, i) => ({
          menuId: r.id,
          nama: r.nama,
          targetPorsi: r.porsiTarget,
          skor: 95 - i * 4,
        }));
      setSaranResult(candidates);
      setSaranLimbahRp(285000);
      setSuccessMsg(
        "Simulasi saran menu anti-limbah (Mode Demo) selesai dihitung dari bahan kritis."
      );
      return;
    }
    void runAction(async () => {
      const res = await menuHarianApi.saran({
        tanggal: mhTanggal,
        jumlahItem: 5,
        ambangHari: 3,
      });
      const list = (res.candidates ?? res.items ?? []).map((c) => ({
        menuId: c.menuId,
        nama: c.nama,
        targetPorsi: c.targetPorsi ?? 20,
        skor: c.skor,
      }));
      setSaranResult(list);
      setSaranLimbahRp(res.estimasiLimbahDihindariRp ?? null);
    }, "Simulasi saran menu anti-limbah selesai dihitung.");
  };

  const handleSaveMenuHarian = () => {
    clearFeedback();
    const items = saranResult.map((s) => ({
      menuId: s.menuId,
      targetPorsi: s.targetPorsi,
    }));
    if (items.length === 0) {
      setErrorMsg("Klik tombol Hitung Saran FEFO terlebih dahulu.");
      return;
    }
    if (isDemoMode) {
      decidePublishGate("menunggu");
      setSuccessMsg(
        `Menu harian demo (${items.length} menu) disimpan untuk ${mhTanggal}.`
      );
      return;
    }
    void runAction(async () => {
      const existing = liveDashboard?.menuHariIni;
      if (existing?.id && existing.tanggal?.slice(0, 10) === mhTanggal) {
        await menuHarianApi.updateItems(
          existing.id,
          existing.version ?? 1,
          items
        );
      } else {
        await menuHarianApi.create({
          tanggal: mhTanggal,
          alasanStrategi: "Prioritas bahan mendekati kedaluwarsa (FEFO)",
          items,
        });
      }
      await syncFromBackend();
    }, "Menu harian berhasil disimpan.");
  };

  const handleSubmitRealisasi = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const items = dailyMenuItems
      .map((item) => ({
        menuId: item.menuId,
        porsiTerjual: Number(realisasiPorsi[item.menuId] ?? item.targetPorsi),
      }))
      .filter((x) => x.porsiTerjual > 0);

    if (items.length === 0) {
      setErrorMsg("Masukkan minimal 1 porsi terjual.");
      return;
    }

    if (isDemoMode) {
      const totalPorsi = items.reduce((sum, i) => sum + i.porsiTerjual, 0);
      setSuccessMsg(
        `Realisasi demo (${totalPorsi} porsi terjual dari ${items.length} menu) dicatat. Pemotongan batch FEFO live aktif saat login.`
      );
      return;
    }

    const mh = liveDashboard?.menuHariIni;
    if (!mh?.id) {
      setErrorMsg("Simpan menu harian terlebih dahulu sebelum mencatat realisasi.");
      return;
    }

    void runAction(async () => {
      await menuHarianApi.realisasi(mh.id!, { items, allowPartial });
      await syncFromBackend();
    }, "Realisasi penjualan berhasil dicatat dan stok dipotong secara FEFO.");
  };

  const handleCreateKonten = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!kontenTeks.trim()) {
      setErrorMsg("Isi teks promosi menu harian terlebih dahulu.");
      return;
    }

    if (isDemoMode) {
      const demoKonten: KontenMenuDto = {
        id: `demo-konten-${Date.now()}`,
        kanal: kontenKanal,
        gaya: kontenGaya,
        teks: kontenTeks.trim(),
        teksSiapSalin: kontenTeks.trim(),
        status: "disetujui (demo)",
      };
      setLastKonten(demoKonten);
      setSuccessMsg(
        "Draf konten demo dibuat. Klik Publikasi untuk menayangkannya ke halaman Menu Publik."
      );
      return;
    }

    const mhId = liveDashboard?.menuHariIni?.id;
    if (!mhId) {
      setErrorMsg("Buat menu harian terlebih dahulu sebelum menyusun konten.");
      return;
    }
    void runAction(async () => {
      const created = await kontenMenuApi.create({
        menuHarianId: mhId,
        kanal: kontenKanal,
        gaya: kontenGaya,
        teks: kontenTeks.trim(),
      });
      setLastKonten(created);
    }, "Draf konten menu berhasil dibuat dan divalidasi.");
  };

  const handleAjukanKontenApproval = () => {
    clearFeedback();
    if (!lastKonten?.id) return;
    if (isDemoMode) {
      setSuccessMsg("Konten demo diajukan ke Gerbang 3 Approval Pemilik.");
      return;
    }
    void runAction(async () => {
      await kontenMenuApi.ajukanApproval(lastKonten.id);
      await syncFromBackend();
    }, "Konten diajukan ke 3 Gerbang Approval Pemilik.");
  };

  const handlePublikasiKonten = () => {
    clearFeedback();
    if (!lastKonten?.id) return;
    if (isDemoMode) {
      setPublishedKonten({
        kontenId: lastKonten.id,
        kanal: kontenKanal,
        teksSiapSalin: lastKonten.teksSiapSalin ?? lastKonten.teks,
        waktuPublikasi:
          new Intl.DateTimeFormat("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date()) + " WIB",
        terbitConfirmed: false,
      });
      decidePublishGate("disetujui");
      setSuccessMsg(
        "Teks siaran demo berhasil dipublikasikan! Cek hasilnya di halaman Menu Publik."
      );
      return;
    }
    void runAction(async () => {
      const res = await kontenMenuApi.publikasi(lastKonten.id);
      setLastKonten(res);
      setPublishedKonten({
        kontenId: res.id,
        menuHarianId: liveDashboard?.menuHariIni?.id,
        kanal: res.kanal ?? kontenKanal,
        teksSiapSalin: res.teksSiapSalin ?? res.teks,
        waktuPublikasi:
          new Intl.DateTimeFormat("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date()) + " WIB",
        terbitConfirmed: false,
      });
    }, "Konten dipublikasikan dan teksSiapSalin disinkronkan ke Menu Publik.");
  };

  /* --- Tab 3 Handlers --- */
  const handleHitungRestock = () => {
    clearFeedback();
    if (isDemoMode) {
      const shortages = ingredients
        .filter((i) => i.stok < i.stokMinimum)
        .map((i) => ({
          bahanId: i.id,
          namaBahan: i.nama,
          kurangQty: Number((i.stokMinimum - i.stok).toFixed(2)),
          satuanDasar: "gram" as BaseUnit,
        }));
      const options = suppliers.map((s) => {
        const totals = calculateSupplierTotal(s);
        return {
          supplierId: s.id,
          supplierNama: s.nama,
          totalRp: totals.total,
          biayaKirim: totals.ongkir,
          recommended: false,
        };
      });
      if (options.length > 0) {
        const minTotal = Math.min(...options.map((o) => o.totalRp));
        options.forEach((o) => {
          if (o.totalRp === minTotal) o.recommended = true;
        });
      }
      setRestockResult({ shortages, options });
      setSuccessMsg(
        `Simulasi Restock (Mode Demo): ditemukan ${shortages.length} bahan di bawah stok minimum dan ${options.length} opsi supplier.`
      );
      return;
    }

    const mhId = liveDashboard?.menuHariIni?.id;
    if (!mhId) {
      setErrorMsg("Menu harian hari ini belum dibuat.");
      return;
    }
    void runAction(async () => {
      const res = await restockApi.hitung({
        menuHarianId: mhId,
        tglDibutuhkan: mhTanggal,
      });
      const restockId = res.usulanRestockId ?? res.id;
      if (restockId && (!res.options || res.options.length === 0)) {
        try {
          const opsiRes = await restockApi.getOpsi(restockId);
          setRestockResult({
            ...res,
            options: opsiRes.options ?? res.options,
          });
          return;
        } catch {
          // fallback ke hasil hitung awal
        }
      }
      setRestockResult(res);
    }, "Kalkulasi kekurangan bahan & perbandingan supplier selesai.");
  };

  const handleRefreshRestockOpsi = () => {
    clearFeedback();
    const restockId = restockResult?.usulanRestockId ?? restockResult?.id;
    if (isDemoMode) {
      setSuccessMsg("Opsi perbandingan supplier demo sudah paling baru.");
      return;
    }
    if (!restockId) {
      setErrorMsg("Jalankan Hitung Restock terlebih dahulu.");
      return;
    }
    void runAction(async () => {
      const opsiRes = await restockApi.getOpsi(restockId);
      setRestockResult((prev) => ({
        ...(prev ?? {}),
        ...opsiRes,
        options: opsiRes.options ?? prev?.options ?? [],
      }));
    }, "Opsi perbandingan supplier berhasil diperbarui.");
  };

  const handleUpdatePoDraft = () => {
    clearFeedback();
    if (!activePoId) {
      setErrorMsg("Buat atau masukkan ID Draf PO terlebih dahulu.");
      return;
    }
    if (!poBahanId) {
      setErrorMsg("Pilih bahan pada form PO untuk memperbarui item draf.");
      return;
    }
    if (isDemoMode) {
      setActivePoVersion((v) => v + 1);
      setSuccessMsg("Item draf PO demo berhasil diperbarui.");
      return;
    }
    void runAction(async () => {
      const updated = await pesananApi.update(activePoId, activePoVersion, [
        {
          bahanId: poBahanId,
          qty: Number(poQty) || 1,
          satuan: poSatuan,
          hargaSatuan: Number(poHarga) || 0,
        },
      ]);
      if (typeof updated.version === "number") {
        setActivePoVersion(updated.version);
      } else {
        setActivePoVersion((v) => v + 1);
      }
      await syncFromBackend();
    }, "Item draf PO berhasil diperbarui.");
  };

  const handleCreateHargaPermintaan = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!hargaMenuId || !Number(hargaBaruInput)) {
      setErrorMsg("Pilih menu dan masukkan harga jual baru.");
      return;
    }
    if (isDemoMode) {
      setActiveHargaReqId(`demo-harga-${Date.now()}`);
      setSuccessMsg(
        "Usulan perubahan harga demo dibuat & diajukan ke Gerbang 2 Approval."
      );
      return;
    }
    void runAction(async () => {
      const created = await hargaApi.createPermintaan({
        menuId: hargaMenuId,
        hargaBaru: Number(hargaBaruInput),
        alasan: hargaAlasan.trim() || "Penyesuaian harga operasional",
      });
      setActiveHargaReqId(created.id);
      await hargaApi.ajukanApproval(created.id);
      await syncFromBackend();
    }, "Usulan perubahan harga dikirim ke Approval Center Pemilik.");
  };

  const handleSaveEvaluasiPengaturan = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (isDemoMode) {
      setSuccessMsg(
        "Mode Demo: pengaturan evaluasi harian diperbarui. Masuk sebagai Pemilik untuk menyimpan permanen."
      );
      return;
    }
    void runAction(async () => {
      await evaluasiApi.updatePengaturan({
        aktif: evalAktif,
        jamEvaluasiHarian: evalJam,
        maksRonde: Math.min(3, Math.max(1, Number(evalMaksRonde) || 2)),
        autoSaranHarga: evalAutoHarga,
      });
    }, "Pengaturan evaluasi harian berhasil disimpan.");
  };

  const handleCreatePoDraft = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!poSupplierId || !poBahanId) {
      setErrorMsg("Pilih supplier dan bahan terlebih dahulu.");
      return;
    }
    if (isDemoMode) {
      selectSupplierForPo(poSupplierId);
      setActivePoId(`demo-po-${Date.now()}`);
      setSuccessMsg(
        "Draf PO demo dibuat dan disinkronkan ke Gerbang 1 Dashboard."
      );
      return;
    }
    void runAction(async () => {
      const po = await pesananApi.createDraft({
        supplierId: poSupplierId,
        usulanRestockId: restockResult?.usulanRestockId ?? restockResult?.id,
        items: [
          {
            bahanId: poBahanId,
            qty: Number(poQty) || 1,
            satuan: poSatuan,
            hargaSatuan: Number(poHarga) || 0,
          },
        ],
      });
      setActivePoId(po.id);
      setActivePoVersion(po.version ?? 1);
      await syncFromBackend();
    }, "Draf PO supplier berhasil dibuat.");
  };

  /* --- Tab 4 Handlers --- */
  const handleCreateBahan = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!newBahanNama.trim()) {
      setErrorMsg("Nama bahan baru wajib diisi.");
      return;
    }
    if (isDemoMode) {
      addIngredient({
        nama: newBahanNama.trim(),
        kategori:
          newBahanKategori === "Sayuran" ||
          newBahanKategori === "Bumbu" ||
          newBahanKategori === "Pokok"
            ? newBahanKategori
            : "Protein",
        stok: Number(newBahanMin) || 1,
        satuan: newBahanUnit,
        stokMinimum: Number(newBahanMin) || 1,
        sisaHari: Number(newBahanUmur) || 3,
        statusKedaluwarsa:
          (Number(newBahanUmur) || 3) <= 1
            ? "kritis"
            : (Number(newBahanUmur) || 3) <= 3
              ? "segera"
              : "aman",
        hargaPerSatuan: 15000,
        sumberInput: "Manual",
      });
      setNewBahanNama("");
      setSuccessMsg(
        "Bahan baru ditambahkan ke stok demo dan langsung muncul di Dashboard."
      );
      return;
    }
    void runAction(async () => {
      await bahanApi.create({
        nama: newBahanNama.trim(),
        kategori: newBahanKategori,
        satuanDasar: newBahanUnit,
        stokMinimum: Number(newBahanMin) || 0,
        umurSimpanDefaultHari: Number(newBahanUmur) || 3,
      });
      setNewBahanNama("");
      await syncFromBackend();
    }, "Master bahan baru berhasil ditambahkan.");
  };

  const handleCreateMenu = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!newMenuNama.trim()) {
      setErrorMsg("Nama menu baru wajib diisi.");
      return;
    }
    if (isDemoMode) {
      setSuccessMsg(
        `Menu "${newMenuNama.trim()}" (${formatRupiah(Number(newMenuHarga) || 10000)}) siap disimpan. Masuk sebagai Pemilik untuk menyimpan permanen ke akun warung.`
      );
      setNewMenuNama("");
      return;
    }
    void runAction(async () => {
      await menuApi.create({
        nama: newMenuNama.trim(),
        kategori: newMenuKategori,
        hargaJual: Number(newMenuHarga) || 10000,
        targetMarginPct: Number(newMenuMargin) || 40,
      });
      setNewMenuNama("");
      await syncFromBackend();
    }, "Master menu baru berhasil ditambahkan.");
  };

  const selectedMasterMenu = !resepMenuId
    ? null
    : !isDemoMode
      ? (liveMenus.find((m) => m.id === resepMenuId) ?? null)
      : (() => {
          const demo = recipes.find((r) => r.id === resepMenuId);
          if (!demo) return null;
          return {
            id: demo.id,
            nama: demo.nama,
            kategori: demo.kategori,
            hargaJual: demo.hargaJualSaatIni,
            version: 1,
          };
        })();

  useEffect(() => {
    if (!selectedMasterMenu) {
      setEditMenuNama("");
      setEditMenuKategori("Lauk Utama");
      setEditMenuHarga("");
      return;
    }
    setEditMenuNama(selectedMasterMenu.nama);
    setEditMenuKategori(selectedMasterMenu.kategori || "Lauk Utama");
    setEditMenuHarga(String(selectedMasterMenu.hargaJual ?? 0));
  }, [
    selectedMasterMenu?.id,
    selectedMasterMenu?.nama,
    selectedMasterMenu?.kategori,
    selectedMasterMenu?.hargaJual,
  ]);

  const selectedMasterBahan = !aliasBahanId
    ? null
    : !isDemoMode
      ? (liveBahan.find((b) => b.id === aliasBahanId) ?? null)
      : (() => {
          const demo = ingredients.find((i) => i.id === aliasBahanId);
          if (!demo) return null;
          return {
            id: demo.id,
            nama: demo.nama,
            kategori: demo.kategori,
            satuanDasar: (demo.satuan === "ml" || demo.satuan === "pcs"
              ? demo.satuan
              : "gram") as BaseUnit,
            stokMinimum: demo.stokMinimum,
            umurSimpanDefaultHari: Math.max(1, demo.sisaHari || 3),
            version: 1,
          };
        })();

  const selectedMasterSupplier = !supHargaSupId
    ? null
    : !isDemoMode
      ? (liveSuppliers.find((s) => s.id === supHargaSupId) ?? null)
      : (() => {
          const demo = suppliers.find((s) => s.id === supHargaSupId);
          if (!demo) return null;
          return {
            id: demo.id,
            nama: demo.nama,
            kontakWa: "",
            leadTimeHari: 1,
            minimumOrder: demo.gratisOngkirMin ?? 0,
            biayaKirim: demo.ongkir ?? 0,
            version: 1,
          };
        })();

  useEffect(() => {
    if (!selectedMasterBahan) {
      setEditBahanNama("");
      setEditBahanKategori("Protein");
      setEditBahanMin("1000");
      setEditBahanUmur("3");
      return;
    }
    setEditBahanNama(selectedMasterBahan.nama);
    setEditBahanKategori(selectedMasterBahan.kategori || "Protein");
    setEditBahanMin(String(selectedMasterBahan.stokMinimum ?? 0));
    setEditBahanUmur(String(selectedMasterBahan.umurSimpanDefaultHari ?? 3));
  }, [
    selectedMasterBahan?.id,
    selectedMasterBahan?.nama,
    selectedMasterBahan?.kategori,
    selectedMasterBahan?.stokMinimum,
    selectedMasterBahan?.umurSimpanDefaultHari,
  ]);

  useEffect(() => {
    if (!selectedMasterSupplier) {
      setEditSupNama("");
      setEditSupWa("");
      setEditSupLead("1");
      setEditSupMinOrder("0");
      setEditSupOngkir("0");
      return;
    }
    setEditSupNama(selectedMasterSupplier.nama);
    setEditSupWa(selectedMasterSupplier.kontakWa ?? "");
    setEditSupLead(String(selectedMasterSupplier.leadTimeHari ?? 1));
    setEditSupMinOrder(String(selectedMasterSupplier.minimumOrder ?? 0));
    setEditSupOngkir(String(selectedMasterSupplier.biayaKirim ?? 0));
  }, [
    selectedMasterSupplier?.id,
    selectedMasterSupplier?.nama,
    selectedMasterSupplier?.kontakWa,
    selectedMasterSupplier?.leadTimeHari,
    selectedMasterSupplier?.minimumOrder,
    selectedMasterSupplier?.biayaKirim,
  ]);

  useEffect(() => {
    if (!editMenuModalOpen && !editBahanModalOpen && !editSupModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditMenuModalOpen(false);
        setConfirmDeactivateMenu(false);
        setEditBahanModalOpen(false);
        setConfirmDeactivateBahan(false);
        setEditSupModalOpen(false);
        setConfirmDeactivateSup(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [editMenuModalOpen, editBahanModalOpen, editSupModalOpen]);

  const handleUpdateBahan = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedMasterBahan) return;
    if (!editBahanNama.trim()) {
      setErrorMsg("Nama bahan tidak boleh kosong.");
      return;
    }
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: bahan diubah menjadi "${editBahanNama.trim()}". Masuk sebagai Pemilik untuk menyimpan permanen.`
      );
      setEditBahanModalOpen(false);
      return;
    }
    void runAction(async () => {
      await bahanApi.update(
        selectedMasterBahan.id,
        selectedMasterBahan.version ?? 1,
        {
          nama: editBahanNama.trim(),
          kategori: editBahanKategori.trim() || "Protein",
          stokMinimum: Number(editBahanMin) || 0,
          umurSimpanDefaultHari: Number(editBahanUmur) || 3,
        }
      );
      setEditBahanModalOpen(false);
      await syncFromBackend();
    }, `Bahan berhasil diperbarui menjadi "${editBahanNama.trim()}".`);
  };

  const handleDeactivateBahan = () => {
    clearFeedback();
    if (!selectedMasterBahan) return;
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: bahan "${selectedMasterBahan.nama}" ditandai nonaktif.`
      );
      setAliasBahanId("");
      setConfirmDeactivateBahan(false);
      setEditBahanModalOpen(false);
      return;
    }
    void runAction(async () => {
      await bahanApi.update(
        selectedMasterBahan.id,
        selectedMasterBahan.version ?? 1,
        { aktif: false }
      );
      setAliasBahanId("");
      setConfirmDeactivateBahan(false);
      setEditBahanModalOpen(false);
      await syncFromBackend();
    }, `Bahan "${selectedMasterBahan.nama}" berhasil dinonaktifkan.`);
  };

  const handleUpdateSupplier = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedMasterSupplier) return;
    if (!editSupNama.trim()) {
      setErrorMsg("Nama supplier tidak boleh kosong.");
      return;
    }
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: supplier diubah menjadi "${editSupNama.trim()}". Masuk sebagai Pemilik untuk menyimpan permanen.`
      );
      setEditSupModalOpen(false);
      return;
    }
    void runAction(async () => {
      await supplierApi.update(
        selectedMasterSupplier.id,
        selectedMasterSupplier.version ?? 1,
        {
          nama: editSupNama.trim(),
          kontakWa: editSupWa.trim() || undefined,
          leadTimeHari: Number(editSupLead) || 0,
          minimumOrder: Number(editSupMinOrder) || 0,
          biayaKirim: Number(editSupOngkir) || 0,
        }
      );
      setEditSupModalOpen(false);
      await syncFromBackend();
    }, `Supplier berhasil diperbarui menjadi "${editSupNama.trim()}".`);
  };

  const handleDeactivateSupplier = () => {
    clearFeedback();
    if (!selectedMasterSupplier) return;
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: supplier "${selectedMasterSupplier.nama}" ditandai nonaktif.`
      );
      setSupHargaSupId("");
      setConfirmDeactivateSup(false);
      setEditSupModalOpen(false);
      return;
    }
    void runAction(async () => {
      await supplierApi.update(
        selectedMasterSupplier.id,
        selectedMasterSupplier.version ?? 1,
        { aktif: false }
      );
      setSupHargaSupId("");
      setConfirmDeactivateSup(false);
      setEditSupModalOpen(false);
      await syncFromBackend();
    }, `Supplier "${selectedMasterSupplier.nama}" berhasil dinonaktifkan.`);
  };

  const handleUpdateMenu = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedMasterMenu) return;
    if (!editMenuNama.trim()) {
      setErrorMsg("Nama menu tidak boleh kosong.");
      return;
    }
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: nama menu diubah menjadi "${editMenuNama.trim()}". Masuk sebagai Pemilik untuk menyimpan permanen.`
      );
      setEditMenuModalOpen(false);
      return;
    }
    void runAction(async () => {
      await menuApi.update(
        selectedMasterMenu.id,
        selectedMasterMenu.version ?? 1,
        {
          nama: editMenuNama.trim(),
          kategori: editMenuKategori.trim() || "Lauk Utama",
          hargaJual: Number(editMenuHarga) || selectedMasterMenu.hargaJual,
        }
      );
      setEditMenuModalOpen(false);
      await syncFromBackend();
    }, `Menu berhasil diperbarui menjadi "${editMenuNama.trim()}".`);
  };

  const handleDeactivateMenu = () => {
    clearFeedback();
    if (!selectedMasterMenu) return;
    if (isDemoMode) {
      setSuccessMsg(
        `Mode Demo: menu "${selectedMasterMenu.nama}" ditandai nonaktif.`
      );
      setResepMenuId("");
      setConfirmDeactivateMenu(false);
      setEditMenuModalOpen(false);
      return;
    }
    void runAction(async () => {
      await menuApi.update(
        selectedMasterMenu.id,
        selectedMasterMenu.version ?? 1,
        { aktif: false }
      );
      setResepMenuId("");
      setConfirmDeactivateMenu(false);
      setEditMenuModalOpen(false);
      await syncFromBackend();
    }, `Menu "${selectedMasterMenu.nama}" berhasil dinonaktifkan.`);
  };

  const handleCreateSupplier = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!newSupNama.trim()) {
      setErrorMsg("Nama supplier baru wajib diisi.");
      return;
    }
    if (isDemoMode) {
      setSuccessMsg(
        `Supplier "${newSupNama.trim()}" siap disimpan. Masuk sebagai Pemilik untuk menyimpan permanen ke akun warung.`
      );
      setNewSupNama("");
      setNewSupWa("");
      return;
    }
    void runAction(async () => {
      await supplierApi.create({
        nama: newSupNama.trim(),
        kontakWa: newSupWa.trim() || undefined,
        leadTimeHari: Number(newSupLead) || 1,
        minimumOrder: Number(newSupMinOrder) || 0,
        biayaKirim: Number(newSupOngkir) || 0,
      });
      setNewSupNama("");
      setNewSupWa("");
      await syncFromBackend();
    }, "Master supplier baru berhasil ditambahkan.");
  };

  /* --- Tab 5 Handlers --- */
  const handleSavePengaturan = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!cfgNamaWarung.trim()) {
      setErrorMsg("Nama warung wajib diisi.");
      return;
    }
    const ambangNum = Number(cfgAmbangHari);
    if (!Number.isFinite(ambangNum) || ambangNum < 1) {
      setErrorMsg("Ambang bahan kritis minimal 1 hari.");
      return;
    }

    const payload: Record<string, unknown> = {
      ...cfgExtra,
      namaWarung: cfgNamaWarung.trim(),
      alamat: cfgAlamat.trim(),
      jamBuka: cfgJamBuka.trim(),
      zonaWaktu: cfgZonaWaktu,
      ambangKedaluwarsaHari: Math.round(ambangNum),
    };

    if (isDemoMode) {
      setSuccessMsg(
        `Pengaturan "${cfgNamaWarung.trim()}" tersimpan di Mode Demo.`
      );
      return;
    }
    void runAction(async () => {
      const updated = await pengaturanApi.update(payload);
      setCfgExtra(updated);
      await syncFromBackend();
    }, "Pengaturan warung berhasil diperbarui.");
  };

  const handleCreateStaff = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (isDemoMode) {
      setErrorMsg("Pembuatan akun staf memerlukan login akun Pemilik.");
      return;
    }
    void runAction(async () => {
      await authApi.createUser({
        nama: staffNama.trim(),
        email: staffEmail.trim(),
        password: staffPass,
        peran: staffPeran,
        kontak: staffKontak.trim() || undefined,
      });
      setStaffNama("");
      setStaffEmail("");
      setStaffPass("");
      setStaffKontak("");
    }, "Akun pengguna baru berhasil dibuat.");
  };

  return (
    <div className="min-h-[100dvh] bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex min-h-[100dvh] max-w-[1280px] flex-col gap-5 px-4 pb-24 pt-5 sm:px-6 lg:pt-6">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[28px]"
            >
              <img
                src="/icons/logo-256.png"
                alt="Logo SIAMU"
                width={38}
                height={38}
                className="h-9 w-9 shrink-0 object-contain"
              />
              <span className="font-display text-[21px] font-bold leading-none text-mint-ink">
                SIAMU
              </span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[12px] font-semibold text-mint-ink">
              <span>
                Operasional &amp; Master Data ·{" "}
                {isAuthenticated && user
                  ? `${user.nama} (${user.peran})`
                  : "Mode Demo Interaktif"}
              </span>
            </span>
          </div>

          <nav
            aria-label="Navigasi Operasional"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              to="/menu-hari-ini"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
            >
              <ArrowLeft size={15} weight="bold" aria-hidden="true" />
              <span>Menu Publik</span>
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
            >
              <SquaresFour size={15} weight="bold" aria-hidden="true" />
              <span>Dashboard</span>
            </Link>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => void syncFromBackend()}
                disabled={loadingLive}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-60"
              >
                <ArrowsClockwise
                  size={15}
                  weight="bold"
                  aria-hidden="true"
                  className={loadingLive ? "animate-spin" : ""}
                />
                <span>Sinkronkan</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark"
              >
                <SignIn size={15} weight="bold" aria-hidden="true" />
                <span>Masuk Akun Warung</span>
              </Link>
            )}
          </nav>
        </header>

        {/* Contextual Mode / Role Banner */}
        {isDemoMode ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-4 text-[13px]">
            <span className="font-medium text-mint-ink">
              Mode Demo Interaktif aktif: semua tombol bisa dicoba langsung
              memakai data warung demo. Masuk akun Pemilik untuk menyimpan ke
              akun warung Anda.
            </span>
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center rounded-full border border-mint-ink bg-spring-mint px-4 text-[13px] font-semibold text-mint-ink"
            >
              Masuk Akun Live
            </Link>
          </div>
        ) : !isOwner ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-4 text-[13px]">
            <div className="flex items-center gap-2 font-medium text-mint-ink">
              <Lock size={18} weight="bold" aria-hidden="true" />
              <span>
                Anda login sebagai <strong>Staf</strong> (pendaftar baru setelah
                Pemilik pertama otomatis jadi Staf). Staf dapat mencatat Mutasi
                Stok &amp; Realisasi; tombol Master Data, PO, dan Audit khusus
                Pemilik.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[40px] rounded-full bg-mint-ink px-4 text-[12px] font-semibold text-mint-on-dark"
            >
              Keluar ke Mode Demo
            </button>
          </div>
        ) : null}

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Modul Operasional SIAMU"
          className="flex flex-wrap gap-1.5 rounded-[24px] border border-mint-outline bg-mint-card p-1.5 shadow-[var(--shadow-card-float)]"
        >
          {(
            [
              { id: "stok", label: "Stok & Mutasi FEFO", Icon: Package },
              {
                id: "menu-harian",
                label: "Menu Harian & Realisasi",
                Icon: ClipboardText,
              },
              { id: "restock", label: "Restock & PO", Icon: Truck },
              { id: "master", label: "Master Data & HPP", Icon: Database },
              {
                id: "sistem",
                label: "Pengaturan, Staf & Audit",
                Icon: GearSix,
              },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => {
                setActiveTab(id);
                clearFeedback();
              }}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[18px] px-3.5 text-[13px] font-semibold transition-colors ${
                activeTab === id
                  ? "bg-mint-ink text-mint-on-dark"
                  : "text-mint-muted hover:bg-mint-subtle hover:text-mint-ink"
              }`}
            >
              <Icon size={16} weight="bold" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Global Action Feedback (konsisten merah untuk error + tombol tutup ×) */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-[16px] border border-danger bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger"
          >
            <div className="flex items-start gap-2">
              <WarningCircle
                size={18}
                weight="bold"
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{errorMsg}</span>
            </div>
            <AppTooltip content="Tutup pemberitahuan">
              <button
                type="button"
                onClick={() => setErrorMsg("")}
                aria-label="Tutup pesan galat"
                className="shrink-0 rounded-full p-0.5 text-danger hover:bg-mint-card/60"
              >
                <X size={15} weight="bold" aria-hidden="true" />
              </button>
            </AppTooltip>
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-[16px] border border-mint-ink bg-spring-mint px-4 py-3 text-[13px] font-semibold text-mint-ink"
          >
            <div className="flex items-start gap-2">
              <CheckCircle
                size={18}
                weight="bold"
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{successMsg}</span>
            </div>
            <AppTooltip content="Tutup pemberitahuan">
              <button
                type="button"
                onClick={() => setSuccessMsg("")}
                aria-label="Tutup pesan sukses"
                className="shrink-0 rounded-full p-0.5 text-mint-ink hover:bg-mint-card/60"
              >
                <X size={15} weight="bold" aria-hidden="true" />
              </button>
            </AppTooltip>
          </div>
        )}

        {/* MAIN CONTENT */}
        <main id="konten-utama" className="flex-1">
          {isInitialLiveLoading ? (
            <div
              aria-busy="true"
              aria-label="Memuat data operasional warung"
              className="grid grid-cols-1 gap-5 animate-pulse motion-reduce:animate-none lg:grid-cols-12"
            >
              <div className="flex flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 lg:col-span-7">
                <div className="h-5 w-48 rounded-full bg-mint-outline" />
                <div className="h-3.5 w-72 rounded-full bg-mint-subtle" />
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-14 w-full rounded-[16px] bg-mint-subtle"
                  />
                ))}
              </div>
              <div className="flex flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 lg:col-span-5">
                <div className="h-5 w-40 rounded-full bg-mint-outline" />
                <div className="h-10 w-full rounded-[12px] bg-mint-subtle" />
                <div className="h-10 w-full rounded-[12px] bg-mint-subtle" />
                <div className="h-11 w-full rounded-[28px] bg-mint-outline/80" />
              </div>
            </div>
          ) : (
            <>
          {/* TAB 1: STOK & MUTASI FEFO */}
          {activeTab === "stok" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="inline-flex items-center gap-1.5 font-display text-[20px] font-bold text-mint-ink">
                      <span>Daftar Batch Aktif (Urutan FEFO)</span>
                      <InfoTooltip
                        placement="right"
                        label="Penjelasan urutan FEFO"
                        content="Bahan yang paling cepat kedaluwarsa diprioritaskan dipakai duluan."
                      />
                    </h1>
                    <p className="text-[12px] text-mint-muted">
                      {isDemoMode
                        ? "Menampilkan stok demo. Centang bahan lalu klik Buang Terpilih."
                        : "Urutan bahan berdasarkan masa simpan terdekat. Centang bahan kedaluwarsa untuk buang massal."}
                    </p>
                  </div>
                  {!confirmBulkDispose ? (
                    <button
                      type="button"
                      disabled={busy || selectedExpiredIds.length === 0}
                      onClick={() => setConfirmBulkDispose(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-mint-outline bg-mint-card px-4 text-[12px] font-semibold text-mint-ink transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-45"
                    >
                      <Trash size={14} weight="bold" aria-hidden="true" />
                      <span>Buang Terpilih ({selectedExpiredIds.length})</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-full border border-red-200 bg-red-50/80 px-3 py-1">
                      <span className="text-[12px] font-semibold text-red-700">
                        Buang {selectedExpiredIds.length} batch?
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmBulkDispose(false)}
                        className="min-h-[30px] rounded-full border border-mint-outline bg-mint-card px-2.5 text-[11px] font-semibold text-mint-ink"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmBulkDispose(false);
                          handleBulkDispose();
                        }}
                        className="min-h-[30px] rounded-full bg-red-600 px-3 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Ya, Buang
                      </button>
                    </div>
                  )}
                </div>

                {batchOptions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-[18px] border border-mint-outline bg-mint-subtle p-6 text-center">
                    <Package
                      size={26}
                      weight="bold"
                      aria-hidden="true"
                      className="text-mint-muted"
                    />
                    <p className="font-display text-[15px] font-bold text-mint-ink">
                      Belum ada batch stok aktif
                    </p>
                    <p className="max-w-[340px] text-[12px] text-mint-muted">
                      Catat stok masuk melalui fitur Scan &amp; Impor Nota di
                      Dashboard agar daftar prioritas FEFO tampil di sini.
                    </p>
                    <Link
                      to="/dashboard"
                      className="mt-1 inline-flex min-h-[36px] items-center rounded-full bg-mint-ink px-4 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
                    >
                      Buka Dashboard &amp; Impor Nota
                    </Link>
                  </div>
                ) : (
                <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                  {batchOptions.map((b) => {
                    const checked = selectedExpiredIds.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5 text-[13px]"
                      >
                        <label className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setConfirmBulkDispose(false);
                              setSelectedExpiredIds((prev) =>
                                e.target.checked
                                  ? [...prev, b.id]
                                  : prev.filter((id) => id !== b.id)
                              );
                            }}
                          />
                          <span className="font-semibold text-mint-ink">
                            {b.nama}
                          </span>
                        </label>
                        <div className="flex items-center gap-2 text-[12px] tabular-nums">
                          <span className="rounded-full bg-mint-card px-2.5 py-0.5 font-bold text-mint-ink">
                            {b.qtyLabel}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold ${
                              b.kritis
                                ? "bg-spring-mint text-mint-ink"
                                : "border border-mint-outline bg-mint-card text-mint-muted"
                            }`}
                          >
                            {b.expLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}
              </section>

              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-5">
                <div>
                  <h2 className="font-display text-[20px] font-bold text-mint-ink">
                    Catat Mutasi Stok   
                  </h2>
                  <p className="text-[12px] text-mint-muted">
                    Pilih bahan, tentukan tipe pakai/buang/koreksi, lalu simpan.
                  </p>
                </div>

                <form
                  onSubmit={handleMutasiSubmit}
                  className="flex flex-col gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="mutasi-batch"
                      className="text-[12px] font-semibold"
                    >
                      Pilih Batch / Bahan Stok
                    </label>
                    <AppSelect
                      id="mutasi-batch"
                      value={mutasiBatchId}
                      onChange={setMutasiBatchId}
                      options={[
                        { value: "", label: "Pilih batch aktif" },
                        ...batchOptions.map((b) => ({
                          value: b.id,
                          label: `${b.nama} (${b.qtyLabel})`,
                        })),
                      ]}
                      className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="mutasi-tipe"
                        className="text-[12px] font-semibold"
                      >
                        Tipe Mutasi
                      </label>
                      <AppSelect
                        id="mutasi-tipe"
                        value={mutasiTipe}
                        onChange={(v) => setMutasiTipe(v as MutasiTipe)}
                        options={[
                          { value: "pakai", label: "Pakai" },
                          { value: "buang", label: "Buang" },
                          { value: "koreksi", label: "Koreksi" },
                        ]}
                        className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="mutasi-qty"
                        className="text-[12px] font-semibold"
                      >
                        Jumlah
                      </label>
                      <input
                        id="mutasi-qty"
                        type="number"
                        step="any"
                        min={0.01}
                        value={mutasiQty}
                        onChange={(e) => setMutasiQty(e.target.value)}
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="mutasi-alasan"
                      className="text-[12px] font-semibold"
                    >
                      Alasan{" "}
                      {mutasiTipe === "koreksi" ? "(Wajib)" : "(Opsional)"}
                    </label>
                    <input
                      id="mutasi-alasan"
                      type="text"
                      value={mutasiAlasan}
                      onChange={(e) => setMutasiAlasan(e.target.value)}
                      placeholder="Contoh: stok opname pagi / bahan layu"
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Simpan Mutasi Stok"}
                  </button>
                </form>
              </section>
            </div>
          )}

          {/* TAB 2: MENU HARIAN, REALISASI & KONTEN WA */}
          {activeTab === "menu-harian" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-6">
                <h1 className="font-display text-[20px] font-bold text-mint-ink">
                  Simulasi &amp; Simpan Menu Harian
                </h1>

                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="flex flex-1 flex-col gap-1">
                    <label
                      htmlFor="mh-tgl"
                      className="text-[12px] font-semibold"
                    >
                      Tanggal Menu
                    </label>
                    <input
                      id="mh-tgl"
                      type="date"
                      value={mhTanggal}
                      onChange={(e) => setMhTanggal(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGenerateSaran}
                    className="min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark disabled:opacity-50"
                  >
                    Hitung Saran FEFO
                  </button>
                </div>

                {saranLimbahRp !== null && (
                  <div className="flex items-center justify-between gap-2 rounded-[14px] border border-mint-ink bg-spring-mint/70 px-3.5 py-2 text-[13px] font-semibold text-mint-ink">
                    <span>
                      Estimasi limbah dihindari: {formatRupiah(saranLimbahRp)}
                    </span>
                    <InfoTooltip
                      label="Penjelasan estimasi limbah dihindari"
                      content="Perkiraan nilai bahan hampir kedaluwarsa yang terselamatkan hari ini."
                    />
                  </div>
                )}

                {saranResult.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {saranResult.map((item, idx) => (
                      <div
                        key={item.menuId}
                        className="flex items-center justify-between gap-2 rounded-[14px] border border-mint-outline bg-mint-subtle px-3 py-2 text-[13px]"
                      >
                        <span className="font-semibold text-mint-ink">
                          {item.nama}
                        </span>
                        <input
                          aria-label={`Target porsi ${item.nama}`}
                          type="number"
                          min={1}
                          value={item.targetPorsi}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 1;
                            setSaranResult((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, targetPorsi: val } : row
                              )
                            );
                          }}
                          className="w-20 rounded-[10px] border border-mint-outline bg-mint-card px-2 py-1 text-right text-[13px] tabular-nums"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={busy || !canUseOwnerControls}
                      onClick={handleSaveMenuHarian}
                      className="min-h-[44px] rounded-[36px] border border-mint-ink bg-spring-mint px-5 text-[14px] font-semibold text-mint-ink disabled:opacity-50"
                    >
                      {canUseOwnerControls
                        ? "Simpan sebagai Menu Harian"
                        : "Khusus Pemilik untuk Simpan Menu"}
                    </button>
                  </div>
                )}

                {/* Sales Realization */}
                <div className="mt-2 border-t border-mint-outline pt-4">
                  <h2 className="font-display text-[17px] font-bold text-mint-ink">
                    Catat Realisasi Penjualan (Potong Stok FEFO)
                  </h2>
                  <form
                    onSubmit={handleSubmitRealisasi}
                    className="mt-2.5 flex flex-col gap-2.5"
                  >
                    {dailyMenuItems.map((item) => (
                      <div
                        key={item.menuId}
                        className="flex items-center justify-between gap-2 rounded-[14px] border border-mint-outline bg-mint-subtle px-3 py-2 text-[13px]"
                      >
                        <span className="font-medium text-mint-ink">
                          {item.nama} (target {item.targetPorsi})
                        </span>
                        <input
                          aria-label={`Porsi terjual ${item.nama}`}
                          type="number"
                          min={0}
                          value={
                            realisasiPorsi[item.menuId] ??
                            String(item.targetPorsi)
                          }
                          onChange={(e) =>
                            setRealisasiPorsi((prev) => ({
                              ...prev,
                              [item.menuId]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-[10px] border border-mint-outline bg-mint-card px-2 py-1 text-right tabular-nums"
                        />
                      </div>
                    ))}
                    <label className="inline-flex items-center gap-2 text-[12px] font-medium">
                      <input
                        type="checkbox"
                        checked={allowPartial}
                        onChange={(e) => setAllowPartial(e.target.checked)}
                      />
                      <span>
                        Izinkan potong parsial jika sebagian bahan kurang
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] rounded-[28px] bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark disabled:opacity-50"
                    >
                      Catat Realisasi Penjualan
                    </button>
                  </form>
                </div>
              </section>

              {/* Kartu Kanan Tab 2: Sub-Tab Konten WA & Story | Ubah Harga Menu */}
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-6">
                <div
                  role="tablist"
                  aria-label="Publikasi dan Harga Menu"
                  className="grid grid-cols-2 gap-1 rounded-[16px] border border-mint-outline bg-mint-subtle p-1"
                >
                  {(
                    [
                      { id: "konten", label: "Konten WA & Story" },
                      { id: "harga", label: "Ubah Harga Menu" },
                    ] as const
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={tab2RightSubTab === id}
                      onClick={() => setTab2RightSubTab(id)}
                      className={`min-h-[38px] rounded-[12px] px-3 text-[13px] font-semibold transition-colors ${
                        tab2RightSubTab === id
                          ? "bg-mint-ink text-mint-on-dark"
                          : "text-mint-muted hover:text-mint-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {tab2RightSubTab === "konten" ? (
                  <>
                    <div>
                      <h2 className="font-display text-[20px] font-bold text-mint-ink">
                        Konten Menu WA &amp; Story
                      </h2>
                      <p className="text-[12px] text-mint-muted">
                        Susun draf siaran lalu ajukan approval atau publikasikan
                        ke halaman Menu Publik.
                      </p>
                    </div>

                    <form
                      onSubmit={handleCreateKonten}
                      className="flex flex-col gap-3"
                    >
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="konten-kanal"
                            className="text-[12px] font-semibold text-mint-ink"
                          >
                            Kanal Siaran
                          </label>
                          <AppSelect
                            id="konten-kanal"
                            value={kontenKanal}
                            onChange={(v) => setKontenKanal(v as KontenKanal)}
                            options={[
                              { value: "wa", label: "WhatsApp" },
                              { value: "story", label: "Instagram Story" },
                            ]}
                            className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="konten-gaya"
                            className="text-[12px] font-semibold text-mint-ink"
                          >
                            Gaya Bahasa
                          </label>
                          <input
                            id="konten-gaya"
                            type="text"
                            value={kontenGaya}
                            onChange={(e) => setKontenGaya(e.target.value)}
                            className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="konten-teks"
                          className="text-[12px] font-semibold text-mint-ink"
                        >
                          Teks Siaran Menu Hari Ini
                        </label>
                        <textarea
                          id="konten-teks"
                          rows={5}
                          value={kontenTeks}
                          onChange={(e) => setKontenTeks(e.target.value)}
                          className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy || !canUseOwnerControls}
                        className="min-h-[44px] rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                      >
                        Buat &amp; Validasi Draf Konten
                      </button>
                    </form>

                    {lastKonten && (
                      <div className="flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle p-4 text-[13px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-mint-ink">
                            ID Konten: {lastKonten.id.slice(0, 12)}
                          </span>
                          <span className="rounded-full bg-mint-card px-2.5 py-0.5 text-[11px] font-bold">
                            {lastKonten.status ?? "draft"}
                          </span>
                        </div>

                        {lastKonten.validationErrors &&
                          lastKonten.validationErrors.length > 0 && (
                            <ul className="list-disc pl-5 text-[12px] font-medium text-mint-ink">
                              {lastKonten.validationErrors.map((e, i) => (
                                <li key={i}>{e}</li>
                              ))}
                            </ul>
                          )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={
                              busy ||
                              Boolean(lastKonten.validationErrors?.length)
                            }
                            onClick={handleAjukanKontenApproval}
                            className="min-h-[38px] rounded-full border border-mint-ink bg-mint-card px-4 text-[12px] font-semibold text-mint-ink disabled:opacity-45"
                          >
                            Ajukan Approval
                          </button>
                          <button
                            type="button"
                            disabled={busy || !canUseOwnerControls}
                            onClick={handlePublikasiKonten}
                            className="min-h-[38px] rounded-full border border-mint-ink bg-spring-mint px-4 text-[12px] font-semibold text-mint-ink disabled:opacity-45"
                          >
                            Publikasi ke Menu Publik
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <h2 className="font-display text-[20px] font-bold text-mint-ink">
                        Usulan Perubahan Harga Menu
                      </h2>
                      <p className="text-[12px] text-mint-muted">
                        Ajukan perubahan harga jual menu ke Approval Center
                        Pemilik sebelum diterapkan.
                      </p>
                    </div>

                    <form
                      onSubmit={handleCreateHargaPermintaan}
                      className="flex flex-col gap-3"
                    >
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="harga-menu-select"
                            className="text-[12px] font-semibold text-mint-ink"
                          >
                            Pilih Menu
                          </label>
                          <AppSelect
                            id="harga-menu-select"
                            value={hargaMenuId}
                            onChange={setHargaMenuId}
                            options={[
                              { value: "", label: "Pilih menu" },
                              ...menuOptions.map((m) => ({
                                value: m.id,
                                label: `${m.nama} (${formatRupiah(m.hargaJual)})`,
                              })),
                            ]}
                            className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="harga-baru-input"
                            className="text-[12px] font-semibold text-mint-ink"
                          >
                            Harga Jual Baru (Rp)
                          </label>
                          <input
                            id="harga-baru-input"
                            type="number"
                            min={1000}
                            value={hargaBaruInput}
                            onChange={(e) => setHargaBaruInput(e.target.value)}
                            placeholder="18000"
                            className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="harga-alasan-input"
                          className="text-[12px] font-semibold text-mint-ink"
                        >
                          Alasan Perubahan (Opsional)
                        </label>
                        <input
                          id="harga-alasan-input"
                          type="text"
                          value={hargaAlasan}
                          onChange={(e) => setHargaAlasan(e.target.value)}
                          placeholder="Misal: kenaikan harga bahan baku"
                          className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy || !hargaMenuId || !hargaBaruInput}
                        className="min-h-[44px] rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                      >
                        Ajukan Ubah Harga ke Approval
                      </button>
                    </form>

                    {activeHargaReqId && (
                      <div className="flex flex-col gap-2 rounded-[18px] border border-mint-outline bg-mint-subtle p-4 text-[12px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-mint-ink">
                            Usulan Aktif: {activeHargaReqId.slice(0, 12)}
                          </span>
                          <span className="rounded-full bg-mint-card px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                            Menunggu / Disetujui
                          </span>
                        </div>
                        <p className="leading-relaxed text-mint-muted">
                          Buka{" "}
                          <strong className="text-mint-ink">Dashboard</strong>{" "}
                          untuk meninjau usulan harga di{" "}
                          <strong className="text-mint-ink">
                            Gerbang Approval Pemilik
                          </strong>
                          . Begitu Anda klik{" "}
                          <strong className="text-mint-ink">
                            Setujui &amp; Eksekusi
                          </strong>
                          , harga jual menu akan otomatis diperbarui.
                        </p>
                        <div>
                          <Link
                            to="/dashboard"
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-4 text-[12px] font-bold text-mint-ink hover:bg-spring-mint-hover"
                          >
                            <SquaresFour
                              size={14}
                              weight="bold"
                              aria-hidden="true"
                            />
                            <span>Buka Approval di Dashboard</span>
                          </Link>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: RESTOCK & PESANAN PO */}
          {activeTab === "restock" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="font-display text-[20px] font-bold text-mint-ink">
                      Kalkulasi Restock &amp; Perbandingan Supplier
                    </h1>
                    <p className="text-[12px] text-mint-muted">
                      Cek bahan di bawah stok minimum dan bandingkan harga
                      supplier.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleHitungRestock}
                    className="min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark disabled:opacity-50"
                  >
                    Hitung Restock
                  </button>
                </div>

                {!restockResult ? (
                  <p className="rounded-[16px] border border-mint-outline bg-mint-subtle p-4 text-[13px] text-mint-muted">
                    Klik &ldquo;Hitung Restock&rdquo; untuk mengecek kekurangan
                    bahan dan membandingkan opsi supplier.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3 text-[13px]">
                    <div>
                      <h2 className="font-display text-[15px] font-bold text-mint-ink">
                        Kekurangan Bahan ({restockResult.shortages?.length ?? 0})
                      </h2>
                      <div className="mt-1.5 flex flex-col gap-1.5">
                        {(restockResult.shortages ?? []).map((s) => (
                          <div
                            key={s.bahanId}
                            className="flex justify-between rounded-[12px] bg-mint-subtle px-3 py-2"
                          >
                            <span className="font-medium">
                              {s.namaBahan ?? s.bahanNama ?? s.bahanId}
                            </span>
                            <span className="font-bold tabular-nums">
                              Kurang {s.kurangQty ?? s.qtyKurang ?? 0}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-[15px] font-bold text-mint-ink">
                          Opsi Supplier ({restockResult.options?.length ?? 0})
                        </h2>
                        {(restockResult.usulanRestockId ||
                          restockResult.id) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleRefreshRestockOpsi}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-2.5 text-[11px] font-semibold text-mint-ink hover:bg-mint-subtle disabled:opacity-50"
                          >
                            <ArrowsClockwise
                              size={12}
                              weight="bold"
                              aria-hidden="true"
                            />
                            <span>Segarkan Opsi</span>
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-col gap-2">
                        {(restockResult.options ?? []).map((opt, idx) => (
                          <div
                            key={`${opt.supplierId ?? "opt"}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-mint-outline bg-mint-subtle p-3"
                          >
                            <div>
                              <div className="font-bold text-mint-ink">
                                {opt.supplierNama ?? opt.strategy ?? "Opsi"}
                                {opt.recommended ? " (Rekomendasi)" : ""}
                              </div>
                              <div className="text-[12px] text-mint-muted">
                                Total: {formatRupiah(opt.totalRp ?? 0)}
                                {opt.minOrderNotMet
                                  ? " · Di bawah min. order"
                                  : ""}
                                {opt.isLate ? " · Lead time terlambat" : ""}
                              </div>
                            </div>
                            {opt.supplierId && (
                              <button
                                type="button"
                                onClick={() => setPoSupplierId(opt.supplierId!)}
                                className="min-h-[34px] rounded-full border border-mint-ink bg-mint-card px-3 text-[12px] font-semibold text-mint-ink"
                              >
                                Pakai ke Draf PO
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-6">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-[20px] font-bold text-mint-ink">
                    Buat &amp; Kelola Pesanan (PO Supplier)
                  </h2>
                  <p className="text-[12px] text-mint-muted">
                    Susun draf belanja ke supplier, ajukan persetujuan Pemilik,
                    lalu catat penerimaan barang ke stok.
                  </p>
                </div>

                <form
                  onSubmit={handleCreatePoDraft}
                  className="flex flex-col gap-3"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="po-sup"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Supplier Tujuan
                      </label>
                      <AppSelect
                        id="po-sup"
                        value={poSupplierId}
                        onChange={setPoSupplierId}
                        options={[
                          { value: "", label: "Pilih supplier" },
                          ...supplierOptions.map((s) => ({
                            value: s.id,
                            label: s.nama,
                          })),
                        ]}
                        className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="po-bahan"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Bahan yang Dipesan
                      </label>
                      <AppSelect
                        id="po-bahan"
                        value={poBahanId}
                        onChange={setPoBahanId}
                        options={[
                          { value: "", label: "Pilih bahan" },
                          ...bahanOptions.map((b) => ({
                            value: b.id,
                            label: `${b.nama} (${b.satuan})`,
                          })),
                        ]}
                        className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="po-qty"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Jumlah Beli
                      </label>
                      <input
                        id="po-qty"
                        type="number"
                        step="any"
                        min={0.01}
                        value={poQty}
                        onChange={(e) => setPoQty(e.target.value)}
                        placeholder="5"
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="po-satuan"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Satuan
                      </label>
                      <UnitSelect
                        id="po-satuan"
                        value={poSatuan}
                        onChange={setPoSatuan}
                        className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="po-harga"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Harga Satuan (Rp)
                      </label>
                      <input
                        id="po-harga"
                        type="number"
                        min={0}
                        value={poHarga}
                        onChange={(e) => setPoHarga(e.target.value)}
                        placeholder="45000"
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="min-h-[44px] rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                  >
                    Buat Draf PO
                  </button>
                </form>

                {/* Active PO Lifecycle Controls */}
                <div className="mt-1 flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-bold text-mint-ink">
                        Tindak Lanjut Pesanan Aktif
                      </span>
                      <span className="text-[11px] text-mint-muted">
                        Otomatis terhubung setelah Buat Draf PO. Lanjutkan
                        sesuai urutan tahap di bawah.
                      </span>
                    </div>
                    <AppTooltip
                      content={
                        activePoId
                          ? `Kode Pesanan Supplier aktif: ${activePoId}`
                          : ""
                      }
                    >
                      <span
                        tabIndex={activePoId ? 0 : undefined}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                          activePoId
                            ? "border border-mint-ink bg-spring-mint text-mint-ink"
                            : "border border-mint-outline bg-mint-card text-mint-muted"
                        }`}
                      >
                        {activePoId
                          ? `PO #${activePoId.slice(0, 8)}`
                          : "Belum ada PO aktif"}
                      </span>
                    </AppTooltip>
                  </div>

                  <details className="rounded-[12px] border border-mint-outline/80 bg-mint-card px-3 py-2 text-[11px]">
                    <summary className="cursor-pointer font-semibold text-mint-muted hover:text-mint-ink">
                      Isi atau ubah ID PO manual (opsional)
                    </summary>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <div className="col-span-2 flex flex-col gap-1">
                        <label
                          htmlFor="po-active-id"
                          className="text-[11px] font-semibold text-mint-ink"
                        >
                          ID Pesanan (PO Aktif)
                        </label>
                        <input
                          id="po-active-id"
                          type="text"
                          value={activePoId}
                          onChange={(e) => setActivePoId(e.target.value)}
                          placeholder="Otomatis terisi saat Buat Draf PO"
                          className="min-h-[36px] rounded-[10px] border border-mint-outline bg-mint-subtle px-2.5 font-mono text-[12px] focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="po-active-version"
                          className="text-[11px] font-semibold text-mint-ink"
                        >
                          Versi Data
                        </label>
                        <input
                          id="po-active-version"
                          type="number"
                          min={1}
                          value={activePoVersion}
                          onChange={(e) =>
                            setActivePoVersion(Number(e.target.value) || 1)
                          }
                          placeholder="1"
                          className="min-h-[36px] rounded-[10px] border border-mint-outline bg-mint-subtle px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                        />
                      </div>
                    </div>
                  </details>

                  {/* Alur Utama 3 Tahap Berurutan */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={busy || !activePoId}
                      onClick={() => {
                        if (isDemoMode) {
                          setSuccessMsg(
                            "PO demo diajukan ke Gerbang 1 Approval Pemilik."
                          );
                          return;
                        }
                        void runAction(async () => {
                          await pesananApi.ajukanApproval(activePoId, {
                            overrideMinOrder: true,
                          });
                          await syncFromBackend();
                        }, "PO diajukan ke 3 Gerbang Approval Pemilik.");
                      }}
                      className="min-h-[40px] rounded-full border border-mint-ink bg-mint-card px-3 text-[12px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle disabled:opacity-45"
                    >
                      1. Ajukan Approval
                    </button>
                    <button
                      type="button"
                      disabled={busy || !activePoId || !canUseOwnerControls}
                      onClick={() => {
                        if (isDemoMode) {
                          setSuccessMsg(
                            "PO demo ditandai terkirim ke supplier."
                          );
                          return;
                        }
                        void runAction(async () => {
                          await pesananApi.kirim(activePoId);
                          await syncFromBackend();
                        }, "PO berhasil dikirim ke supplier.");
                      }}
                      className="min-h-[40px] rounded-full border border-mint-ink bg-spring-mint px-3 text-[12px] font-bold text-mint-ink transition-colors hover:bg-spring-mint-hover disabled:opacity-45"
                    >
                      2. Kirim ke Supplier
                    </button>
                    <button
                      type="button"
                      disabled={busy || !activePoId}
                      onClick={() => {
                        if (isDemoMode) {
                          setSuccessMsg(
                            "Penerimaan PO demo tercatat. Masuk akun untuk konfirmasi ke batch FEFO live."
                          );
                          return;
                        }
                        void runAction(async () => {
                          await pesananApi.penerimaan(activePoId, {});
                          await syncFromBackend();
                        }, "Penerimaan PO dicatat sebagai draf impor stok.");
                      }}
                      className="min-h-[40px] rounded-full bg-mint-ink px-3 text-[12px] font-semibold text-mint-on-dark transition-colors hover:bg-mint-ink-hover disabled:opacity-45"
                    >
                      3. Catat Barang Datang
                    </button>
                  </div>

                  {/* Aksi Sekunder Draf & Pembatalan (terpisah agar aman dari salah klik) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline/80 pt-2.5">
                    <AppTooltip content="Perbarui draf PO memakai bahan, jumlah, dan harga di atas.">
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !activePoId ||
                          !poBahanId ||
                          !canUseOwnerControls
                        }
                        onClick={handleUpdatePoDraft}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-3.5 text-[12px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle disabled:opacity-45"
                      >
                        <PencilSimple
                          size={13}
                          weight="bold"
                          aria-hidden="true"
                        />
                        <span>Ubah Item Draf</span>
                      </button>
                    </AppTooltip>
                    {!confirmCancelPo ? (
                      <button
                        type="button"
                        disabled={busy || !activePoId || !canUseOwnerControls}
                        onClick={() => setConfirmCancelPo(true)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-3.5 text-[12px] font-semibold text-mint-muted transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-45"
                      >
                        <Trash size={13} weight="bold" aria-hidden="true" />
                        <span>Batalkan PO</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-3 py-1">
                        <span className="text-[11px] font-semibold text-red-700">
                          Yakin batalkan PO?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelPo(false)}
                          className="min-h-[28px] rounded-full border border-mint-outline bg-mint-card px-2.5 text-[11px] font-semibold text-mint-ink"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={busy || !activePoId || !canUseOwnerControls}
                          onClick={() => {
                            setConfirmCancelPo(false);
                            if (isDemoMode) {
                              setActivePoId("");
                              setSuccessMsg("Draf PO demo dibatalkan.");
                              return;
                            }
                            void runAction(async () => {
                              await pesananApi.batal(activePoId);
                              setActivePoId("");
                              await syncFromBackend();
                            }, "Pesanan dibatalkan.");
                          }}
                          className="min-h-[28px] rounded-full bg-red-600 px-3 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-45"
                        >
                          Ya, Batalkan
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: MASTER DATA & HPP SNAPSHOT */}
          {activeTab === "master" && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
              {/* Master Bahan */}
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)]">
                <div className="flex flex-col gap-0.5">
                  <h1 className="font-display text-[19px] font-bold text-mint-ink">
                    Master Bahan ({bahanOptions.length})
                  </h1>
                  <p className="text-[12px] text-mint-muted">
                    Daftar bahan baku warung, batas stok aman, dan konversi
                    satuan nota.
                  </p>
                </div>

                <form
                  onSubmit={handleCreateBahan}
                  className="flex flex-col gap-2.5"
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="master-bahan-nama"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nama Bahan
                    </label>
                    <input
                      id="master-bahan-nama"
                      type="text"
                      required
                      value={newBahanNama}
                      onChange={(e) => setNewBahanNama(e.target.value)}
                      placeholder="Misal: Dada Ayam Fillet"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-bahan-kategori"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Kategori
                      </label>
                      <input
                        id="master-bahan-kategori"
                        type="text"
                        value={newBahanKategori}
                        onChange={(e) => setNewBahanKategori(e.target.value)}
                        placeholder="Protein / Sayur"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-bahan-satuan"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Satuan Dasar
                      </label>
                      <UnitSelect
                        id="master-bahan-satuan"
                        value={newBahanUnit}
                        options={BASE_UNITS}
                        onChange={(v) => setNewBahanUnit(v as BaseUnit)}
                        className="min-h-[40px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-bahan-min"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Stok Minimum ({newBahanUnit})
                      </label>
                      <input
                        id="master-bahan-min"
                        type="number"
                        min={0}
                        value={newBahanMin}
                        onChange={(e) => setNewBahanMin(e.target.value)}
                        placeholder="1000"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-bahan-umur"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Umur Simpan (Hari)
                      </label>
                      <input
                        id="master-bahan-umur"
                        type="number"
                        min={1}
                        value={newBahanUmur}
                        onChange={(e) => setNewBahanUmur(e.target.value)}
                        placeholder="3"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="mt-1 min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                  >
                    Tambah Bahan Baru
                  </button>
                </form>

                {/* Alias & Konversi */}
                <div className="flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle/75 p-3.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-bold text-mint-ink">
                      Alias &amp; Konversi Satuan
                    </span>
                    <span className="text-[11px] text-mint-muted">
                      Cocokkan nama atau satuan di nota belanja ke satuan dasar.
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="alias-bahan-select"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Pilih Bahan
                    </label>
                    <div className="flex items-center gap-2">
                      <AppSelect
                        id="alias-bahan-select"
                        value={aliasBahanId}
                        onChange={setAliasBahanId}
                        options={[
                          { value: "", label: "Pilih bahan" },
                          ...bahanOptions.map((b) => ({
                            value: b.id,
                            label: `${b.nama} (${b.satuan})`,
                          })),
                        ]}
                        wrapperClassName="min-w-0 flex-1"
                        className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={
                          busy || !selectedMasterBahan || !canUseOwnerControls
                        }
                        onClick={() => {
                          setConfirmDeactivateBahan(false);
                          setEditBahanModalOpen(true);
                        }}
                        aria-label="Edit nama dan detail bahan"
                        title="Ubah nama, kategori, stok minimum, umur simpan, atau nonaktifkan bahan"
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[10px] border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle disabled:opacity-45"
                      >
                        <PencilSimple
                          size={14}
                          weight="bold"
                          aria-hidden="true"
                        />
                        <span>Edit Bahan</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="alias-bahan-text"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Nama Lain di Nota (Alias)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="alias-bahan-text"
                        type="text"
                        value={aliasText}
                        onChange={(e) => setAliasText(e.target.value)}
                        placeholder="Misal: ayam dada"
                        className="min-h-[38px] flex-1 rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !canUseOwnerControls ||
                          !aliasBahanId ||
                          !aliasText.trim()
                        }
                        onClick={() => {
                          if (isDemoMode) {
                            setSuccessMsg(
                              `Alias "${aliasText.trim()}" dicatat (Mode Demo).`
                            );
                            setAliasText("");
                            return;
                          }
                          void runAction(async () => {
                            await bahanApi.addAlias(
                              aliasBahanId,
                              aliasText.trim()
                            );
                            setAliasText("");
                          }, "Alias bahan ditambahkan.");
                        }}
                        className="shrink-0 rounded-full border border-mint-ink bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-canvas disabled:opacity-45"
                      >
                        + Alias
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="konv-satuan"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Satuan Beli
                      </label>
                      <UnitSelect
                        id="konv-satuan"
                        value={konvSatuan}
                        onChange={setKonvSatuan}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="konv-faktor"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-ink"
                      >
                        <span>Isi (Satuan Dasar)</span>
                        <InfoTooltip
                          label="Penjelasan isi satuan dasar"
                          content="Jumlah satuan dasar per 1 kemasan (misal 1 kg = 1000 gram)."
                        />
                      </label>
                      <input
                        id="konv-faktor"
                        type="number"
                        min={0.01}
                        step="any"
                        value={konvFaktor}
                        onChange={(e) => setKonvFaktor(e.target.value)}
                        placeholder="1000"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !canUseOwnerControls || !aliasBahanId}
                    onClick={() => {
                      if (isDemoMode) {
                        setSuccessMsg(
                          `Konversi 1 ${konvSatuan} = ${konvFaktor} satuan dasar dicatat (Mode Demo).`
                        );
                        return;
                      }
                      void runAction(async () => {
                        await bahanApi.addKonversi(
                          aliasBahanId,
                          konvSatuan,
                          Number(konvFaktor) || 1
                        );
                      }, "Konversi satuan disimpan.");
                    }}
                    className="min-h-[38px] rounded-full border border-mint-ink bg-spring-mint text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-45"
                  >
                    + Simpan Konversi Satuan
                  </button>
                </div>
              </section>

              {/* Master Menu & Resep + HPP Snapshot */}
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)]">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-[19px] font-bold text-mint-ink">
                    Master Menu &amp; Resep ({menuOptions.length})
                  </h2>
                  <p className="text-[12px] text-mint-muted">
                    Kelola menu jualan, takaran resep per porsi, dan panduan
                    masak AI.
                  </p>
                </div>

                <form
                  onSubmit={handleCreateMenu}
                  className="flex flex-col gap-2.5"
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="master-menu-nama"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nama Menu
                    </label>
                    <input
                      id="master-menu-nama"
                      type="text"
                      required
                      value={newMenuNama}
                      onChange={(e) => setNewMenuNama(e.target.value)}
                      placeholder="Misal: Ayam Suwir Kemangi"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="master-menu-kategori"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Kategori Menu
                    </label>
                    <input
                      id="master-menu-kategori"
                      type="text"
                      value={newMenuKategori}
                      onChange={(e) => setNewMenuKategori(e.target.value)}
                      placeholder="Lauk Utama / Sayur / Minuman"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-menu-harga"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Harga Jual (Rp)
                      </label>
                      <input
                        id="master-menu-harga"
                        type="number"
                        min={0}
                        value={newMenuHarga}
                        onChange={(e) => setNewMenuHarga(e.target.value)}
                        placeholder="16000"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-menu-margin"
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-mint-ink"
                      >
                        <span>Target Margin (%)</span>
                        <InfoTooltip
                          label="Penjelasan target margin"
                          content="Persentase keuntungan target untuk menghitung saran harga jual."
                        />
                      </label>
                      <input
                        id="master-menu-margin"
                        type="number"
                        min={1}
                        max={90}
                        value={newMenuMargin}
                        onChange={(e) => setNewMenuMargin(e.target.value)}
                        placeholder="40"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="mt-1 min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                  >
                    Tambah Menu Baru
                  </button>
                </form>

                {/* Tambah/Update Resep */}
                <div className="flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle/75 p-3.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-bold text-mint-ink">
                      Atur Komposisi Resep &amp; AI Menu
                    </span>
                    <span className="text-[11px] text-mint-muted">
                      Pilih menu untuk mengatur takaran bahan atau membuat
                      panduan masak AI.
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="resep-menu-select"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Pilih Menu
                    </label>
                    <div className="flex items-center gap-2">
                      <AppSelect
                        id="resep-menu-select"
                        value={resepMenuId}
                        onChange={setResepMenuId}
                        options={[
                          { value: "", label: "Pilih menu" },
                          ...menuOptions.map((m) => ({
                            value: m.id,
                            label: `${m.nama} (${formatRupiah(m.hargaJual)})`,
                          })),
                        ]}
                        wrapperClassName="min-w-0 flex-1"
                        className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={
                          busy || !selectedMasterMenu || !canUseOwnerControls
                        }
                        onClick={() => {
                          setConfirmDeactivateMenu(false);
                          setEditMenuModalOpen(true);
                        }}
                        aria-label="Edit nama dan detail menu"
                        title="Ubah nama, kategori, harga jual, atau nonaktifkan menu"
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[10px] border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle disabled:opacity-45"
                      >
                        <PencilSimple
                          size={14}
                          weight="bold"
                          aria-hidden="true"
                        />
                        <span>Edit Menu</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="resep-bahan-select"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Bahan yang Dipakai
                    </label>
                    <AppSelect
                      id="resep-bahan-select"
                      value={resepBahanId}
                      onChange={(nextId) => {
                        setResepBahanId(nextId);
                        const found = bahanOptions.find((b) => b.id === nextId);
                        if (
                          found &&
                          (found.satuan === "gram" ||
                            found.satuan === "ml" ||
                            found.satuan === "pcs")
                        ) {
                          setResepUnit(found.satuan);
                        }
                      }}
                      options={[
                        { value: "", label: "Pilih bahan" },
                        ...bahanOptions.map((b) => ({
                          value: b.id,
                          label: `${b.nama} (${b.satuan})`,
                        })),
                      ]}
                      className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="resep-qty-input"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Takaran Bahan
                      </label>
                      <input
                        id="resep-qty-input"
                        type="number"
                        min={0.01}
                        step="any"
                        value={resepQty}
                        onChange={(e) => setResepQty(e.target.value)}
                        placeholder="500"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="resep-unit-select"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Satuan
                      </label>
                      <UnitSelect
                        id="resep-unit-select"
                        value={resepUnit}
                        options={BASE_UNITS}
                        onChange={(v) => setResepUnit(v as BaseUnit)}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      busy ||
                      !canUseOwnerControls ||
                      !resepMenuId ||
                      !resepBahanId
                    }
                    onClick={() => {
                      if (isDemoMode) {
                        setSuccessMsg(
                          "Komposisi resep demo diperbarui. Masuk sebagai Pemilik untuk menyimpan ke server."
                        );
                        return;
                      }
                      void runAction(async () => {
                        await menuApi.updateResep(resepMenuId, [
                          {
                            bahanId: resepBahanId,
                            qty: Number(resepQty) || 100,
                            satuanDasar: resepUnit,
                          },
                        ]);
                        await syncFromBackend();
                      }, "Komposisi resep berhasil diperbarui.");
                    }}
                    className="min-h-[38px] rounded-full border border-mint-ink bg-spring-mint text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-45"
                  >
                    Simpan Komposisi Resep
                  </button>
                </div>

                {/* Detail AI Menu: Buat Panduan Masak */}
                <MenuAiDetailPanel
                  menu={selectedMasterMenu}
                  isDemoMode={isDemoMode}
                  canUseOwnerControls={canUseOwnerControls}
                  onRefreshMenus={syncFromBackend}
                  onNotifySuccess={(msg) => {
                    setErrorMsg("");
                    setSuccessMsg(msg);
                  }}
                  onNotifyError={(msg) => {
                    setSuccessMsg("");
                    setErrorMsg(msg);
                  }}
                />

                {/* HPP Snapshots */}
                {hppSnapshots.length > 0 && (
                  <div className="border-t border-mint-outline pt-3 text-[12px]">
                    <span className="font-bold text-mint-muted">
                      Snapshot HPP Terakhir ({hppSnapshots.length})
                    </span>
                    <ul className="mt-1.5 flex max-h-[120px] flex-col gap-1 overflow-y-auto">
                      {hppSnapshots.slice(0, 6).map((s) => {
                        const rec = s as unknown as Record<string, unknown>;
                        const rawHpp =
                          s.hppPerPorsi ??
                          rec.hppPerPorsiRp ??
                          rec.hpp_per_porsi ??
                          rec.hppTotal ??
                          rec.hpp;
                        const numHpp = Number(rawHpp);
                        const resolvedNama =
                          s.menuNama ||
                          liveMenus.find((m) => m.id === s.menuId)?.nama ||
                          recipes.find((r) => r.id === s.menuId)?.nama ||
                          `Menu #${s.menuId.slice(0, 6)}`;
                        const rawDate =
                          s.createdAt ??
                          (rec.dibuatPada as string | undefined) ??
                          (rec.dihitungPada as string | undefined);
                        const parsedDate = rawDate ? new Date(rawDate) : null;
                        const dateTag =
                          parsedDate && !Number.isNaN(parsedDate.getTime())
                            ? parsedDate.toLocaleDateString("id-ID", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "";
                        return (
                          <li
                            key={s.id}
                            className="flex items-center justify-between gap-2 rounded-[10px] bg-mint-subtle px-2.5 py-1"
                          >
                            <AppTooltip
                              content={`${resolvedNama}${dateTag ? ` (${dateTag})` : ""} · Modal bahan per porsi`}
                              className="min-w-0 flex-1"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-medium text-mint-ink">
                                  {resolvedNama}
                                </span>
                                {dateTag && (
                                  <span className="shrink-0 text-[10px] text-mint-muted">
                                    {dateTag}
                                  </span>
                                )}
                              </span>
                            </AppTooltip>
                            <span className="shrink-0 font-bold tabular-nums text-mint-ink">
                              {Number.isFinite(numHpp) && numHpp > 0
                                ? formatRupiah(numHpp)
                                : "-"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>

              {/* Master Supplier */}
              <section className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)]">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-[19px] font-bold text-mint-ink">
                    Master Supplier ({supplierOptions.length})
                  </h2>
                  <p className="text-[12px] text-mint-muted">
                    Catat supplier langganan, minimal belanja, ongkir, dan
                    daftar harganya.
                  </p>
                </div>

                <form
                  onSubmit={handleCreateSupplier}
                  className="flex flex-col gap-2.5"
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="master-sup-nama"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nama Supplier / Toko
                    </label>
                    <input
                      id="master-sup-nama"
                      type="text"
                      required
                      value={newSupNama}
                      onChange={(e) => setNewSupNama(e.target.value)}
                      placeholder="Misal: Agen Sembako Barokah"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="master-sup-wa"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nomor WhatsApp Supplier
                    </label>
                    <input
                      id="master-sup-wa"
                      type="text"
                      value={newSupWa}
                      onChange={(e) => setNewSupWa(e.target.value)}
                      placeholder="6281234567890"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-sup-lead"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-ink"
                      >
                        <span>Kirim (Hari)</span>
                        <InfoTooltip
                          label="Penjelasan waktu kirim supplier"
                          content="Perkiraan hari pengiriman sejak pesanan dikirim ke supplier."
                        />
                      </label>
                      <input
                        id="master-sup-lead"
                        type="number"
                        min={0}
                        value={newSupLead}
                        onChange={(e) => setNewSupLead(e.target.value)}
                        placeholder="1"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-sup-min"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Min. Belanja
                      </label>
                      <input
                        id="master-sup-min"
                        type="number"
                        min={0}
                        value={newSupMinOrder}
                        onChange={(e) => setNewSupMinOrder(e.target.value)}
                        placeholder="100000"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="master-sup-ongkir"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Ongkir (Rp)
                      </label>
                      <input
                        id="master-sup-ongkir"
                        type="number"
                        min={0}
                        value={newSupOngkir}
                        onChange={(e) => setNewSupOngkir(e.target.value)}
                        placeholder="10000"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="mt-1 min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                  >
                    Tambah Supplier Baru
                  </button>
                </form>

                {/* Harga Kemasan Supplier */}
                <div className="flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle/75 p-3.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-bold text-mint-ink">
                      Catat Harga Bahan Supplier
                    </span>
                    <span className="text-[11px] text-mint-muted">
                      Dipakai sistem untuk membandingkan supplier termurah saat
                      restock.
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="sup-harga-supplier"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Pilih Supplier
                    </label>
                    <div className="flex items-center gap-2">
                      <AppSelect
                        id="sup-harga-supplier"
                        value={supHargaSupId}
                        onChange={setSupHargaSupId}
                        options={[
                          { value: "", label: "Pilih supplier" },
                          ...supplierOptions.map((s) => ({
                            value: s.id,
                            label: s.nama,
                          })),
                        ]}
                        wrapperClassName="min-w-0 flex-1"
                        className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !selectedMasterSupplier ||
                          !canUseOwnerControls
                        }
                        onClick={() => {
                          setConfirmDeactivateSup(false);
                          setEditSupModalOpen(true);
                        }}
                        aria-label="Edit nama dan detail supplier"
                        title="Ubah nama, kontak WA, lead time, minimal order, ongkir, atau nonaktifkan supplier"
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[10px] border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle disabled:opacity-45"
                      >
                        <PencilSimple
                          size={14}
                          weight="bold"
                          aria-hidden="true"
                        />
                        <span>Edit Supplier</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="sup-harga-bahan"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Pilih Bahan
                    </label>
                    <AppSelect
                      id="sup-harga-bahan"
                      value={supHargaBahanId}
                      onChange={setSupHargaBahanId}
                      options={[
                        { value: "", label: "Pilih bahan" },
                        ...bahanOptions.map((b) => ({
                          value: b.id,
                          label: `${b.nama} (${b.satuan})`,
                        })),
                      ]}
                      className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="sup-harga-nominal"
                      className="text-[11px] font-semibold text-mint-ink"
                    >
                      Harga per Kemasan (Rp)
                    </label>
                    <input
                      id="sup-harga-nominal"
                      type="number"
                      min={0}
                      value={supHargaNominal}
                      onChange={(e) => setSupHargaNominal(e.target.value)}
                      placeholder="45000"
                      className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="sup-harga-kemasan"
                        className="text-[11px] font-semibold text-mint-ink"
                      >
                        Satuan Kemasan
                      </label>
                      <UnitSelect
                        id="sup-harga-kemasan"
                        value={supHargaKemasan}
                        onChange={setSupHargaKemasan}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="sup-harga-isi"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-ink"
                      >
                        <span>Isi (Satuan Dasar)</span>
                        <InfoTooltip
                          label="Penjelasan isi kemasan"
                          content="Jumlah satuan dasar per 1 kemasan (misal 1 kg = 1000 gram)."
                        />
                      </label>
                      <input
                        id="sup-harga-isi"
                        type="number"
                        min={1}
                        value={supHargaIsiDasar}
                        onChange={(e) => setSupHargaIsiDasar(e.target.value)}
                        placeholder="1000"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px] tabular-nums focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !canUseOwnerControls ||
                      !supHargaSupId ||
                      !supHargaBahanId
                    }
                    onClick={() => {
                      if (isDemoMode) {
                        setSuccessMsg(
                          "Harga bahan supplier dicatat (Mode Demo)."
                        );
                        return;
                      }
                      void runAction(async () => {
                        await supplierApi.addHarga(supHargaSupId, {
                          bahanId: supHargaBahanId,
                          harga: Number(supHargaNominal) || 0,
                          satuanKemasan: supHargaKemasan,
                          isiKemasanSatuanDasar:
                            Number(supHargaIsiDasar) || 1000,
                        });
                        await syncFromBackend();
                      }, "Harga supplier berhasil dicatat.");
                    }}
                    className="min-h-[38px] rounded-full border border-mint-ink bg-spring-mint text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-45"
                  >
                    Simpan Harga Supplier
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: PENGATURAN, STAF & AUDIT */}
          {activeTab === "sistem" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Pengaturan & Health */}
              <section className="flex flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-display text-[19px] font-bold text-mint-ink">
                    Pengaturan Warung
                  </h1>
                </div>

                <form
                  onSubmit={handleSavePengaturan}
                  className="flex flex-col gap-3"
                >
                  <p className="text-[12px] text-mint-muted">
                    Informasi dasar warung yang tampil di menu publik dan
                    pengingat bahan kritis.
                  </p>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="cfg-nama-warung"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nama Warung
                    </label>
                    <input
                      id="cfg-nama-warung"
                      type="text"
                      required
                      value={cfgNamaWarung}
                      onChange={(e) => setCfgNamaWarung(e.target.value)}
                      placeholder="Contoh: Warung Makan Ibu Sari"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="cfg-alamat-warung"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Alamat Warung
                    </label>
                    <input
                      id="cfg-alamat-warung"
                      type="text"
                      value={cfgAlamat}
                      onChange={(e) => setCfgAlamat(e.target.value)}
                      placeholder="Contoh: Jl. Babakan Raya No. 18, Bogor"
                      className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="cfg-jam-buka"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Jam Buka
                      </label>
                      <input
                        id="cfg-jam-buka"
                        type="text"
                        value={cfgJamBuka}
                        onChange={(e) => setCfgJamBuka(e.target.value)}
                        placeholder="07.00 - 20.00 WIB"
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="cfg-ambang-hari"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Ambang Bahan Kritis (Hari)
                      </label>
                      <input
                        id="cfg-ambang-hari"
                        type="number"
                        min={1}
                        max={14}
                        value={cfgAmbangHari}
                        onChange={(e) => setCfgAmbangHari(e.target.value)}
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="cfg-zona-waktu"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Zona Waktu
                    </label>
                    <AppSelect
                      id="cfg-zona-waktu"
                      value={cfgZonaWaktu}
                      onChange={setCfgZonaWaktu}
                      options={[
                        { value: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
                        {
                          value: "Asia/Makassar",
                          label: "WITA (Asia/Makassar)",
                        },
                        { value: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
                      ]}
                      className="min-h-[40px] rounded-[12px] px-3 text-[13px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="mt-1 min-h-[42px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark transition-colors hover:bg-mint-ink-hover disabled:opacity-50"
                  >
                    {canUseOwnerControls
                      ? "Simpan Pengaturan"
                      : "Khusus Pemilik"}
                  </button>
                </form>

                {/* Pengaturan Evaluasi Harian */}
                <form
                  onSubmit={handleSaveEvaluasiPengaturan}
                  className="mt-2 flex flex-col gap-2.5 border-t border-mint-outline pt-4"
                >
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-display text-[16px] font-bold text-mint-ink">
                      Pengaturan Evaluasi Harian
                    </h2>
                    <p className="text-[11px] text-mint-muted">
                      Atur jadwal tutup hari dan batas ronde kuesioner adaptif.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
                    <input
                      type="checkbox"
                      checked={evalAktif}
                      onChange={(e) => setEvalAktif(e.target.checked)}
                    />
                    <span>Aktifkan Evaluasi Harian Adaptif</span>
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="cfg-eval-jam"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Jam Tutup Hari
                      </label>
                      <input
                        id="cfg-eval-jam"
                        type="time"
                        value={evalJam}
                        onChange={(e) => setEvalJam(e.target.value)}
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="cfg-eval-ronde"
                        className="text-[12px] font-semibold text-mint-ink"
                      >
                        Maks. Ronde Tanya
                      </label>
                      <input
                        id="cfg-eval-ronde"
                        type="number"
                        min={1}
                        max={3}
                        value={evalMaksRonde}
                        onChange={(e) => setEvalMaksRonde(e.target.value)}
                        className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
                    <input
                      type="checkbox"
                      checked={evalAutoHarga}
                      onChange={(e) => setEvalAutoHarga(e.target.checked)}
                    />
                    <span>Tampilkan usulan penyesuaian harga otomatis</span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="mt-0.5 min-h-[40px] rounded-[28px] border border-mint-ink bg-spring-mint px-4 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-spring-mint-hover disabled:opacity-50"
                  >
                    {canUseOwnerControls
                      ? "Simpan Pengaturan Evaluasi"
                      : "Khusus Pemilik"}
                  </button>
                </form>

                {/* Manajemen Staf */}
                <div className="mt-2 flex flex-col gap-2.5 border-t border-mint-outline pt-4">
                  <h2 className="font-display text-[17px] font-bold text-mint-ink">
                    Kelola Akun Staf &amp; Pemilik
                  </h2>
                  <form
                    onSubmit={handleCreateStaff}
                    className="flex flex-col gap-2"
                  >
                    <input
                      aria-label="Nama staf baru"
                      type="text"
                      required
                      value={staffNama}
                      onChange={(e) => setStaffNama(e.target.value)}
                      placeholder="Nama lengkap"
                      className="min-h-[38px] rounded-[10px] border border-mint-outline px-3 text-[12px]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        aria-label="Email staf baru"
                        type="email"
                        required
                        value={staffEmail}
                        onChange={(e) => setStaffEmail(e.target.value)}
                        placeholder="staf@warung.id"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline px-3 text-[12px]"
                      />
                      <input
                        aria-label="Kata sandi staf baru"
                        type="password"
                        required
                        minLength={8}
                        value={staffPass}
                        onChange={(e) => setStaffPass(e.target.value)}
                        placeholder="Sandi (min 8)"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline px-3 text-[12px]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <AppSelect
                        ariaLabel="Peran akun"
                        value={staffPeran}
                        onChange={(v) => setStaffPeran(v as "staf" | "pemilik")}
                        options={[
                          { value: "staf", label: "Staf Dapur" },
                          { value: "pemilik", label: "Pemilik" },
                        ]}
                        className="min-h-[38px] rounded-[10px] px-2.5 text-[12px]"
                      />
                      <input
                        aria-label="Kontak staf"
                        type="text"
                        value={staffKontak}
                        onChange={(e) => setStaffKontak(e.target.value)}
                        placeholder="WA (opsional)"
                        className="min-h-[38px] rounded-[10px] border border-mint-outline px-3 text-[12px]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !canUseOwnerControls}
                      className="min-h-[40px] rounded-[28px] border border-mint-ink bg-spring-mint text-[13px] font-semibold text-mint-ink disabled:opacity-45"
                    >
                      Buat Akun Pengguna
                    </button>
                  </form>

                  <details className="rounded-[12px] border border-mint-outline bg-mint-subtle px-3 py-2">
                    <summary className="cursor-pointer select-none text-[12px] font-semibold text-mint-muted hover:text-mint-ink">
                      Pengaturan Lanjutan: Ubah Status Akun (via ID)
                    </summary>
                    <div className="mt-2 flex gap-1.5">
                      <input
                        aria-label="ID pengguna untuk ubah status"
                        type="text"
                        value={toggleUserId}
                        onChange={(e) => setToggleUserId(e.target.value)}
                        placeholder="User ID (UUID)"
                        className="min-h-[36px] flex-1 rounded-[10px] border border-mint-outline bg-mint-card px-2.5 font-mono text-[11px]"
                      />
                      <AppSelect
                        ariaLabel="Status aktif pengguna"
                        value={toggleUserAktif ? "true" : "false"}
                        onChange={(v) => setToggleUserAktif(v === "true")}
                        options={[
                          { value: "true", label: "Aktifkan" },
                          { value: "false", label: "Nonaktifkan" },
                        ]}
                        wrapperClassName="w-[126px] shrink-0"
                        className="min-h-[36px] rounded-[10px] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={
                          busy || !canUseOwnerControls || !toggleUserId.trim()
                        }
                        onClick={() => {
                          if (isDemoMode) {
                            setErrorMsg(
                              "Ubah status pengguna memerlukan login akun Pemilik."
                            );
                            return;
                          }
                          void runAction(async () => {
                            await authApi.updateUserStatus(
                              toggleUserId.trim(),
                              toggleUserAktif
                            );
                          }, "Status pengguna berhasil diperbarui.");
                        }}
                        className="rounded-full bg-mint-ink px-3 text-[12px] font-semibold text-mint-on-dark disabled:opacity-45"
                      >
                        Ubah
                      </button>
                    </div>
                  </details>
                </div>
              </section>

              {/* Audit Trail */}
              <section className="flex flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-[19px] font-bold text-mint-ink">
                      Riwayat Aktivitas &amp; Keamanan
                    </h2>
                    <p className="text-[12px] text-mint-muted">
                      Catatan aktivitas otomatis untuk memantau perubahan stok,
                      harga, dan persetujuan pemilik.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !canUseOwnerControls}
                    onClick={() => {
                      if (isDemoMode) {
                        setAuditVerifyMsg(
                          "Mode Demo: verifikasi rantai hash audit aktif saat login sebagai Pemilik."
                        );
                        return;
                      }
                      void runAction(async () => {
                        const v = await auditApi.verify();
                        setAuditVerifyMsg(
                          v.valid === false
                            ? "Peringatan: ditemukan ketidaksesuaian rantai hash audit."
                            : `Integritas audit terverifikasi (${v.checked ?? auditLogs.length} entri valid).`
                        );
                      });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-4 text-[12px] font-semibold text-mint-ink disabled:opacity-45"
                  >
                    <ShieldCheck size={15} weight="bold" aria-hidden="true" />
                    <span>Verifikasi Rantai Audit</span>
                  </button>
                </div>

                {auditVerifyMsg && (
                  <div className="rounded-[14px] border border-mint-ink bg-mint-canvas px-3.5 py-2 text-[12px] font-semibold text-mint-ink">
                    {auditVerifyMsg}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    aria-label="Filter aksi audit"
                    type="text"
                    value={auditFilterAksi}
                    onChange={(e) => setAuditFilterAksi(e.target.value)}
                    placeholder="Filter berdasarkan aksi (mis: APPROVAL_DECIDED)"
                    className="min-h-[40px] flex-1 rounded-[12px] border border-mint-outline px-3 text-[13px]"
                  />
                  <button
                    type="button"
                    disabled={busy || !canUseOwnerControls}
                    onClick={() => {
                      if (isDemoMode) {
                        setAuditVerifyMsg(
                          "Masuk akun Pemilik untuk menarik catatan audit dari database live."
                        );
                        return;
                      }
                      void runAction(async () => {
                        const res = await auditApi.list({
                          limit: 30,
                          aksi: auditFilterAksi || undefined,
                        });
                        setAuditLogs(extractArray(res));
                      });
                    }}
                    className="min-h-[40px] rounded-[28px] bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark disabled:opacity-45"
                  >
                    {busy ? (
                      <CircleNotch size={15} className="animate-spin" />
                    ) : (
                      "Muat"
                    )}
                  </button>
                </div>

                {auditLogs.length === 0 ? (
                  <p className="rounded-[16px] border border-mint-outline bg-mint-subtle p-5 text-center text-[13px] text-mint-muted">
                    {isOwner
                      ? "Belum ada catatan audit yang cocok."
                      : "Catatan audit live tersedia setelah login sebagai Pemilik."}
                  </p>
                ) : (
                  <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col gap-1 rounded-[14px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <AppTooltip content="Jenis aksi sistem dan data yang berubah pada waktu tersebut.">
                            <span
                              tabIndex={0}
                              className="font-mono font-bold text-mint-ink"
                            >
                              {log.aksi ?? "ACTION"} · {log.entitas ?? "-"}
                            </span>
                          </AppTooltip>
                          <span className="text-[11px] text-mint-muted">
                            {log.createdAt?.slice(0, 19).replace("T", " ") ??
                              ""}
                          </span>
                        </div>
                        {log.ringkasan && (
                          <p className="text-mint-muted">{log.ringkasan}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
            </>
          )}
        </main>
      </div>

      {editMenuModalOpen &&
        selectedMasterMenu &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-menu-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEditMenuModalOpen(false);
                setConfirmDeactivateMenu(false);
              }
            }}
          >
            <div className="dash-fade flex w-full max-w-[460px] flex-col gap-4 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
              <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
                <div className="flex flex-col gap-1">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    <PencilSimple size={12} weight="bold" aria-hidden="true" />
                    <span>Edit Master Menu</span>
                  </span>
                  <h2
                    id="modal-edit-menu-title"
                    className="font-display text-[19px] font-bold leading-tight text-mint-ink"
                  >
                    {selectedMasterMenu.nama}
                  </h2>
                </div>
                <AppTooltip content="Tutup jendela (Esc)">
                  <button
                    type="button"
                    onClick={() => {
                      setEditMenuModalOpen(false);
                      setConfirmDeactivateMenu(false);
                    }}
                    aria-label="Tutup dialog edit menu"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                  >
                    <X size={16} weight="bold" aria-hidden="true" />
                  </button>
                </AppTooltip>
              </header>

              <form onSubmit={handleUpdateMenu} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-menu-nama"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Nama Menu
                  </label>
                  <input
                    id="edit-menu-nama"
                    type="text"
                    required
                    value={editMenuNama}
                    onChange={(e) => setEditMenuNama(e.target.value)}
                    placeholder="Masukkan nama menu baru"
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] font-medium text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-menu-kategori"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Kategori
                    </label>
                    <input
                      id="edit-menu-kategori"
                      type="text"
                      value={editMenuKategori}
                      onChange={(e) => setEditMenuKategori(e.target.value)}
                      placeholder="Lauk Utama"
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-menu-harga"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Harga Jual (Rp)
                    </label>
                    <input
                      id="edit-menu-harga"
                      type="number"
                      min={1000}
                      value={editMenuHarga}
                      onChange={(e) => setEditMenuHarga(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditMenuModalOpen(false);
                      setConfirmDeactivateMenu(false);
                    }}
                    className="min-h-[42px] rounded-full border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="min-h-[42px] rounded-full bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-45"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>

              <div className="border-t border-mint-outline pt-3">
                {!confirmDeactivateMenu ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] text-mint-muted">
                      Tidak ingin memakai menu ini lagi?
                    </span>
                    <button
                      type="button"
                      disabled={busy || !canUseOwnerControls}
                      onClick={() => setConfirmDeactivateMenu(true)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-red-200 bg-mint-card px-3.5 text-[12px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-45"
                    >
                      <Trash size={14} weight="bold" aria-hidden="true" />
                      <span>Nonaktifkan Menu</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-[14px] border border-red-200 bg-red-50/70 p-3">
                    <p className="text-[12px] font-semibold text-red-700">
                      Yakin menonaktifkan &ldquo;{selectedMasterMenu.nama}
                      &rdquo;? Menu ini akan disembunyikan dari daftar aktif.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeactivateMenu(false)}
                        className="min-h-[34px] rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-subtle"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busy || !canUseOwnerControls}
                        onClick={handleDeactivateMenu}
                        className="min-h-[34px] rounded-full bg-red-600 px-3.5 text-[12px] font-semibold text-white hover:bg-red-700 disabled:opacity-45"
                      >
                        Ya, Nonaktifkan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {editBahanModalOpen &&
        selectedMasterBahan &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-bahan-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEditBahanModalOpen(false);
                setConfirmDeactivateBahan(false);
              }
            }}
          >
            <div className="dash-fade flex w-full max-w-[460px] flex-col gap-4 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
              <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
                <div className="flex flex-col gap-1">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    <PencilSimple size={12} weight="bold" aria-hidden="true" />
                    <span>Edit Master Bahan</span>
                  </span>
                  <h2
                    id="modal-edit-bahan-title"
                    className="font-display text-[19px] font-bold leading-tight text-mint-ink"
                  >
                    {selectedMasterBahan.nama}
                  </h2>
                </div>
                <AppTooltip content="Tutup jendela (Esc)">
                  <button
                    type="button"
                    onClick={() => {
                      setEditBahanModalOpen(false);
                      setConfirmDeactivateBahan(false);
                    }}
                    aria-label="Tutup dialog edit bahan"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                  >
                    <X size={16} weight="bold" aria-hidden="true" />
                  </button>
                </AppTooltip>
              </header>

              <form onSubmit={handleUpdateBahan} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-bahan-nama"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Nama Bahan
                  </label>
                  <input
                    id="edit-bahan-nama"
                    type="text"
                    required
                    value={editBahanNama}
                    onChange={(e) => setEditBahanNama(e.target.value)}
                    placeholder="Masukkan nama bahan baru"
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] font-medium text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-bahan-kategori"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Kategori
                  </label>
                  <input
                    id="edit-bahan-kategori"
                    type="text"
                    value={editBahanKategori}
                    onChange={(e) => setEditBahanKategori(e.target.value)}
                    placeholder="Protein, Sayur, Sembako..."
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-bahan-min"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Stok Minimum ({selectedMasterBahan.satuanDasar})
                    </label>
                    <input
                      id="edit-bahan-min"
                      type="number"
                      min={0}
                      value={editBahanMin}
                      onChange={(e) => setEditBahanMin(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-bahan-umur"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Umur Simpan (Hari)
                    </label>
                    <input
                      id="edit-bahan-umur"
                      type="number"
                      min={1}
                      value={editBahanUmur}
                      onChange={(e) => setEditBahanUmur(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditBahanModalOpen(false);
                      setConfirmDeactivateBahan(false);
                    }}
                    className="min-h-[42px] rounded-full border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="min-h-[42px] rounded-full bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-45"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>

              <div className="border-t border-mint-outline pt-3">
                {!confirmDeactivateBahan ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] text-mint-muted">
                      Tidak ingin memakai bahan ini lagi?
                    </span>
                    <button
                      type="button"
                      disabled={busy || !canUseOwnerControls}
                      onClick={() => setConfirmDeactivateBahan(true)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-red-200 bg-mint-card px-3.5 text-[12px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-45"
                    >
                      <Trash size={14} weight="bold" aria-hidden="true" />
                      <span>Nonaktifkan Bahan</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-[14px] border border-red-200 bg-red-50/70 p-3">
                    <p className="text-[12px] font-semibold text-red-700">
                      Yakin menonaktifkan &ldquo;{selectedMasterBahan.nama}
                      &rdquo;? Bahan ini akan disembunyikan dari daftar aktif.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeactivateBahan(false)}
                        className="min-h-[34px] rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-subtle"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busy || !canUseOwnerControls}
                        onClick={handleDeactivateBahan}
                        className="min-h-[34px] rounded-full bg-red-600 px-3.5 text-[12px] font-semibold text-white hover:bg-red-700 disabled:opacity-45"
                      >
                        Ya, Nonaktifkan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {editSupModalOpen &&
        selectedMasterSupplier &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-sup-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEditSupModalOpen(false);
                setConfirmDeactivateSup(false);
              }
            }}
          >
            <div className="dash-fade flex w-full max-w-[460px] flex-col gap-4 rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
              <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
                <div className="flex flex-col gap-1">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    <PencilSimple size={12} weight="bold" aria-hidden="true" />
                    <span>Edit Master Supplier</span>
                  </span>
                  <h2
                    id="modal-edit-sup-title"
                    className="font-display text-[19px] font-bold leading-tight text-mint-ink"
                  >
                    {selectedMasterSupplier.nama}
                  </h2>
                </div>
                <AppTooltip content="Tutup jendela (Esc)">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSupModalOpen(false);
                      setConfirmDeactivateSup(false);
                    }}
                    aria-label="Tutup dialog edit supplier"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                  >
                    <X size={16} weight="bold" aria-hidden="true" />
                  </button>
                </AppTooltip>
              </header>

              <form
                onSubmit={handleUpdateSupplier}
                className="flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-sup-nama"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Nama Supplier
                  </label>
                  <input
                    id="edit-sup-nama"
                    type="text"
                    required
                    value={editSupNama}
                    onChange={(e) => setEditSupNama(e.target.value)}
                    placeholder="Masukkan nama supplier"
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] font-medium text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-sup-wa"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Kontak WhatsApp
                  </label>
                  <input
                    id="edit-sup-wa"
                    type="text"
                    value={editSupWa}
                    onChange={(e) => setEditSupWa(e.target.value)}
                    placeholder="6281234567890"
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-sup-lead"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Lead Time (Hari)
                    </label>
                    <input
                      id="edit-sup-lead"
                      type="number"
                      min={0}
                      value={editSupLead}
                      onChange={(e) => setEditSupLead(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-2.5 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-sup-min"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Min. Belanja
                    </label>
                    <input
                      id="edit-sup-min"
                      type="number"
                      min={0}
                      value={editSupMinOrder}
                      onChange={(e) => setEditSupMinOrder(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-2.5 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-sup-ongkir"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Ongkir (Rp)
                    </label>
                    <input
                      id="edit-sup-ongkir"
                      type="number"
                      min={0}
                      value={editSupOngkir}
                      onChange={(e) => setEditSupOngkir(e.target.value)}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-subtle px-2.5 text-[13px] tabular-nums text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none focus:ring-1 focus:ring-mint-ink"
                    />
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSupModalOpen(false);
                      setConfirmDeactivateSup(false);
                    }}
                    className="min-h-[42px] rounded-full border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !canUseOwnerControls}
                    className="min-h-[42px] rounded-full bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-45"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>

              <div className="border-t border-mint-outline pt-3">
                {!confirmDeactivateSup ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] text-mint-muted">
                      Tidak ingin memakai supplier ini lagi?
                    </span>
                    <button
                      type="button"
                      disabled={busy || !canUseOwnerControls}
                      onClick={() => setConfirmDeactivateSup(true)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-red-200 bg-mint-card px-3.5 text-[12px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-45"
                    >
                      <Trash size={14} weight="bold" aria-hidden="true" />
                      <span>Nonaktifkan Supplier</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-[14px] border border-red-200 bg-red-50/70 p-3">
                    <p className="text-[12px] font-semibold text-red-700">
                      Yakin menonaktifkan &ldquo;{selectedMasterSupplier.nama}
                      &rdquo;? Supplier ini akan disembunyikan dari daftar
                      aktif.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeactivateSup(false)}
                        className="min-h-[34px] rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-subtle"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busy || !canUseOwnerControls}
                        onClick={handleDeactivateSupplier}
                        className="min-h-[34px] rounded-full bg-red-600 px-3.5 text-[12px] font-semibold text-white hover:bg-red-700 disabled:opacity-45"
                      >
                        Ya, Nonaktifkan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
