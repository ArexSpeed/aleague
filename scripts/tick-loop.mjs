/**
 * Local replacement of Supabase Cron:
 *   node --env-file=.env.local scripts/tick-loop.mjs [http://localhost:3000]
 */
const base = process.argv[2] ?? "http://localhost:3000";
const secret = process.env.CRON_SECRET;
if (!secret) throw new Error("Set CRON_SECRET in .env.local");

async function tick() {
  const time = new Date().toLocaleTimeString("pl-PL");
  try {
    const response = await fetch(`${base}/api/cron/tick`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    });
    const text = await response.text();
    if (!response.ok) console.log(time, response.status, text.slice(0, 300));
    else if (JSON.parse(text).due) console.log(time, text);
  } catch (error) {
    console.log(time, error.message);
  }
}

console.log(`Ticking ${base} every 10 s. Ctrl+C stops.`);
for (;;) {
  await tick();
  await new Promise((resolve) => setTimeout(resolve, 10_000));
}
