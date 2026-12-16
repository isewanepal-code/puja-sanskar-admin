// The API's printable bill opened on its own and handed to the printer.
export function printHtml(html: string) {
  const sheet = window.open('', '_blank', 'noopener=no,width=820,height=1000');
  if (!sheet) return false;
  sheet.document.write(html);
  sheet.document.close();
  sheet.focus();
  sheet.print();
  return true;
}
