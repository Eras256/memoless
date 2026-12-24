/** Hands the browser a file made on this page. */
export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Safari starts the download after this returns, so the address has to live a little longer.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
