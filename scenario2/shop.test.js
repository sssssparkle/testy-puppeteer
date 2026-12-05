const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const assert = require('node:assert/strict');

(async () => {
  // Uruchomienie przeglądarki w trybie widocznym
  const browser = await puppeteer.launch({
    headless: false
  });
  const page = await browser.newPage();

  // Przechwytywanie błędów JavaScript na stronie (pkt 5.1)
  page.on('pageerror', error => {
    console.log('BŁĄD JAVASCRIPT:', error.message);
    process.exitCode = 1;
  });

  // Otwarcie lokalnego pliku sklepu internetowego
  await page.goto('file://' + path.resolve('app/shop.html'));

  // Lista do zapisu raportu w pliku tekstowym
  const reportLines = ['=== RAPORT TESTÓW: SKLEP INTERNETOWY ==='];

  // Funkcja pomocnicza do weryfikacji wyników z użyciem assert (pkt 4.2)
  async function check(name, expected, actual) {
    try {
      assert.equal(actual, expected);
      const msg = `${name}: PASS (oczekiwano: ${expected}, otrzymano: ${actual})`;
      console.log(msg);
      reportLines.push(msg);
    } catch (err) {
      const msg = `${name}: FAIL (oczekiwano: ${expected}, otrzymano: ${actual})`;
      console.log(msg);
      reportLines.push(msg);
      process.exitCode = 1;
    }
  }

  // TEST 1: Początkowy stan koszyka
  let count = await page.$eval('#count', el => el.textContent);
  await check('TEST 1 (pusty koszyk)', '0', count);

  // TEST 2: Dodanie laptopa (lokalizator po atrybucie [data-add="laptop"])
  await page.locator('[data-add="laptop"]').click();
  count = await page.$eval('#count', el => el.textContent);
  await check('TEST 2 (dodanie laptopa)', '1', count);

  // TEST 3: Dodanie myszy komputerowej
  await page.locator('[data-add="mouse"]').click();
  count = await page.$eval('#count', el => el.textContent);
  await check('TEST 3 (dodanie myszy)', '2', count);

  // TEST 4: Sprawdzenie wartości koszyka (3500 + 80 = 3580)
  let total = await page.$eval('#total', el => el.textContent);
  await check('TEST 4 (wartość koszyka)', '3580', total);

  // TEST 5: Zwiększenie ilości myszy bezpośrednio 
  // w koszyku przyciskiem "+" (Zadanie 2.6.1)
  await page.locator('[data-inc="mouse"]').click();
  count = await page.$eval('#count', el => el.textContent);
  await check('TEST 5 (zwiększenie ilości w koszyku)', '3', count);

  // TEST 6: Przeliczenie sumy po zmianie ilości (3500 + 80 + 80 = 3660)
  total = await page.$eval('#total', el => el.textContent);
  await check('TEST 6 (przeliczenie sumy)', '3660', total);

  // TEST 7: Usunięcie myszy z koszyka
  await page.locator('[data-remove="mouse"]').click();
  count = await page.$eval('#count', el => el.textContent);
  await check('TEST 7 (usunięcie produktu)', '1', count);

  // TEST 8: Zastosowanie kodu rabatowego STUDENT10
  //  zniżka 10% (Zadanie 2.6.2 - 2.6.4)
  await page.locator('#promoCode').fill('STUDENT10');
  await page.locator('#applyPromo').click();
  total = await page.$eval('#total', el => el.textContent);
  await check('TEST 8 (rabat 10% z kodem STUDENT10)', '3150', total);

  // TEST 9: Walidacja niepoprawnego adresu e-mail w formularzu zamówienia (Zadanie 2.6.5 - 2.6.6)
  await page.locator('#clientName').fill('Anna');
  await page.locator('#clientSurname').fill('Nowak');
  await page.locator('#clientEmail').fill('zly-email');
  await page.locator('#clientAddress').fill('Wrocław, ul. Długa 1');
  await page.locator('#checkout').click();
  let message = await page.$eval('#message', el => el.textContent);
  await check('TEST 9 (walidacja błędnego e-mail)', 'Niepoprawny adres e-mail', message);

  // TEST 10: Poprawne złożenie zamówienia z prawidłowym adresem e-mail
  await page.locator('#clientEmail').fill('anna@example.com');
  await page.locator('#checkout').click();
  message = await page.$eval('#message', el => el.textContent);
  await check('TEST 10 (poprawne zamówienie)', 'Zamówienie przyjęte', message);

  // Zrzut ekranu wersji desktopowej
  await page.screenshot({ path: 'screenshots/shop-desktop.png', fullPage: true });

  // TEST 11: Test responsywności dla rozdzielczości mobilnej 375x812 (Zadanie 2.6.7 / pkt 5.2)
  await page.setViewport({ width: 375, height: 812 });
  await page.screenshot({ path: 'screenshots/shop-mobile.png', fullPage: true });
  const isCartVisible = await page.$eval('.cart', el => el.offsetWidth > 0);
  await check('TEST 11 (responsywność mobile 375x812)', true, isCartVisible);

  // TEST 12: Wyczyszczenie całego koszyka
  await page.locator('#clear').click();
  count = await page.$eval('#count', el => el.textContent);
  await check('TEST 12 (wyczyszczenie koszyka)', '0', count);

  // TEST 13: Próba złożenia zamówienia przy pustym koszyku
  await page.locator('#checkout').click();
  const emptyMessage = await page.$eval('#message', el => el.textContent);
  await check('TEST 13 (zamówienie pustego koszyka)', 'Koszyk jest pusty', emptyMessage);

  // Zapis raportu z wynikami testów do pliku tekstowego (pkt 2.7)
  fs.writeFileSync('screenshots/wyniki-shop.txt', reportLines.join('\n'), 'utf8');

  // Zamknięcie przeglądarki
  await browser.close();
})();