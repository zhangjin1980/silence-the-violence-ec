(function () {
  var nameEl = document.getElementById("report-name");
  if (!nameEl) return;

  var params = new URLSearchParams(window.location.search);
  var geoid = params.get("geoid") || "";
  var yearSelect = document.getElementById("year");
  var status = document.getElementById("report-status");
  var measureOrder = ["FA_Deaths", "FA_Homicide", "FA_Suicide", "All_Homicide", "All_Suicide"];
  var labels = {
    FA_Deaths: "Firearm deaths",
    FA_Homicide: "Firearm homicides",
    FA_Suicide: "Firearm suicides",
    All_Homicide: "All homicides",
    All_Suicide: "All suicides"
  };

  if (params.get("year") && yearSelect.querySelector("option[value='" + params.get("year") + "']")) {
    yearSelect.value = params.get("year");
  }

  function periodLabel(year) {
    return year === "TTM" ? "Latest 12 months" : year;
  }

  function publishedCount(entry) {
    return entry && entry.count !== null && entry.count !== undefined ? entry.count : null;
  }

  function publishedRate(entry) {
    if (!entry || entry.rate === null || entry.rate === undefined || entry.rate < 0) return null;
    return entry.rate;
  }

  function countText(entry) {
    if (!entry) return "Not published";
    if (publishedCount(entry) !== null) return String(entry.count);
    if (entry.countLabel) return entry.countLabel;
    return "Not published";
  }

  function rateText(entry) {
    var rate = publishedRate(entry);
    if (rate === null) return "Not published";
    var text = rate.toFixed(1) + " per 100,000";
    if (entry.rateModeled) text += " (CDC modeled estimate)";
    if (entry.rateCI) text += "; CDC interval " + entry.rateCI;
    return text;
  }

  function money(n) {
    return "$" + Number(n).toLocaleString("en-US");
  }

  function compareText(countyRate, stateRate) {
    if (countyRate === null || stateRate === null || stateRate === 0) {
      return "A Maryland comparison is not shown because one of the rates was not published.";
    }
    var diff = ((countyRate - stateRate) / stateRate) * 100;
    if (diff === 0) return "The published county rate is the same as the Maryland rate for this measure and period.";
    var direction = diff > 0 ? "higher than" : "lower than";
    return "The published county rate is " + Math.abs(diff).toFixed(0) + "% " + direction + " the Maryland rate for this measure and period. This is a comparison of historical rates, not a safety rating.";
  }

  function insightItems(county, year) {
    var items = [];
    var deaths = county.series.FA_Deaths[year];
    var faHom = county.series.FA_Homicide[year];
    var faSui = county.series.FA_Suicide[year];
    var allHom = county.series.All_Homicide[year];
    var allSui = county.series.All_Suicide[year];
    var deathCount = publishedCount(deaths);
    var homCount = publishedCount(faHom);
    var suiCount = publishedCount(faSui);

    if (deathCount !== null && suiCount !== null) {
      items.push("Of the " + deathCount + " published firearm deaths, " + suiCount + " were firearm suicides.");
    } else if (deathCount !== null && faSui && faSui.suppressed) {
      items.push("The firearm suicide count is suppressed, so this report does not estimate how many of the " + deathCount + " firearm deaths were suicides.");
    }

    if (deathCount !== null && homCount !== null) {
      items.push("Of the " + deathCount + " published firearm deaths, " + homCount + " were firearm homicides.");
    } else if (deathCount !== null && faHom && faHom.suppressed) {
      items.push("CDC suppressed the firearm homicide count at 1–9. The remaining firearm deaths cannot be split among homicide, unintentional, legal-intervention, and undetermined deaths from this file.");
    }

    if (deathCount !== null && homCount !== null && suiCount !== null) {
      var other = deathCount - homCount - suiCount;
      if (other >= 0) {
        items.push(other + " of the published firearm deaths were not classified in this file as firearm homicide or firearm suicide. CDC notes that those other deaths can include unintentional, legal-intervention, and undetermined deaths.");
      }
    }

    if (suiCount !== null && publishedCount(allSui) !== null && publishedCount(allSui) > 0) {
      var suiShare = Math.round((suiCount / publishedCount(allSui)) * 100);
      items.push(suiCount + " of " + publishedCount(allSui) + " published suicides involved a firearm (" + suiShare + "%).");
    } else {
      items.push("The firearm share of suicides is not calculated here because one of the counts was suppressed or not published.");
    }

    if (homCount !== null && publishedCount(allHom) !== null && publishedCount(allHom) > 0) {
      var homShare = Math.round((homCount / publishedCount(allHom)) * 100);
      items.push(homCount + " of " + publishedCount(allHom) + " published homicides involved a firearm (" + homShare + "%).");
    } else if (publishedCount(allHom) === 0 && homCount === 0) {
      items.push("CDC published zero homicides and zero firearm homicides for this county and period.");
    } else {
      items.push("The firearm share of homicides is not calculated here because one of the counts was suppressed or not published.");
    }

    if (year !== "TTM" && year !== "2019") {
      var prev = String(Number(year) - 1);
      var nowRate = publishedRate(deaths);
      var prevRate = publishedRate(county.series.FA_Deaths[prev]);
      if (nowRate !== null && prevRate !== null) {
        items.push("The published firearm death rate was " + nowRate.toFixed(1) + " in " + year + " and " + prevRate.toFixed(1) + " in " + prev + ".");
      }
    }
    if (year !== "2019") {
      var rate2019 = publishedRate(county.series.FA_Deaths["2019"]);
      var rateNow = publishedRate(deaths);
      if (rateNow !== null && rate2019 !== null) {
        items.push("In 2019, the published firearm death rate was " + rate2019.toFixed(1) + " per 100,000. The selected period is " + rateNow.toFixed(1) + ".");
      }
    }

    if (deaths && deaths.rateModeled && publishedRate(deaths) !== null) {
      items.push("The firearm death rate is a CDC modeled estimate because the exact count was suppressed. The published interval is " + (deaths.rateCI || "not listed") + ".");
    }

    return items;
  }

  function profileText(county, year, stateRate) {
    var deaths = county.series.FA_Deaths[year];
    var hom = county.series.FA_Homicide[year];
    var sui = county.series.FA_Suicide[year];
    var deathCount = publishedCount(deaths);
    var homCount = publishedCount(hom);
    var suiCount = publishedCount(sui);
    var rate = publishedRate(deaths);
    var period = year === "TTM" ? "the latest 12 months" : year;
    var parts = [];

    if (deathCount === 0) {
      parts.push("CDC published zero firearm deaths among residents of " + county.name + " in " + period + ".");
    } else if (deathCount !== null && rate !== null) {
      parts.push("In " + period + ", CDC published " + deathCount + " firearm deaths among residents of " + county.name + ", a rate of " + rate.toFixed(1) + " per 100,000.");
    } else if (deaths && deaths.suppressed && rate !== null) {
      parts.push("In " + period + ", CDC suppressed the exact firearm death count for " + county.name + " at 1–9 and published a modeled rate of " + rate.toFixed(1) + " per 100,000.");
    } else {
      parts.push("CDC did not publish a complete firearm death figure for " + county.name + " in " + period + ".");
    }

    if (rate !== null && stateRate !== null) {
      if (rate === stateRate) parts.push("That rate is the same as the Maryland rate for the same period.");
      else if (rate > stateRate) parts.push("That rate is higher than the Maryland rate of " + stateRate.toFixed(1) + " for the same period. This compares historical rates. It is not a safety rating.");
      else parts.push("That rate is lower than the Maryland rate of " + stateRate.toFixed(1) + " for the same period. This compares historical rates. It is not a safety rating.");
    }

    if (deathCount !== null && homCount !== null && suiCount !== null) {
      if (homCount === 0 && suiCount === 0) {
        parts.push("CDC also published zero firearm homicides and zero firearm suicides for this county and period.");
      } else if (suiCount > homCount) {
        parts.push("Of those published firearm deaths, " + suiCount + " were firearm suicides and " + homCount + " were firearm homicides. Firearm suicides were the larger published share.");
      } else if (homCount > suiCount) {
        parts.push("Of those published firearm deaths, " + homCount + " were firearm homicides and " + suiCount + " were firearm suicides. Firearm homicides were the larger published share.");
      } else {
        parts.push("CDC published " + homCount + " firearm homicides and " + suiCount + " firearm suicides for this county and period.");
      }
    } else if (suiCount !== null && hom && hom.suppressed) {
      parts.push("CDC published " + suiCount + " firearm suicides. The firearm homicide count is suppressed at 1–9, so this report does not say which intent was more common.");
    } else if (homCount !== null && sui && sui.suppressed) {
      parts.push("CDC published " + homCount + " firearm homicides. The firearm suicide count is suppressed at 1–9, so this report does not say which intent was more common.");
    } else if ((hom && hom.suppressed) || (sui && sui.suppressed)) {
      parts.push("One or both intent counts are suppressed, so this report does not estimate whether firearm deaths here were mostly homicides or suicides.");
    }

    return parts.join(" ");
  }

  function actionIntro(county, year) {
    var homCount = publishedCount(county.series.FA_Homicide[year]);
    var suiCount = publishedCount(county.series.FA_Suicide[year]);
    var deathCount = publishedCount(county.series.FA_Deaths[year]);
    if (deathCount && suiCount !== null && suiCount * 2 >= deathCount) {
      return "CDC published " + suiCount + " firearm suicides out of " + deathCount + " firearm deaths among residents of " + county.name + " in this period. The steps below include local crisis support and safe-storage options listed for this county.";
    }
    if (deathCount && homCount !== null && homCount * 2 > deathCount) {
      return "CDC published " + homCount + " firearm homicides out of " + deathCount + " firearm deaths among residents of " + county.name + " in this period. The steps below include local crisis response and any violence-intervention programs listed for this county.";
    }
    return "These steps use services already listed for " + county.name + " and statewide help that applies everywhere in Maryland. They are not a prediction about any person or neighborhood.";
  }

  function phoneHref(phone) {
    if (!phone) return "";
    var digits = phone.replace(/[^\d]/g, "");
    if (phone.indexOf("741741") !== -1) return "";
    if (digits === "988" || digits === "911" || digits === "211") return "tel:" + digits;
    if (digits.length === 11 && digits.charAt(0) === "1") return "tel:+" + digits;
    if (digits.length === 10) return "tel:+1" + digits;
    return "";
  }

  function resourceCard(label, item) {
    var href = phoneHref(item.phone);
    return "<article class='action-card'>" +
      "<p class='label'>" + label + "</p>" +
      "<h3><a href='" + item.url + "'>" + item.name + "</a></h3>" +
      "<p>" + item.summary + "</p>" +
      (item.phone ? "<p><strong>Contact:</strong> " + (href ? "<a href='" + href + "'>" + item.phone + "</a>" : item.phone) + "</p>" : "") +
      (item.where ? "<p class='muted'>" + item.where + "</p>" : "") +
      "</article>";
  }

  function isCrisisResource(item) {
    var name = item.name.toLowerCase();
    var summary = item.summary.toLowerCase();
    if (/not a 24\/7 crisis|not a crisis line/.test(summary)) return false;
    return /crisis|hotline|warmline|mobile crisis/.test(name);
  }

  function actionCards(county, resources) {
    var local = resources.filter(function (item) {
      return item.counties.indexOf(county.name) !== -1;
    });
    var statewide = resources.filter(function (item) {
      return item.counties.indexOf("Statewide") !== -1;
    });
    var cards = [];
    cards.push("<article class='action-card'><p class='label'>Right now</p><h3>Crisis help</h3><p>If someone is in immediate danger, call 911. For a mental health or suicide crisis, call or text 988. These numbers work from " + county.name + ".</p><p><a href='tel:911'>Call 911</a> · <a href='tel:988'>Call 988</a></p></article>");

    local.filter(isCrisisResource).forEach(function (item) {
      cards.push(resourceCard("Local crisis support", item));
    });
    local.filter(function (item) {
      return item.category === "Gun violence prevention" && !/gun lock|safe storage|safety kit/i.test(item.name + " " + item.summary);
    }).forEach(function (item) {
      cards.push(resourceCard("Local prevention program", item));
    });
    local.filter(function (item) {
      return item.category === "Mental health" && !isCrisisResource(item);
    }).forEach(function (item) {
      cards.push(resourceCard("Local support", item));
    });

    var locks = local.filter(function (item) {
      return /gun lock|safe storage|safety kit/i.test(item.name + " " + item.summary);
    });
    if (locks.length) {
      locks.forEach(function (item) {
        cards.push(resourceCard("Safe storage in this county", item));
      });
    } else {
      var childSafe = statewide.find(function (item) { return item.name.indexOf("Project ChildSafe") !== -1; });
      var storageMap = statewide.find(function (item) { return item.name.indexOf("storage map") !== -1; });
      cards.push("<article class='action-card'><p class='label'>Safe storage</p><h3>No county lock program is listed here</h3><p>This directory does not list a gun-lock program specific to " + county.name + ". Statewide options include a free safety kit and Maryland’s temporary storage map. Store firearms locked, unloaded, and apart from ammunition.</p>" +
        (childSafe ? "<p><a href='" + childSafe.url + "'>" + childSafe.name + "</a></p>" : "") +
        (storageMap ? "<p><a href='" + storageMap.url + "'>" + storageMap.name + "</a></p>" : "") +
        "</article>");
    }

    var erpo = statewide.find(function (item) { return item.name.indexOf("Extreme Risk") !== -1; });
    var referral = statewide.find(function (item) { return item.name.indexOf("211") !== -1; });
    if (erpo) cards.push(resourceCard("Maryland information", erpo));
    if (referral) cards.push(resourceCard("More local referrals", referral));
    cards.push("<article class='action-card'><p class='label'>Directory</p><h3>All listed services for " + county.name + "</h3><p>The resource directory can show statewide help together with the listings for this county.</p><p><a href='resources.html?county=" + encodeURIComponent(county.name) + "'>Open the " + county.name + " directory</a></p></article>");
    return cards.join("");
  }

  function trendBars(county) {
    var years = ["2019", "2020", "2021", "2022", "2023", "2024"];
    var rates = years.map(function (year) { return publishedRate(county.series.FA_Deaths[year]); });
    var max = Math.max.apply(null, rates.filter(function (rate) { return rate !== null; }).concat([1]));
    return years.map(function (year, i) {
      var rate = rates[i];
      var width = rate === null ? 0 : Math.max(4, Math.round((rate / max) * 100));
      var label = rate === null ? "Not published" : rate.toFixed(1);
      return "<div class='trend-row'><span>" + year + "</span><span class='trend-track'><span class='trend-bar' style='width:" + width + "%'></span></span><strong>" + label + "</strong></div>";
    }).join("");
  }

  Promise.all([
    fetch("data/firearm-county.json").then(function (r) { return r.json(); }),
    fetch("data/county-context.json").then(function (r) { return r.json(); }),
    fetch("data/resources.json").then(function (r) { return r.json(); })
  ]).then(function (bundle) {
    var data = bundle[0];
    var context = bundle[1];
    var resources = bundle[2].resources;
    var county = data.counties.find(function (item) { return item.geoid === geoid; });
    if (!county) {
      nameEl.textContent = "County not found";
      status.textContent = "Choose a county from the risk map.";
      return;
    }
    document.title = county.name + " · Silence the Violence EC";
    var local = context.counties[geoid];

    function render() {
      var year = yearSelect.value;
      var deaths = county.series.FA_Deaths[year];
      var state = data.state.FA_Deaths[year];
      document.getElementById("report-period").textContent = "County community profile · " + periodLabel(year);
      nameEl.textContent = county.name;
      var intro = "Published historical figures for residents of " + county.name + ". These numbers do not describe any person, neighborhood, or ZIP code.";
      if (params.get("zip")) {
        intro = "ZIP " + params.get("zip") + " was matched to " + county.name + ". " + intro;
      }
      document.getElementById("report-intro").textContent = intro;

      var countyRate = publishedRate(deaths);
      var stateRate = publishedRate(state);
      var compareShort = "Not published";
      if (countyRate !== null && stateRate !== null) {
        if (countyRate === stateRate) compareShort = "Same as Maryland";
        else compareShort = countyRate > stateRate ? "Higher than Maryland" : "Lower than Maryland";
      }

      document.getElementById("report-scoreboard").innerHTML =
        "<article><strong>" + (countyRate === null ? "—" : countyRate.toFixed(1)) + "</strong><span>Firearm deaths per 100,000</span></article>" +
        "<article><strong>" + countText(deaths) + "</strong><span>Published firearm deaths</span></article>" +
        "<article><strong>" + (stateRate === null ? "—" : stateRate.toFixed(1)) + "</strong><span>Maryland rate, same period</span></article>" +
        "<article><strong>" + compareShort + "</strong><span>Historical comparison, not a safety rating</span></article>";

      document.getElementById("profile-heading").textContent = "What the published figures show in " + county.name + ".";
      document.getElementById("report-profile").textContent = profileText(county, year, stateRate);
      document.getElementById("action-heading").textContent = "What you can do in " + county.name + ".";
      document.getElementById("action-intro").textContent = actionIntro(county, year);
      document.getElementById("report-actions").innerHTML = actionCards(county, resources);

      document.getElementById("report-stats").innerHTML = measureOrder.map(function (measure) {
        var entry = county.series[measure][year];
        return "<div class='stat'><span class='label'>" + labels[measure] + "</span><strong>" + countText(entry) + "</strong><span class='muted'>" + rateText(entry) + "</span></div>";
      }).join("");

      document.getElementById("report-state").textContent = compareText(countyRate, publishedRate(state));
      var ttm = county.series.FA_Deaths.TTM;
      var ttmLine = "";
      if (ttm && year !== "TTM") {
        ttmLine = "Latest 12 months, firearm deaths: " + countText(ttm) + "; " + rateText(ttm) + (ttm.ttmRange ? " (" + ttm.ttmRange + ")" : "") + ".";
      }
      document.getElementById("report-ttm").textContent = ttmLine;

      document.getElementById("report-insights").innerHTML = insightItems(county, year).map(function (item) {
        return "<li>" + item + "</li>";
      }).join("");

      document.getElementById("report-trend").innerHTML = trendBars(county);

      document.getElementById("report-history").innerHTML = ["2019", "2020", "2021", "2022", "2023", "2024"].map(function (itemYear) {
        return "<tr><th scope='row'>" + itemYear + "</th>" + measureOrder.map(function (measure) {
          var entry = county.series[measure][itemYear];
          var rate = publishedRate(entry);
          return "<td>" + countText(entry) + "<br><span class='muted'>" + (rate === null ? "Rate not published" : rate.toFixed(1)) + "</span></td>";
        }).join("") + "</tr>";
      }).join("");

      var popBlock = document.getElementById("report-population");
      if (year === "TTM") {
        popBlock.innerHTML = "<p>Census population estimates are annual July 1 figures. They are not attached to the latest 12-month death span. The July 1, 2024 estimate for " + county.name + " was " + local.population["2024"].toLocaleString("en-US") + ".</p>";
      } else {
        var pop = local.population[year];
        var statePop = context.state.population[year];
        var pop2019 = local.population["2019"];
        var pop2024 = local.population["2024"];
        var change = pop2024 - pop2019;
        var changeText = change === 0 ? "unchanged" : (change > 0 ? "up " : "down ") + Math.abs(change).toLocaleString("en-US");
        popBlock.innerHTML = "<p>Census estimated the July 1, " + year + " resident population of " + county.name + " at " + pop.toLocaleString("en-US") + ". Maryland’s estimate for the same date was " + statePop.toLocaleString("en-US") + ".</p><p>From July 1, 2019 to July 1, 2024, the Census estimate for " + county.name + " went from " + pop2019.toLocaleString("en-US") + " to " + pop2024.toLocaleString("en-US") + ", " + changeText + " people. Population change is context. It is not used here to explain firearm deaths.</p><p class='muted'>CDC rates use CDC’s own population denominators. This report does not recalculate those rates from the Census estimate.</p>";
      }

      var saipe = local.saipe2024;
      var stateSaipe = context.state.saipe2024;
      document.getElementById("report-context").innerHTML =
        "<div class='stat'><span class='label'>Median household income, 2024</span><strong>" + money(saipe.medianIncome) + "</strong><span class='muted'>90% interval " + money(saipe.medianIncomeLow) + " to " + money(saipe.medianIncomeHigh) + ". Maryland: " + money(stateSaipe.medianIncome) + ".</span></div>" +
        "<div class='stat'><span class='label'>People in poverty, 2024</span><strong>" + saipe.povertyPct.toFixed(1) + "%</strong><span class='muted'>" + saipe.povertyCount.toLocaleString("en-US") + " people. 90% interval " + saipe.povertyPctLow.toFixed(1) + "% to " + saipe.povertyPctHigh.toFixed(1) + "%. Maryland: " + stateSaipe.povertyPct.toFixed(1) + "%.</span></div>" +
        "<div class='stat'><span class='label'>Children under 18 in poverty, 2024</span><strong>" + saipe.childPovertyPct.toFixed(1) + "%</strong><span class='muted'>90% interval " + saipe.childPovertyPctLow.toFixed(1) + "% to " + saipe.childPovertyPctHigh.toFixed(1) + "%. Maryland: " + stateSaipe.childPovertyPct.toFixed(1) + "%.</span></div>";

      var localResources = resources.filter(function (item) {
        return item.counties.indexOf(county.name) !== -1;
      });
      document.getElementById("report-resources").innerHTML = localResources.map(function (item) {
        return "<li><a href='" + item.url + "'>" + item.name + "</a> — " + item.summary + (item.where ? " Where to access: " + item.where + "." : "") + "</li>";
      }).join("") || "<li>No county-specific listing is in the directory. Statewide help is still available.</li>";

      status.textContent = "Death figures: CDC Mapping Injury, Overdose, and Violence, county file as of May 14, 2026, and latest 12-month file as of December 7, 2026. Population: Census Bureau estimates. Income and poverty: Census SAIPE 2024.";
    }

    yearSelect.addEventListener("change", render);
    render();
  }).catch(function () {
    status.textContent = "The county data could not be loaded. Open this site through a local web server.";
  });
})();
