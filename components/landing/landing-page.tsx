"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PatientIcon } from "@/components/patient/patient-icon";
import styles from "./landing.module.css";

const steps = [
  {
    title: "Lấy số tại viện",
    detail: "Có mặt tại viện, lấy số trên web và khai triệu chứng theo lượt.",
    icon: "ticket" as const,
  },
  {
    title: "Xác minh và sàng lọc",
    detail: "Lễ tân đối chiếu thông tin. Điều dưỡng ghi sinh hiệu và phân phòng.",
    icon: "user" as const,
  },
  {
    title: "Khám cùng bác sĩ",
    detail: "Bác sĩ tiếp nhận, khám và chỉ định xét nghiệm khi cần.",
    icon: "building" as const,
  },
  {
    title: "Xem lại hồ sơ",
    detail: "Theo dõi kết luận, kết quả xét nghiệm và đơn thuốc theo lượt khám.",
    icon: "records" as const,
  },
];
const previews = [
  {
    label: "Tiếp nhận",
    status: "Chờ tiếp nhận",
    ticket: "A-007",
    destination: "Khu tiếp nhận",
    time: "Khoảng 15 phút",
    description: "Chuẩn bị CCCD và thẻ BHYT nếu có. Theo dõi thông báo gọi số.",
  },
  {
    label: "Sàng lọc",
    status: "Chờ sàng lọc",
    ticket: "A-007",
    destination: "Khu sàng lọc",
    time: "Khoảng 8 phút",
    description: "Điều dưỡng hỗ trợ ghi nhận triệu chứng và đo sinh hiệu trước khi phân phòng.",
  },
  {
    label: "Phòng khám",
    status: "Chờ khám",
    ticket: "CL-105-01",
    destination: "P.105 · Phòng khám Hô hấp",
    time: "Khoảng 12 phút",
    description: "Đến khu vực chờ trước phòng khám. Chờ bác sĩ gọi vào phòng.",
  },
];
function Arrow() {
  return (
    <svg className="m-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8h11M8 3l5 5-5 5" />
    </svg>
  );
}
function Brand() {
  return (
    <span className={styles.brand}>
      <span className={styles.brandMark}>
        <Image src="/login/brand-mark.svg" alt="" width={20} height={20} />
      </span>
      ezHealthcare
    </span>
  );
}
function HeroRoutePreview() {
  const stops = [
    { title: "Tiếp nhận", icon: "ticket" as const, x: "21.4%", y: "33.3%" },
    { title: "Điều dưỡng", icon: "user" as const, x: "67.9%", y: "33.3%" },
    { title: "Bác sĩ", icon: "building" as const, x: "67.9%", y: "66.7%" },
    { title: "Hồ sơ", icon: "records" as const, x: "35.7%", y: "66.7%" },
  ];
  return (
    <div
      className={`app-frame ${styles.heroMap}`}
      role="group"
      aria-label="Sơ đồ hành trình khám minh họa"
    >
      <svg
        className={styles.mapGround}
        viewBox="0 0 560 480"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="hospital-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M36 0H0V36" fill="none" stroke="#fff" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="560" height="480" fill="#e9eee6" />
        <rect x="20" y="100" width="112" height="92" rx="16" fill="#d6e7d7" />
        <rect x="178" y="98" width="142" height="96" rx="16" fill="#dce6de" />
        <rect x="418" y="260" width="120" height="115" rx="16" fill="#d1e3d1" />
        <rect x="22" y="360" width="120" height="78" rx="16" fill="#d6e7d7" />
        <rect width="560" height="480" fill="url(#hospital-grid)" opacity=".65" />
        <path
          d="M0 224H560M154 84V450M340 84V450M0 365H560"
          fill="none"
          stroke="#d8dfd8"
          strokeWidth="13"
        />
        <path
          d="M0 224H560M154 84V450M340 84V450M0 365H560"
          fill="none"
          stroke="#fff"
          strokeWidth="8"
        />
        <path
          d="M120 160H350Q380 160 380 190V290Q380 320 350 320H200"
          fill="none"
          stroke="#8bbcac"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M120 160H230" fill="none" stroke="#00685f" strokeWidth="5" strokeLinecap="round" />
        <circle cx="120" cy="160" r="27" fill="#00685f" opacity=".12" />
      </svg>
      <div className={styles.mapSummary}>
        <div>
          <small>Số minh họa</small>
          <strong>A-007</strong>
        </div>
        <div>
          <small>Chờ dự kiến</small>
          <strong>Khoảng 15 phút</strong>
        </div>
      </div>
      <ol className={styles.mapStops}>
        {stops.map((stop, i) => (
          <li
            key={stop.title}
            className={styles.mapStop}
            style={{ left: stop.x, top: stop.y }}
            aria-current={i === 0 ? "step" : undefined}
          >
            <span className={styles.mapPin}>
              <PatientIcon name={stop.icon} />
            </span>
            <span className={styles.mapLabel}>
              {i + 1}. {stop.title}
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.mapStatus}>
        <span className={styles.mapStatusDot} />
        <div>
          <strong>Chờ tiếp nhận</strong>
          <p>Theo dõi thông báo gọi số.</p>
        </div>
      </div>
    </div>
  );
}

function ProductWindow({ compact = false, index = 0 }: { compact?: boolean; index?: number }) {
  const state = previews[index];
  return (
    <div
      className={`app-frame ${styles.appFrame}`}
      data-preview="true"
      data-visual="product-ui"
      data-moment-block
      aria-label="Bản xem trước hành trình khám"
    >
      <div className={styles.appHeader}>
        <Brand />
        <span>Cổng người bệnh</span>
      </div>
      <div className={styles.appBody}>
        <div className={styles.appTitle}>
          <span>Lượt khám minh họa</span>
          <span className={styles.status}>{state.status}</span>
        </div>
        <div className={styles.visitNumber}>
          <div>
            <small>{index === 2 ? "Số khám" : "Số tiếp nhận"}</small>
            <strong>{state.ticket}</strong>
          </div>
          <div>
            <small>Điểm đến</small>
            <b>{state.destination}</b>
          </div>
        </div>
        <div className={styles.wait}>
          <PatientIcon name="calendar" />
          <div>
            <small>Thời gian chờ dự kiến</small>
            <strong>{state.time}</strong>
          </div>
          <span>Đang cập nhật theo hàng đợi</span>
        </div>
        {!compact && <p className={styles.appDescription}>{state.description}</p>}
        <ol className={styles.miniSteps}>
          {steps.map((step, i) => (
            <li key={step.title} data-current={i === index}>
              <span>{i + 1}</span>
              <div>
                {step.title}
                <small>
                  {i < index ? "Đã hoàn tất" : i === index ? "Đang theo dõi" : "Chưa đến bước này"}
                </small>
              </div>
            </li>
          ))}
        </ol>
        <div className={styles.previewNote}>Bản xem trước · Không tạo lượt khám</div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [preview, setPreview] = useState(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const html = document.documentElement;
    const motionSheet = document.createElement("link");
    motionSheet.rel = "stylesheet";
    motionSheet.href = "/assets/taste/motion/motion.css";
    document.head.appendChild(motionSheet);
    const attrs = {
      type: html.getAttribute("data-type"),
      radius: html.getAttribute("data-radius"),
      buttons: html.getAttribute("data-buttons"),
      motion: html.getAttribute("data-motion"),
    };
    html.dataset.type = "software";
    html.dataset.radius = "soft";
    html.dataset.buttons = "solid";
    html.dataset.motion = "live";
    html.classList.remove("m-enter-done");
    html.classList.add("m-enter");
    const timer = setTimeout(() => html.classList.add("m-enter-done"), 700);
    const boot = () => window.ezLandingTaste?.mount();
    if (window.ezLandingTaste?.version === 2) boot();
    else if (!document.querySelector('script[data-ez-landing="v2"]')) {
      const script = document.createElement("script");
      script.type = "module";
      window.ezLandingTaste?.destroy();
      script.src = "/assets/taste/landing-runtime-v2.js";
      script.dataset.ezLanding = "v2";
      document.body.appendChild(script);
    }
    document.addEventListener("ez-landing-ready", boot);
    return () => {
      clearTimeout(timer);
      motionSheet.remove();
      document.removeEventListener("ez-landing-ready", boot);
      window.ezLandingTaste?.destroy();
      html.classList.remove("m-enter", "m-enter-done", "mo-js", "mo-safe");
      Object.entries(attrs).forEach(([key, value]) =>
        value == null
          ? html.removeAttribute("data-" + key)
          : html.setAttribute("data-" + key, value)
      );
    };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = menu.current?.querySelector<HTMLAnchorElement>("a");
    first?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
      if (event.key === "Tab") {
        const items = [
          menuButton.current,
          ...Array.from(menu.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []),
        ].filter(Boolean) as HTMLElement[];
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey && i <= 0) {
          event.preventDefault();
          items.at(-1)?.focus();
        } else if (!event.shiftKey && i === items.length - 1) {
          event.preventDefault();
          items[0]?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", key);
    };
  }, [menuOpen]);
  return (
    <div className={styles.landing} data-landing>
      <header className={`nav ${styles.nav}`}>
        <div className={`wrap ${styles.wrap}`}>
          <a className={styles.skip} href="#top">
            Bỏ qua điều hướng
          </a>
          <a href="#top" aria-label="EzHealthcare — Trang chủ">
            <Brand />
          </a>
          <nav className={`nav__links ${styles.desktopLinks}`} aria-label="Điều hướng giới thiệu">
            <a href="#hanh-trinh">Hành trình</a>
            <a href="#hang-doi">Hàng đợi</a>
            <a href="#ho-so">Hồ sơ</a>
          </nav>
          <div className={styles.navActions}>
            <Link className="link" href="/login" prefetch={false}>
              Đăng nhập
            </Link>
            <Link
              className={`btn btn--primary ${styles.navRegister}`}
              href="/register"
              prefetch={false}
            >
              Tạo tài khoản bệnh nhân
            </Link>
            <button
              ref={menuButton}
              className={styles.menuToggle}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? "Đóng" : "Menu"}
            </button>
          </div>
        </div>
      </header>
      {menuOpen && (
        <div
          ref={menu}
          id="landing-menu"
          className={styles.mobileMenu}
          role="navigation"
          aria-label="Điều hướng giới thiệu"
        >
          <a href="#hanh-trinh" onClick={() => setMenuOpen(false)}>
            Hành trình tại viện
          </a>
          <a href="#hang-doi" onClick={() => setMenuOpen(false)}>
            Theo dõi hàng đợi
          </a>
          <a href="#ho-so" onClick={() => setMenuOpen(false)}>
            Hồ sơ của bạn
          </a>
          <Link className="btn btn--primary" href="/register">
            Tạo tài khoản bệnh nhân
          </Link>
        </div>
      )}
      <main id="top" inert={menuOpen}>
        <section
          className={`hero hero--collage ${styles.hero}`}
          data-enter=""
          style={{ "--h": 1 } as React.CSSProperties}
        >
          <div className={`wrap ${styles.wrap} ${styles.heroGrid}`}>
            <div className={`hero-text ${styles.heroCopy}`}>
              <p className={styles.eyebrow}>EzHealthcare · Cổng người bệnh</p>
              <h1>
                Theo dõi lượt khám
                <br />
                và thời gian chờ.
              </h1>
              <p className={styles.lead}>
                Từ lấy số tại viện đến kết luận của bác sĩ. Nhận thông báo gọi số, biết bước tiếp
                theo và xem lại hồ sơ theo từng lượt khám.
              </p>
              <div className={`btn-row ${styles.buttonRow}`}>
                <Link className="btn btn--primary" href="/register" prefetch={false}>
                  Tạo tài khoản bệnh nhân
                </Link>
                <Link className="btn btn--secondary" href="/login" prefetch={false}>
                  Đăng nhập
                </Link>
              </div>{" "}
            </div>
            <div className={`hero__art ${styles.heroArt}`} data-enter-media>
              <HeroRoutePreview />
            </div>
          </div>
        </section>
        <section
          id="hanh-trinh"
          className={`section ${styles.section}`}
          style={{ "--h": 1 } as React.CSSProperties}
        >
          <div className={`wrap ${styles.wrap}`}>
            <h2>Hành trình khám tại viện</h2>
            <p className={styles.sectionLead}>
              Mỗi bước có người tiếp nhận và hướng dẫn. Bạn theo dõi tiến trình ngay trên tài khoản
              của mình.
            </p>
            <div className={styles.journeyGrid}>
              {steps.map((step, i) => (
                <article className={`card m-nolift ${styles.journeyItem}`} key={step.title}>
                  <div className={styles.stepTop}>
                    <span>0{i + 1}</span>
                    <PatientIcon name={step.icon} />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.detail}</p>
                  <div className={styles.stepVisual} aria-hidden="true">
                    <span className={styles.stepChip}>
                      {["Số tiếp nhận", "Đã đối chiếu", "Phòng được phân", "Hồ sơ theo lượt"][i]}
                    </span>
                  </div>
                </article>
              ))}
            </div>
            <div className={styles.infoBand}>
              <p>
                Tài khoản giúp bạn theo dõi khám tại viện. Số tiếp nhận được lấy khi bạn có mặt,
                không phải lịch hẹn khám trước.
              </p>
            </div>
          </div>
        </section>
        <section
          id="hang-doi"
          className={`section ${styles.section} ${styles.demoSection}`}
          style={{ "--h": 1 } as React.CSSProperties}
        >
          <div className={`wrap ${styles.wrap}`}>
            <h2>Hàng đợi và bước tiếp theo</h2>
            <p className={styles.sectionLead}>
              Biết mình đang chờ ở đâu, cần đến phòng nào và xem thông báo khi lượt khám chuyển
              bước.
            </p>
            <div className={styles.demoGrid}>
              <div className={styles.demoCopy}>
                <h3>Thử theo dõi một lượt khám</h3>
                <p>Chọn chặng để xem giao diện thay đổi. Thao tác này chỉ đổi bản xem trước.</p>
                <div className={styles.demoControls} role="group" aria-label="Chọn chặng xem trước">
                  {previews.map((item, i) => (
                    <button
                      key={item.label}
                      type="button"
                      className="btn btn--secondary"
                      aria-pressed={preview === i}
                      onClick={() => setPreview(i)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className={styles.etaNote}>
                  Thời gian chờ là dự kiến và có thể thay đổi theo hàng đợi, nhân lực và tiến trình
                  thực tế.
                </p>
                <Link href="/login" className="link" prefetch={false}>
                  Đăng nhập để xem lượt khám của bạn
                  <Arrow />
                </Link>
              </div>
              <div className={`frame ${styles.demoFrame}`}>
                <div key={preview} className={styles.demoUpdate}>
                  <ProductWindow index={preview} />
                </div>
                <p className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
                  {previews[preview].status}. {previews[preview].destination}.{" "}
                  {previews[preview].time}.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section
          id="ho-so"
          className={`section ${styles.section}`}
          style={{ "--h": 1 } as React.CSSProperties}
        >
          <div className={`wrap ${styles.wrap}`}>
            <h2>Hồ sơ gắn với từng lượt khám</h2>
            <p className={styles.sectionLead}>
              Xem lại thông tin đã ghi nhận trong quá trình khám, kể cả khi bạn đã rời viện.
            </p>
            <div className={styles.recordsGrid}>
              <div className={styles.recordIndex}>
                <h3>Thông tin theo lượt</h3>
                <ul>
                  <li>
                    <PatientIcon name="user" />
                    <span>Bản khai triệu chứng và sinh hiệu</span>
                  </li>
                  <li>
                    <PatientIcon name="records" />
                    <span>Chỉ định và kết quả xét nghiệm</span>
                  </li>
                  <li>
                    <PatientIcon name="ticket" />
                    <span>Kết luận, đơn thuốc và lời dặn</span>
                  </li>
                </ul>
                <p>Thông tin được xem trong tài khoản của bạn theo quyền truy cập của hệ thống.</p>
              </div>
              <div className={`frame ${styles.recordPaper}`} data-visual="record">
                <div className={styles.paperHeader}>
                  <PatientIcon name="records" />
                  <span>Hồ sơ lượt khám</span>
                  <span className={styles.status}>Đã hoàn tất</span>
                </div>
                <dl>
                  <div>
                    <dt>Tiếp nhận</dt>
                    <dd>Đã xác minh thông tin</dd>
                  </div>
                  <div>
                    <dt>Sàng lọc</dt>
                    <dd>Đã ghi nhận sinh hiệu</dd>
                  </div>
                  <div>
                    <dt>Kết quả khám</dt>
                    <dd>Kết luận của bác sĩ</dd>
                  </div>
                  <div>
                    <dt>Đơn thuốc</dt>
                    <dd>Xem theo lượt khám</dd>
                  </div>
                </dl>
                <div className={styles.paperFooter}>Lưu theo lượt · Xem lại sau khi hoàn tất</div>
              </div>
            </div>
          </div>
        </section>
        <section
          id="bat-dau"
          className={`section ${styles.section} ${styles.closeSection}`}
          style={{ "--h": 1 } as React.CSSProperties}
        >
          <div className={`wrap ${styles.wrap}`}>
            <div className={styles.closeGrid}>
              <div className={styles.closeIntro}>
                <h2>Tài khoản cho hành trình khám của bạn</h2>
                <p className={styles.sectionLead}>
                  Tạo tài khoản bệnh nhân, bổ sung thông tin cá nhân và sẵn sàng lấy số khi đến
                  viện.
                </p>
                <div className={styles.closeActions}>
                  <Link className="btn btn--primary" href="/register" prefetch={false}>
                    Tạo tài khoản bệnh nhân
                    <Arrow />
                  </Link>
                  <p className={styles.existing}>
                    Đã có tài khoản?{" "}
                    <Link className="link" href="/login" prefetch={false}>
                      Đăng nhập
                    </Link>
                  </p>
                </div>
              </div>
              <div className={styles.questions}>
                <h3>Thông tin trước khi sử dụng</h3>
                <dl>
                  <div>
                    <dt>Có đặt lịch trước trên website không?</dt>
                    <dd>
                      Luồng hiện tại lấy số khi có mặt tại viện. Tài khoản dùng để theo dõi và xem
                      hồ sơ.
                    </dd>
                  </div>
                  <div>
                    <dt>Chưa khai xong triệu chứng thì sao?</dt>
                    <dd>
                      Bạn có thể lưu nháp. Điều dưỡng hỗ trợ bổ sung trước khi hoàn tất sàng lọc.
                    </dd>
                  </div>
                  <div>
                    <dt>Nhân viên y tế đăng nhập ở đâu?</dt>
                    <dd>
                      Dùng trang Đăng nhập với tài khoản được cấp. Hệ thống mở không gian theo vai
                      trò.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
          <footer className={styles.footer}>
            <div className={`${styles.wrap} ${styles.footerInner}`}>
              <a href="#top" aria-label="Về đầu trang">
                <Brand />
              </a>
              <p>© {new Date().getFullYear()} EzHealthcare</p>
              <a className="link" href="#hanh-trinh">
                Xem hành trình tại viện
              </a>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}

declare global {
  interface Window {
    ezLandingTaste?: { version?: number; mount: () => void; destroy: () => void };
  }
}
