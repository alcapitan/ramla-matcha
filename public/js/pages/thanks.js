import { $ } from "../core/dom.js";

const id = new URLSearchParams(location.search).get("id") || "";
$("oid").textContent = /^RML-\d+$/.test(id) ? id : "—";
