import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CaretDoubleUp,
  CaretDown,
  CheckCircle,
  CircleNotch,
  Eye,
  EyeSlash,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  PandaGrippingPaws,
  PandaPeekHead,
} from "../components/PandaCardMascot";

type AuthMode = "login" | "register";

interface AuthPageProps {
  initialMode?: AuthMode;
}

interface AuthApiResponse {
  user?: {
    id?: string;
    nama?: string;
    email?: string;
    peran?: string;
  };
  tokens?: {
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: string | number;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

const API_BASE =
  (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env
    ?.VITE_API_URL ?? "http://localhost:3000/api/v1";

const VALUE_PILLARS = [
  {
    num: "01",
    title: "Catat Stok & Foto Nota",
    desc: "Bahan sisa kemarin otomatis diprioritaskan agar nol limbah.",
  },
  {
    num: "02",
    title: "Kalkulasi HPP Deterministik",
    desc: "Hitungan harga modal dan saran harga jual akurat per porsi.",
  },
  {
    num: "03",
    title: "Kendali Penuh Pemilik",
    desc: "Semua PO supplier, harga baru, dan siaran WA butuh izin Anda.",
  },
] as const;

export function AuthPage({ initialMode = "login" }: AuthPageProps) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  // Mobile-only 2-stage transition: "intro" (Bagian 1 sampai card 03) -> "form" (Bagian 2 form + panda naik ease-in-out)
  const [mobileStage, setMobileStage] = useState<"intro" | "form">("intro");
  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  // Login fields (POST /auth/login: { email, password })
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields (POST /auth/register: { nama, email, password, kontak? })
  const [regNama, setRegNama] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regKontak, setRegKontak] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleModeSwitch = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg("");
    setSuccessMsg("");
    navigate(nextMode === "login" ? "/login" : "/register", { replace: true });
  };

  const persistSession = (data: AuthApiResponse) => {
    try {
      if (data.tokens?.accessToken) {
        window.localStorage.setItem("accessToken", data.tokens.accessToken);
      }
      if (data.tokens?.refreshToken) {
        window.localStorage.setItem("refreshToken", data.tokens.refreshToken);
      }
      if (data.user) {
        window.localStorage.setItem("siamuUser", JSON.stringify(data.user));
      }
    } catch {
      // Ignore storage quota errors in private browsing mode
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setErrorMsg("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ email, password: loginPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthApiResponse;

      if (!res.ok) {
        setErrorMsg(
          data.error?.message || "Email atau kata sandi tidak sesuai."
        );
        return;
      }

      persistSession(data);
      navigate("/dashboard");
    } catch {
      setErrorMsg(
        "Server backend (localhost:3000) belum aktif. Gunakan tombol Coba Demo Langsung di bawah untuk masuk tanpa login."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const nama = regNama.trim();
    const email = regEmail.trim();
    const kontak = regKontak.trim();

    if (!nama || !email) {
      setErrorMsg("Nama lengkap dan email wajib diisi.");
      return;
    }
    if (regPassword.length < 8) {
      setErrorMsg("Kata sandi minimal 8 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: {
        nama: string;
        email: string;
        password: string;
        kontak?: string;
      } = {
        nama,
        email,
        password: regPassword,
      };
      if (kontak) {
        payload.kontak = kontak;
      }

      const res = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as AuthApiResponse;

      if (!res.ok) {
        setErrorMsg(
          data.error?.message || "Pendaftaran gagal. Periksa kembali data Anda."
        );
        return;
      }

      if (data.tokens?.accessToken) {
        persistSession(data);
        navigate("/dashboard");
      } else {
        setSuccessMsg("Akun berhasil dibuat. Silakan masuk dengan email Anda.");
        setLoginEmail(email);
        setMode("login");
        navigate("/login", { replace: true });
      }
    } catch {
      setErrorMsg(
        "Server backend (localhost:3000) belum aktif. Gunakan tombol Coba Demo Langsung di bawah untuk masuk tanpa login."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isLogin = mode === "login";

  const goToMobileStage = (nextStage: "intro" | "form") => {
    setMobileStage(nextStage);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  useEffect(() => {
    const isMobileViewport = () => window.innerWidth < 1024;

    const handleTouchStart = (e: TouchEvent) => {
      if (!isMobileViewport() || e.touches.length !== 1) return;
      touchStartYRef.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isMobileViewport() || touchStartYRef.current === null) return;
      const endY = e.changedTouches[0]?.clientY;
      const startY = touchStartYRef.current;
      touchStartYRef.current = null;
      if (typeof endY !== "number") return;

      const deltaY = startY - endY; // positive = swipe up (scroll down)
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 36;

      if (mobileStage === "intro" && deltaY > 36 && atBottom) {
        goToMobileStage("form");
      } else if (mobileStage === "form" && deltaY < -44 && window.scrollY <= 4) {
        goToMobileStage("intro");
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!isMobileViewport()) return;
      const now = Date.now();
      if (now - wheelLockRef.current < 450) return;

      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 36;

      if (mobileStage === "intro" && e.deltaY > 18 && atBottom) {
        wheelLockRef.current = now;
        goToMobileStage("form");
      } else if (
        mobileStage === "form" &&
        e.deltaY < -24 &&
        window.scrollY <= 4
      ) {
        wheelLockRef.current = now;
        goToMobileStage("intro");
      }
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("wheel", handleWheel);
    };
  }, [mobileStage]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex min-h-[100dvh] max-w-[1160px] flex-col justify-between gap-5 px-4 py-5 sm:px-6 lg:gap-6 lg:py-6">
        {/* 1. Minimal Top Bar */}
        <header className="lp-reveal flex w-full items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
          >
            <img
              src="/icons/logo-256.png"
              alt="Logo SIAMU"
              width={40}
              height={40}
              fetchPriority="high"
              decoding="async"
              className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
            />
            <span className="font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
              SIAMU
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[14px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none"
          >
            <ArrowLeft size={16} weight="bold" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </header>

        {/* 2. Main Layout: Mobile 2-Stage Ease-In-Out Switcher | Desktop Split 2-Column */}
        <main
          id="konten-utama"
          className="relative grid w-full flex-1 grid-cols-1 items-center lg:grid-cols-12 lg:gap-10"
        >
          {/* Bagian 1 (Mobile Stage 1 / Desktop Left Column 6/12): Value Pillars sampai Card 03 */}
          <section
            aria-label="Keunggulan SIAMU"
            className={`flex-col gap-5 lg:col-span-6 lg:flex lg:gap-6 ${
              mobileStage === "form"
                ? "hidden"
                : "auth-mobile-intro flex"
            }`}
          >
            <div className="flex flex-col gap-3">
              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-spring-mint px-3 py-1 text-[13px] font-bold text-mint-ink">
                <ShieldCheck size={16} weight="bold" aria-hidden="true" />
                <span>Asisten Dapur Warung Makan</span>
              </span>

              <h1 className="font-display text-[clamp(1.85rem,3.6vw,2.625rem)] font-bold leading-[1.12] tracking-[-0.015em] text-mint-ink">
                Kelola Stok, HPP, dan Menu Harian Lebih Cepat
              </h1>

              <p className="max-w-[480px] text-pretty text-[15px] leading-relaxed text-mint-muted sm:text-[16px]">
                Dirancang khusus untuk pemilik warung makan Indonesia agar bahan
                terpakai maksimal dan margin tetap aman.
              </p>
            </div>

            <ol className="flex flex-col gap-3">
              {VALUE_PILLARS.map((item, idx) => (
                <li
                  key={item.num}
                  className="lp-reveal flex items-center gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)]"
                  style={{ animationDelay: `${130 + idx * 70}ms` }}
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[13px] font-bold tabular-nums text-mint-ink">
                    {item.num}
                  </span>
                  <div>
                    <h2 className="font-display text-[15px] font-bold leading-snug text-mint-ink">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-mint-muted">
                      {item.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Mobile-only scroll/tap trigger to slide up Bagian 2 (Form Login + Panda) */}
            <div className="mt-1 flex flex-col items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => goToMobileStage("form")}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-6 py-3 text-[15px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 active:scale-[0.985] motion-reduce:transform-none"
              >
                <CaretDoubleUp size={18} weight="bold" aria-hidden="true" />
                <span>
                  {isLogin ? "Geser ke Atas untuk Masuk" : "Geser ke Atas untuk Daftar"}
                </span>
              </button>
              <span className="text-[12px] font-medium text-mint-muted">
                Geser layar ke atas atau ketuk tombol untuk membuka form
              </span>
            </div>
          </section>

          {/* Bagian 2 (Mobile Stage 2 rising ease-in-out / Desktop Right Column 6/12): Form Login + Panda */}
          <section
            aria-label="Formulir Masuk dan Daftar"
            className={`flex-col items-center lg:col-span-6 lg:mt-12 lg:flex lg:items-end ${
              mobileStage === "form"
                ? "auth-mobile-rise mt-14 flex"
                : "hidden"
            }`}
          >
            <div className="group relative w-full max-w-[460px]">
              <PandaPeekHead delayMs={mobileStage === "form" ? 120 : 260} />
              <div className="relative z-10 flex w-full flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-6 shadow-[var(--shadow-card-float)] sm:p-8">
              <header className="flex flex-col items-center gap-1 text-center">
                <h2 className="font-display text-[26px] font-bold leading-tight tracking-[-0.015em] text-mint-ink">
                  {isLogin ? "Masuk ke Dapur SIAMU" : "Daftar Akun SIAMU"}
                </h2>
                <p className="text-[13px] text-mint-muted">
                  Akses dasbor warung Anda atau buat akun baru.
                </p>
              </header>

              {/* Segmented Tab Switch */}
              <div
                role="tablist"
                aria-label="Pilih Masuk atau Daftar"
                className="grid w-full grid-cols-2 gap-1 rounded-full border border-mint-outline bg-mint-subtle p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isLogin}
                  onClick={() => handleModeSwitch("login")}
                  className={`min-h-[44px] rounded-full px-4 py-2 text-[14px] font-semibold transition-colors duration-150 ${
                    isLogin
                      ? "bg-mint-ink text-mint-on-dark"
                      : "text-mint-muted hover:text-mint-ink"
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isLogin}
                  onClick={() => handleModeSwitch("register")}
                  className={`min-h-[44px] rounded-full px-4 py-2 text-[14px] font-semibold transition-colors duration-150 ${
                    !isLogin
                      ? "bg-mint-ink text-mint-on-dark"
                      : "text-mint-muted hover:text-mint-ink"
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              {/* Inline Feedback Messages */}
              {errorMsg && (
                <div
                  role="alert"
                  className="dash-fade flex items-start gap-2 rounded-[16px] border border-mint-ink bg-mint-subtle px-3.5 py-3 text-[13px] font-medium text-mint-ink"
                >
                  <WarningCircle
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="dash-fade flex items-start gap-2 rounded-[16px] border border-mint-ink bg-spring-mint/60 px-3.5 py-3 text-[13px] font-semibold text-mint-ink"
                >
                  <CheckCircle
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* TAB 1: FORM MASUK (POST /auth/login: { email, password }) */}
              {isLogin ? (
                <form
                  key="login-form"
                  onSubmit={handleLoginSubmit}
                  className="dash-fade flex flex-col gap-4"
                  noValidate
                >
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="login-email"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Email
                    </label>
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="contoh: pemilik@siamu.id"
                      className="min-h-[48px] w-full rounded-[12px] border border-mint-outline bg-mint-card px-4 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="login-password"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        name="password"
                        type={showLoginPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="min-h-[48px] w-full rounded-[12px] border border-mint-outline bg-mint-card pl-4 pr-12 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={
                          showLoginPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-mint-muted hover:text-mint-ink"
                      >
                        {showLoginPassword ? (
                          <EyeSlash
                            size={20}
                            weight="regular"
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye size={20} weight="regular" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-6 py-3 text-[15px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-mint-ink-hover active:translate-y-0 active:scale-[0.985] disabled:opacity-70 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    {submitting ? (
                      <>
                        <CircleNotch
                          size={18}
                          weight="bold"
                          aria-hidden="true"
                          className="animate-spin motion-reduce:animate-none"
                        />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      <>
                        <span>Masuk ke Dashboard</span>
                        <ArrowRight
                          size={18}
                          weight="bold"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* TAB 2: FORM DAFTAR (POST /auth/register: { nama, email, password, kontak? }) */
                <form
                  key="register-form"
                  onSubmit={handleRegisterSubmit}
                  className="dash-fade flex flex-col gap-3"
                  noValidate
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="reg-nama"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="reg-nama"
                      name="nama"
                      type="text"
                      autoComplete="name"
                      required
                      value={regNama}
                      onChange={(e) => setRegNama(e.target.value)}
                      placeholder="Contoh: Ibu Sari"
                      className="min-h-[44px] w-full rounded-[12px] border border-mint-outline bg-mint-card px-4 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="reg-email"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Email
                    </label>
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="contoh: pemilik@siamu.id"
                      className="min-h-[44px] w-full rounded-[12px] border border-mint-outline bg-mint-card px-4 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="reg-kontak"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Kontak / WhatsApp{" "}
                      <span className="font-normal text-mint-muted">
                        (Opsional)
                      </span>
                    </label>
                    <input
                      id="reg-kontak"
                      name="kontak"
                      type="tel"
                      autoComplete="tel"
                      value={regKontak}
                      onChange={(e) => setRegKontak(e.target.value)}
                      placeholder="Contoh: 0812-3456-7890"
                      className="min-h-[44px] w-full rounded-[12px] border border-mint-outline bg-mint-card px-4 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="reg-password"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Buat Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        name="password"
                        type={showRegPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="min-h-[44px] w-full rounded-[12px] border border-mint-outline bg-mint-card pl-4 pr-12 text-[14px] text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={
                          showRegPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-mint-muted hover:text-mint-ink"
                      >
                        {showRegPassword ? (
                          <EyeSlash
                            size={20}
                            weight="regular"
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye size={20} weight="regular" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <span className="text-[12px] text-mint-muted">
                      Minimal 8 karakter. Akun pertama otomatis menjadi Pemilik.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-6 py-3 text-[15px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-mint-ink-hover active:translate-y-0 active:scale-[0.985] disabled:opacity-70 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    {submitting ? (
                      <>
                        <CircleNotch
                          size={18}
                          weight="bold"
                          aria-hidden="true"
                          className="animate-spin motion-reduce:animate-none"
                        />
                        <span>Mendaftarkan...</span>
                      </>
                    ) : (
                      <>
                        <span>Daftar &amp; Mulai Kelola Stok</span>
                        <ArrowRight
                          size={18}
                          weight="bold"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Divider & Zero-Friction Demo Shortcut */}
              <div className="flex flex-col gap-3">
                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-mint-outline" />
                  <span className="absolute bg-mint-card px-3 text-[12px] font-medium text-mint-muted">
                    atau
                  </span>
                </div>

                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[36px] border border-mint-ink bg-spring-mint px-6 py-3 text-center text-[14px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-spring-mint-hover active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none"
                >
                  Coba Demo Langsung (Tanpa Login)
                </Link>
              </div>
              </div>
              <PandaGrippingPaws delayMs={mobileStage === "form" ? 150 : 290} />
            </div>

            {/* Mobile-only return button back to Bagian 1 */}
            <button
              type="button"
              onClick={() => goToMobileStage("intro")}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-mint-outline bg-mint-card/85 px-4 py-2 text-[13px] font-semibold text-mint-muted transition-colors hover:text-mint-ink lg:hidden"
            >
              <CaretDown size={15} weight="bold" aria-hidden="true" />
              <span>Lihat Kembali 3 Keunggulan</span>
            </button>
          </section>
        </main>

        {/* 3. Minimal Footer */}
        <footer className="w-full text-center text-[13px] font-medium text-mint-muted">
          SIAMU · Kendali Penuh Pemilik di 3 Gerbang HITL
        </footer>
      </div>
    </div>
  );
}
