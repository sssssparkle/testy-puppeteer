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

  // Przechwytywanie błędów JavaScript i odpowiedzi HTTP >= 400 (pkt 5.1)
  const errors = [];
  page.on('pageerror', error => {
    errors.push(error.message);
    process.exitCode = 1;
  });
  page.on('response', response => {
    if (response.status() >= 400) {
      console.log('BŁĄD HTTP:', response.status(), response.url());
      process.exitCode = 1;
    }
  });

  // Automatyczne potwierdzanie okna dialogowego confirm() przy usuwaniu (Zadanie 3.6.3)
  let dialogConfirmed = false;
  page.on('dialog', async dialog => {
    dialogConfirmed = true;
    await dialog.accept();
  });

  // Otwarcie panelu administratora
  await page.goto('file://' + path.resolve('app/admin.html'));

  // Lista do zapisu raportu w pliku tekstowym
  const reportLines = ['=== RAPORT TESTÓW: PANEL ADMINISTRATORA (CRUD) ==='];

  // Funkcja pomocnicza do weryfikacji wyników za pomocą assert (pkt 4.2)
  async function test(name, expected, actual) {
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

  // TEST 1: Początkowa pusta lista użytkowników
  let rows = await page.$$eval('#users tr', elements => elements.length);
  await test('TEST 1 (pusta lista)', 0, rows);

  // TEST 2: Dodanie użytkownika - operacja CREATE
  await page.locator('#name').fill('Jan Kowalski');
  await page.locator('#email').fill('jan@example.com');
  await page.select('#role', 'Student');
  await page.locator('#save').click();
  let message = await page.$eval('#message', el => el.textContent);
  await test('TEST 2 (dodanie użytkownika)', 'Użytkownik dodany', message);

  // TEST 3: Sprawdzenie liczby rekordów w tabeli - operacja READ
  rows = await page.$$eval('#users tr', elements => elements.length);
  await test('TEST 3 (liczba rekordów)', 1, rows);

  // TEST 4: Odczyt imienia i nazwiska z 2. kolumny tabeli (#users tr td:nth-child(2))
  let name = await page.$eval('#users tr td:nth-child(2)', el => el.textContent);
  await test('TEST 4 (odczyt danych użytkownika)', 'Jan Kowalski', name);

  // TEST 5: Walidacja niepoprawnego adresu e-mail (Zadanie 3.6.5)
  await page.locator('#name').fill('Anna Nowak');
  await page.locator('#email').fill('zly-adres-email');
  await page.locator('#save').click();
  message = await page.$eval('#message', el => el.textContent);
  await test('TEST 5 (walidacja błędnego e-mail)', 'Niepoprawny adres e-mail', message);

  // TEST 6: Test duplikatu adresu e-mail (Zadanie 3.6.2 i 3.6.6)
  await page.locator('#name').fill('Piotr Zieliński');
  await page.locator('#email').fill('jan@example.com');
  await page.locator('#save').click();
  message = await page.$eval('#message', el => el.textContent);
  await test('TEST 6 (blokada duplikatu e-mail)', 'Ten adres e-mail już istnieje', message);

  // TEST 7: Edycja użytkownika - operacja UPDATE
  await page.locator('[data-edit="1"]').click();
  await page.locator('#name').fill('Jan Nowak');
  await page.locator('#email').fill('jan.nowak@example.com');
  await page.locator('#save').click();
  message = await page.$eval('#message', el => el.textContent);
  await test('TEST 7 (edycja użytkownika)', 'Użytkownik zaktualizowany', message);

  // TEST 8: Sprawdzenie zaktualizowanych danych w tabeli
  name = await page.$eval('#users tr td:nth-child(2)', el => el.textContent);
  await test('TEST 8 (aktualizacja danych)', 'Jan Nowak', name);

  // TEST 9: Wyszukiwanie oraz filtrowanie według roli (Zadanie 3.6.1)
  await page.locator('#search').fill('Jan Nowak');
  await page.select('#roleFilter', 'Student');
  rows = await page.$$eval('#users tr', elements => elements.length);
  await test('TEST 9 (wyszukiwanie i filtrowanie po roli)', 1, rows);

  // TEST 10 i 11: Usuwanie użytkownika z potwierdzeniem confirm()
  //  operacja DELETE (Zadanie 3.6.3)
  await page.locator('#search').fill('');
  await page.select('#roleFilter', 'ALL');
  await page.locator('[data-delete="1"]').click();
  rows = await page.$$eval('#users tr', elements => elements.length);
  await test('TEST 10 (potwierdzenie usunięcia confirm)', true, dialogConfirmed);
  await test('TEST 11 (usunięcie użytkownika)', 0, rows);

  // TEST 12: Test wydajności i paginacji dla 50 rekordów (Zadanie 3.6.4 i 3.6.7)
  for (let i = 1; i <= 50; i++) {
    await page.locator('#name').fill(`Student ${i}`);
    await page.locator('#email').fill(`student${i}@test.pl`);
    await page.locator('#save').click();
  }
  rows = await page.$$eval('#users tr', elements => elements.length);
  await test('TEST 12 (paginacja - 10 rekordów na stronę z 50)', 10, rows);

  // TEST 13: Przejście na następną stronę paginacji
  await page.locator('#nextPage').click();
  const pageText = await page.$eval('#pageInfo', el => el.textContent);
  await test('TEST 13 (przejście na 2. stronę paginacji)', 'Strona 2 z 5', pageText);

  // TEST 14: Responsywność mobilna panelu administratora (Zadanie 3.6.8 / pkt 5.2)
  await page.setViewport({ width: 375, height: 812 });
  await page.screenshot({ path: 'screenshots/admin-mobile.png', fullPage: true });
  const isTableVisible = await page.$eval('table', el => el.offsetWidth > 0);
  await test('TEST 14 (responsywność mobile 375x812)', true, isTableVisible);

  // TEST 15: Weryfikacja braku błędów JavaScript
  await test('TEST 15 (błędy JavaScript)', 0, errors.length);

  // Przywrócenie widoku desktopowego i zrzut ekranu
  await page.setViewport({ width: 1366, height: 768 });
  await page.screenshot({ path: 'screenshots/admin-desktop.png', fullPage: true });

  // Test responsywności dla tabletu 768x1024
await page.setViewport({ width: 768, height: 1024 });
await page.screenshot({ path: 'screenshots/admin-tablet.png', fullPage: true });

  // Zapis raportu do pliku tekstowego
  fs.writeFileSync('screenshots/wyniki-admin.txt', reportLines.join('\n'), 'utf8');

  // Zamknięcie przeglądarki
  await browser.close();
})();