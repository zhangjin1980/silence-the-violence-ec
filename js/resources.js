(function () {
  var list = document.getElementById("resource-list");
  if (!list) return;

  var search = document.getElementById("resource-search");
  var category = document.getElementById("resource-category");
  var county = document.getElementById("resource-county");
  var count = document.getElementById("resource-count");
  var resources = [];

  function matches(item) {
    var q = search.value.trim().toLowerCase();
    var cat = category.value;
    var selectedCounty = county.value;
    var hay = [item.name, item.category, item.area, item.summary, item.phone, item.where].join(" ").toLowerCase();
    var countyOk = selectedCounty === "all" || item.counties.indexOf("Statewide") !== -1 || item.counties.indexOf(selectedCounty) !== -1;
    return countyOk && (cat === "all" || item.category === cat) && (!q || hay.indexOf(q) !== -1);
  }

  function render() {
    var visible = resources.filter(matches);
    count.textContent = visible.length + " resource" + (visible.length === 1 ? "" : "s") + " found";
    list.innerHTML = visible.map(function (item) {
      return (
        "<article class='resource-entry'>" +
          "<p class='eyebrow'>" + item.category + " · " + item.area + "</p>" +
          "<h2><a href='" + item.url + "'>" + item.name + "</a></h2>" +
          "<p>" + item.summary + "</p>" +
          (item.where ? "<p><strong>Where to access:</strong> " + item.where + "</p>" : "") +
          (item.phone ? "<p><strong>Contact:</strong> " + item.phone + "</p>" : "") +
          "<div class='resource-actions'>" +
            (item.phone ? "<span class='button'>" + item.phone + "</span>" : "") +
            "<a class='button primary' href='" + item.url + "'>Visit organization</a>" +
          "</div>" +
          "<p class='muted'>Source: " + item.source + "</p>" +
        "</article>"
      );
    }).join("") || "<p>No resources match those filters.</p>";
  }

  fetch("data/resources.json")
    .then(function (r) { return r.json(); })
    .then(function (data) {
      resources = data.resources;
      data.counties.forEach(function (name) {
        var opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        county.appendChild(opt);
      });
      var cats = Array.from(new Set(resources.map(function (item) { return item.category; })));
      cats.forEach(function (cat) {
        var opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        category.appendChild(opt);
      });
      search.addEventListener("input", render);
      category.addEventListener("change", render);
      county.addEventListener("change", render);
      var requested = new URLSearchParams(window.location.search).get("county");
      if (requested && Array.prototype.some.call(county.options, function (opt) { return opt.value === requested; })) {
        county.value = requested;
      }
      render();
    })
    .catch(function () {
      count.textContent = "Resources could not be loaded. Open this site through a local web server.";
    });
})();
