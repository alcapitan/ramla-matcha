(function () {
  const id = new URLSearchParams(location.search).get("id") || "";
  document.getElementById("oid").textContent = /^RML-\d+$/.test(id) ? id : "—";
})();
