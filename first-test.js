const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: false
  });

  const page = await browser.newPage();

  await page.goto('https://example.com');

  const title = await page.title();
  console.log('Tytuł strony:', title);

  await page.screenshot({
    path: 'screenshots/test.png'
  });

  await browser.close();
})();