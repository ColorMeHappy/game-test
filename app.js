import { app } from "nitron";

app.init({
  name: "BioCore Defense",
  packageId: "com.petrvolkov.biocoredefense",
  version: "1.4.7",
  entry: "index.html",
  orientation: "landscape",
  statusBar: false,
  permissions: ["WAKE_LOCK"]
});
