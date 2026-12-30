// Цена в валюте по языку сайта: целые суммы без копеек (20 €), с центами — как есть (12,99 €).
export function formatMoney(value, locale, currency = 'EUR') {
  const fraction = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: fraction, maximumFractionDigits: fraction }).format(value);
}
