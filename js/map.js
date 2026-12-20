(function () {
  var mapEl = document.getElementById("md-map");
  if (!mapEl) return;

  var yearSelect = document.getElementById("year");
  var measureSelect = document.getElementById("measure");
  var status = document.getElementById("map-status");
  var zipForm = document.getElementById("zip-form");
  var zipInput = document.getElementById("zip-input");
  var zipStatus = document.getElementById("zip-status");
  var legend = document.getElementById("map-legend");
  var list = document.getElementById("county-list");
  var countEl = document.getElementById("county-count");
  var search = document.getElementById("county-search");
  var sortSelect = document.getElementById("county-sort");
  var stageTitle = document.getElementById("map-stage-title");
  var flatButton = document.getElementById("view-flat");
  var dimButton = document.getElementById("view-dimensional");
  var dimensional = false;
  var previewName = document.getElementById("preview-name");
  var previewDetail = document.getElementById("preview-detail");
  var previewStats = document.getElementById("preview-stats");
  var previewCount = document.getElementById("preview-count");
  var previewRate = document.getElementById("preview-rate");
  var previewLink = document.getElementById("preview-link");
  var selected = "";
  var palette = ["#b8d9c3", "#79b0bb", "#2d7898", "#123f61"];

  function periodLabel(year) {
    return year === "TTM" ? "the latest 12 months" : year;
  }

  function rateText(entry) {
    if (!entry || entry.rate === null || entry.rate === undefined) return "Not published";
    return entry.rate.toFixed(1);
  }

  function countText(entry) {
    if (!entry) return "Not published";
    if (entry.count !== null && entry.count !== undefined) return String(entry.count);
    if (entry.countLabel) return entry.countLabel;
    return "Not published";
  }

  function showPreview(county, year, measure) {
    if (!county || !previewName) return;
    var entry = county.series[measure][year];
    var measureName = measureSelect.options[measureSelect.selectedIndex].text;
    previewName.textContent = county.name;
    previewDetail.textContent = measureName + " for " + periodLabel(year) + ". This is a historical figure for county residents, not a personal safety rating.";
    previewCount.textContent = countText(entry) + (entry && entry.rateModeled ? "" : "");
    previewRate.textContent = rateText(entry) + (entry && entry.rateModeled ? " modeled" : "");
    previewStats.hidden = false;
    previewLink.hidden = false;
    previewLink.href = reportUrl(county.geoid, year, measure);
    previewLink.textContent = "Open " + county.name + " report";
  }

  function countyById(data, geoid) {
    return data.counties.find(function (c) { return c.geoid === geoid; });
  }

  function publishedRates(data, measure, year) {
    return data.counties.map(function (county) {
      var entry = county.series[measure][year];
      return entry && entry.rate !== null && entry.rate !== undefined ? entry.rate : null;
    }).filter(function (rate) { return rate !== null; }).sort(function (a, b) { return a - b; });
  }

  function cutsFor(rates) {
    if (!rates.length) return [0, 0, 0];
    function at(p) {
      return rates[Math.min(rates.length - 1, Math.floor((rates.length - 1) * p))];
    }
    return [at(0.25), at(0.5), at(0.75)];
  }

  function binIndex(rate, cuts) {
    if (rate === null || rate === undefined) return -1;
    if (rate <= cuts[0]) return 0;
    if (rate <= cuts[1]) return 1;
    if (rate <= cuts[2]) return 2;
    return 3;
  }

  function colorFor(rate, cuts) {
    var index = binIndex(rate, cuts);
    return index < 0 ? "#dce6eb" : palette[index];
  }

  function walk(coords, fn) {
    if (typeof coords[0] === "number") {
      fn(coords);
      return;
    }
    coords.forEach(function (c) { walk(c, fn); });
  }

  function projectFactory(geo) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    geo.features.forEach(function (feature) {
      walk(feature.geometry.coordinates, function (pt) {
        minX = Math.min(minX, pt[0]);
        minY = Math.min(minY, pt[1]);
        maxX = Math.max(maxX, pt[0]);
        maxY = Math.max(maxY, pt[1]);
      });
    });
    var width = 900;
    var height = 540;
    var pad = 36;
    var midLat = ((minY + maxY) / 2) * Math.PI / 180;
    var xSpan = (maxX - minX) * Math.cos(midLat);
    var ySpan = maxY - minY;
    var scale = Math.min((width - pad * 2) / xSpan, (height - pad * 2 - 28) / ySpan);
    var usedW = xSpan * scale;
    var usedH = ySpan * scale;
    var ox = (width - usedW) / 2;
    var oy = (height - usedH) / 2 - 8;
    function project(pt) {
      return [
        ox + (pt[0] - minX) * Math.cos(midLat) * scale,
        oy + (maxY - pt[1]) * scale
      ];
    }
    return { project: project, width: width, height: height };
  }

  function ringPath(ring, project) {
    return ring.map(function (pt, i) {
      var p = project(pt);
      return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1);
    }).join(" ") + " Z";
  }

  function geomPath(geometry, project) {
    var polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    return polys.map(function (poly) {
      return poly.map(function (ring) { return ringPath(ring, project); }).join(" ");
    }).join(" ");
  }

  function centroidY(geometry, project) {
    var sum = 0;
    var n = 0;
    walk(geometry.coordinates, function (pt) {
      sum += project(pt)[1];
      n += 1;
    });
    return n ? sum / n : 0;
  }

  function reportUrl(geoid, year, measure) {
    return "county.html?geoid=" + encodeURIComponent(geoid) + "&year=" + encodeURIComponent(year) + "&measure=" + encodeURIComponent(measure);
  }

  function renderLegend(cuts, rates) {
    if (!rates.length) {
      legend.innerHTML = "<span><i style='background:#dce6eb'></i>No published rates in this view</span>";
      return;
    }
    var labels = [
      "Up to " + cuts[0].toFixed(1),
      (cuts[0] + 0.1).toFixed(1) + "–" + cuts[1].toFixed(1),
      (cuts[1] + 0.1).toFixed(1) + "–" + cuts[2].toFixed(1),
      "Over " + cuts[2].toFixed(1)
    ];
    legend.innerHTML = labels.map(function (label, i) {
      return "<span><i style='background:" + palette[i] + "'></i>" + label + " per 100,000</span>";
    }).join("") + "<span><i style='background:#dce6eb'></i>Rate not published</span>";
  }

  function renderList(data) {
    var year = yearSelect.value;
    var measure = measureSelect.value;
    var q = (search.value || "").trim().toLowerCase();
    var rows = data.counties.slice().filter(function (county) {
      return !q || county.name.toLowerCase().indexOf(q) !== -1;
    });
    rows.sort(function (a, b) {
      if (sortSelect.value === "rate") {
        var ar = a.series[measure][year] && a.series[measure][year].rate;
        var br = b.series[measure][year] && b.series[measure][year].rate;
        if (ar === null || ar === undefined) return 1;
        if (br === null || br === undefined) return -1;
        return br - ar;
      }
      return a.name.localeCompare(b.name);
    });
    countEl.textContent = rows.length + " count" + (rows.length === 1 ? "y" : "ies") + " shown";
    list.innerHTML = rows.map(function (county) {
      var entry = county.series[measure][year];
      var modeled = entry && entry.rateModeled ? " <span>modeled</span>" : "";
      return "<a class='county-row' href='" + reportUrl(county.geoid, year, measure) + "' data-geoid='" + county.geoid + "'>" +
        "<span>" + county.name + "</span>" +
        "<span class='county-value'>" + countText(entry) + " <span>deaths</span> · " + rateText(entry) + modeled + " <span>/ 100k</span></span>" +
      "</a>";
    }).join("") || "<p>No counties match that search.</p>";
  }

  function render(geo, data) {
    var year = yearSelect.value;
    var measure = measureSelect.value;
    var proj = projectFactory(geo);
    var rates = publishedRates(data, measure, year);
    var cuts = cutsFor(rates);
    var features = geo.features.slice().sort(function (a, b) {
      return centroidY(a.geometry, proj.project) - centroidY(b.geometry, proj.project);
    });

    mapEl.setAttribute("viewBox", "0 0 " + proj.width + " " + proj.height);
    mapEl.classList.toggle("dimensional-map", dimensional);
    mapEl.innerHTML = "";

    features.forEach(function (feature) {
      var county = countyById(data, feature.properties.geoid);
      var entry = county ? county.series[measure][year] : null;
      var rate = entry && entry.rate !== null && entry.rate !== undefined ? entry.rate : null;
      var fill = colorFor(rate, cuts);
      var d = geomPath(feature.geometry, proj.project);
      var link = document.createElementNS("http://www.w3.org/2000/svg", "a");
      link.setAttribute("href", reportUrl(feature.properties.geoid, year, measure));
      link.setAttribute("aria-label", feature.properties.name + ", " + periodLabel(year) + ": " + countText(entry) + " deaths, " + rateText(entry) + " per 100,000. View county report.");
      link.setAttribute("data-geoid", feature.properties.geoid);
      if (feature.properties.geoid === selected) link.classList.add("is-selected");
      link.addEventListener("mouseenter", function () { showPreview(county, year, measure); });
      link.addEventListener("focus", function () { showPreview(county, year, measure); });

      var top = document.createElementNS("http://www.w3.org/2000/svg", "path");
      top.setAttribute("d", d);
      top.setAttribute("fill", fill);
      top.setAttribute("class", "county-shape county-top");
      link.appendChild(top);
      mapEl.appendChild(link);
    });

    renderLegend(cuts, rates);
    renderList(data);
    var measureName = measureSelect.options[measureSelect.selectedIndex].text;
    status.textContent = "Showing " + measureName + " for " + periodLabel(year) + ". Darker shading means a higher published historical rate, not a prediction of personal safety.";
  }

  function setView(nextDimensional) {
    dimensional = nextDimensional;
    flatButton.classList.toggle("active", !dimensional);
    dimButton.classList.toggle("active", dimensional);
    flatButton.setAttribute("aria-pressed", dimensional ? "false" : "true");
    dimButton.setAttribute("aria-pressed", dimensional ? "true" : "false");
    stageTitle.textContent = dimensional ? "Dimensional view" : "Flat view";
  }

  Promise.all([
    fetch("data/md-counties.geojson").then(function (r) { return r.json(); }),
    fetch("data/firearm-county.json").then(function (r) { return r.json(); }),
    fetch("data/zip-counties.json").then(function (r) { return r.json(); })
  ]).then(function (pair) {
    var geo = pair[0];
    var data = pair[1];
    var zips = pair[2];
    var params = new URLSearchParams(window.location.search);
    if (params.get("year") && yearSelect.querySelector("option[value='" + params.get("year") + "']")) {
      yearSelect.value = params.get("year");
    }
    if (params.get("measure") && measureSelect.querySelector("option[value='" + params.get("measure") + "']")) {
      measureSelect.value = params.get("measure");
    }

    yearSelect.addEventListener("change", function () { render(geo, data); });
    measureSelect.addEventListener("change", function () { render(geo, data); });
    search.addEventListener("input", function () { renderList(data); });
    sortSelect.addEventListener("change", function () { renderList(data); });
    list.addEventListener("mouseover", function (event) {
      var row = event.target.closest(".county-row");
      if (!row) return;
      showPreview(countyById(data, row.getAttribute("data-geoid")), yearSelect.value, measureSelect.value);
    });
    list.addEventListener("focusin", function (event) {
      var row = event.target.closest(".county-row");
      if (!row) return;
      showPreview(countyById(data, row.getAttribute("data-geoid")), yearSelect.value, measureSelect.value);
    });
    flatButton.addEventListener("click", function () { setView(false); render(geo, data); });
    dimButton.addEventListener("click", function () { setView(true); render(geo, data); });

    function openZip(zip) {
      if (!/^\d{5}$/.test(zip)) {
        zipStatus.textContent = "Enter a 5-digit ZIP code.";
        return;
      }
      var matches = zips.zips[zip];
      if (!matches || !matches.length) {
        zipStatus.textContent = "That ZIP code was not found in the Census file for a Maryland county. Try the county map instead.";
        return;
      }
      var primary = matches[0];
      var names = matches.map(function (item) {
        return item.name + " (" + Math.round(item.share * 100) + "% of the ZIP area)";
      }).join("; ");
      zipStatus.textContent = "ZIP " + zip + " falls in " + names + ". Opening county figures for " + primary.name + ".";
      selected = primary.geoid;
      window.location.href = reportUrl(primary.geoid, yearSelect.value, measureSelect.value) + "&zip=" + encodeURIComponent(zip);
    }

    if (zipForm) {
      zipForm.addEventListener("submit", function (event) {
        event.preventDefault();
        openZip((zipInput.value || "").trim());
      });
    }
    if (params.get("zip")) {
      zipInput.value = params.get("zip");
    }
    render(geo, data);
  }).catch(function () {
    status.textContent = "The county data could not be loaded. Open this site through a local web server rather than as a file.";
  });
})();
