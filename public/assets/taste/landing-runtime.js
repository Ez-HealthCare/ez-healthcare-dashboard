import motion from "./motion/motion.js";
function mount() {
  // Dispose legacy covers when returning through a client-side navigation.
  document.querySelectorAll("[data-landing] [data-moment-mounted]").forEach((section) => {
    section.__moment?.destroy?.();
    section.removeAttribute("data-moment-mounted");
  });
  document.querySelectorAll("[data-landing] .mo-lc__stage").forEach((stage) => stage.remove());
  motion.refresh();
}
window.ezLandingTaste = { version: 2, mount, destroy() {} };
document.dispatchEvent(new Event("ez-landing-ready"));
