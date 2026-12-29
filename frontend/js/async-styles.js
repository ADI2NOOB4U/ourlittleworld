for (const link of document.querySelectorAll("link[data-async-stylesheet]")) {
  const enableStylesheet = () => { link.media = "all"; };
  if (link.sheet) enableStylesheet();
  else link.addEventListener("load", enableStylesheet, { once: true });
}
