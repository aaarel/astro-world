// scratch debug: run a snippet inside the headless game
const H = require('/usr/local/google/home/arielpe/astro-world/test/harness.js');
(async () => {
  const server = await H.startServer(); const browser = await H.launch({});
  const ctx = await H.newContext(browser, {}); const page = await H.openGame(ctx, { port: server.port });
  const code = process.argv[2];
  const out = await page.evaluate(code);
  console.log(JSON.stringify(out, null, 1));
  if (page.__errors.length) console.log('ERRORS', page.__errors);
  await browser.close(); await server.close();
})();
