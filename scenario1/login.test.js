const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const assert = require('node:assert/strict');

(async () => {
  // 1. Uruchomienie przeglądarki (widoczne okno)
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null
  });

  // 2. Otwarcie nowej karty
  const page = await browser.newPage();

  // Przechwytywanie błędów JavaScript na stronie (pkt 5.1)
  page.on('pageerror', error => {
    console.log('BŁĄD JAVASCRIPT:', error.message);
    process.exitCode = 1;
  });

  // 3. Otwarcie naszej strony logowania
  const url = 'file://' + path.resolve('app/login.html');
  await page.goto(url);

  // Lista do zapisu raportu w pliku tekstowym (Zadanie 1.4.6)
  const reportLines = ['=== RAPORT TESTÓW: FORMULARZ LOGOWANIA ==='];

  // Funkcja sprawdzająca wynik testu (pkt 4.2)
  function check(testName, actual, expected) {
    try {
      assert.equal(actual, expected);
      const msg = `${testName}: PASS`;
      console.log(msg);
      reportLines.push(msg);
    } catch (err) {
      const msg = `${testName}: FAIL (oczekiwano: "${expected}", otrzymano: "${actual}")`;
      console.log(msg);
      reportLines.push(msg);
      process.exitCode = 1;
    }
  }

  // TEST 1: Poprawne logowanie (dane prawidłowe)
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('12345');
  await page.locator('button').click();
  let result = await page.$eval('#message', el => el.textContent);
  check('TEST 1 (poprawne logowanie)', result, 'Zalogowano poprawnie');
  await page.screenshot({ path: 'screenshots/login-success.png' });

  // TEST 2: Błędne hasło
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('abc');
  await page.locator('button').click();
  result = await page.$eval('#message', el => el.textContent);
  check('TEST 2 (błędne hasło)', result, 'Błędny login lub hasło');
  await page.screenshot({ path: 'screenshots/login-error.png' });

  // TEST 3: Błędny login
  await page.locator('#username').fill('student');
  await page.locator('#password').fill('12345');
  await page.locator('button').click();
  result = await page.$eval('#message', el => el.textContent);
  check('TEST 3 (błędny login)', result, 'Błędny login lub hasło');

  // TEST 4 (Zadanie 1.4.1): Pusty login
  await page.locator('#username').fill('');
  await page.locator('#password').fill('12345');
  await page.locator('button').click();
  result = await page.$eval('#message', el => el.textContent);
  check('TEST 4 (pusty login)', result, 'Błędny login lub hasło');

  // TEST 5 (Zadanie 1.4.2): Puste hasło
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('');
  await page.locator('button').click();
  result = await page.$eval('#message', el => el.textContent);
  check('TEST 5 (puste hasło)', result, 'Błędny login lub hasło');

  // TEST 6 (Zadanie 1.4.3): Sprawdzenie widoczności przycisku Zaloguj
  const isButtonVisible = await page.$eval('button', el => el.offsetWidth > 0 && el.offsetHeight > 0);
  check('TEST 6 (widoczność przycisku)', isButtonVisible, true);

  // TEST 7 (Zadanie 1.4.4): Sprawdzenie typu pola hasła (password)
  const passwordType = await page.$eval('#password', el => el.type);
  check('TEST 7 (typ pola hasła)', passwordType, 'password');

  // TEST 8 (Zadanie 1.4.5): Odświeżenie strony i powtórzenie testu
  await page.reload();
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('12345');
  await page.locator('button').click();
  result = await page.$eval('#message', el => el.textContent);
  check('TEST 8 (odświeżenie i ponowne logowanie)', result, 'Zalogowano poprawnie');

  // Zadanie 1.4.6: Zapis wyników do pliku tekstowego
  fs.writeFileSync('screenshots/wyniki-login.txt', reportLines.join('\n'), 'utf8');

  // 4. Zamknięcie przeglądarki
  await browser.close();
})();