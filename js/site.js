(function () {
  var path = (window.location.pathname.split("/").pop() || "index.html");
  document.querySelectorAll(".desktop-nav a").forEach(function (link) {
    var href = link.getAttribute("href");
    var current = href === path || (path === "county.html" && href === "map.html");
    link.classList.toggle("active", current);
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
})();
