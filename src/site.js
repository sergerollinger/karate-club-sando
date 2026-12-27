// The site works without JavaScript; this enhancement closes the mobile menu.
const menu = document.querySelector(".mobile-nav");
menu?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { menu.open = false; }));
document.addEventListener("keydown", event => { if (event.key === "Escape" && menu?.open) { menu.open = false; menu.querySelector("summary")?.focus(); } });
